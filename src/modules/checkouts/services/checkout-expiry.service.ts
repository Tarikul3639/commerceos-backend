import { Injectable } from '@nestjs/common';
import {
  CheckoutStatus,
  DiscountUsageStatus,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PaymentStrategyFactory } from '../../payments/strategies/payment-strategy.factory.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';

const EXPIRY_BATCH_SIZE = 100;

@Injectable()
export class CheckoutExpiryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentStrategyFactory: PaymentStrategyFactory,
    private readonly reservationRelease: StockReservationReleaseService,
  ) {}

  /**
   * Expires pending checkouts and releases coupon/inventory holds atomically.
   * Provider sessions are expired before this service is called when possible.
   */
  async processExpired(now = new Date()) {
    let cursor: string | undefined;
    let scannedCount = 0;
    let expiredCount = 0;

    while (true) {
      const candidates = await this.prisma.checkout.findMany({
        where: {
          status: CheckoutStatus.PAYMENT_PENDING,
          expiresAt: { lte: now },
        },
        select: { id: true, sessionId: true, paymentProvider: true },
        orderBy: { id: 'asc' },
        take: EXPIRY_BATCH_SIZE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (!candidates.length) break;
      scannedCount += candidates.length;

      for (const candidate of candidates) {
        // Do not release stock while Stripe still has an open or paid session.
        if (candidate.sessionId) {
          try {
            await this.paymentStrategyFactory
              .get(candidate.paymentProvider)
              .expireCheckoutSession(candidate.sessionId);
          } catch {
            const state = await this.paymentStrategyFactory
              .get(candidate.paymentProvider)
              .getCheckoutSessionState(candidate.sessionId);
            if (state.status !== 'expired') continue;
          }
        }

        const changed = await this.prisma.$transaction(async (tx) => {
          const checkout = await tx.checkout.findUnique({
            where: { id: candidate.id },
            select: { id: true, reservationId: true, discountId: true },
          });
          if (!checkout) return false;

          const transition = await tx.checkout.updateMany({
            where: {
              id: checkout.id,
              status: CheckoutStatus.PAYMENT_PENDING,
              expiresAt: { lte: now },
            },
            data: {
              status: CheckoutStatus.EXPIRED,
              expiredAt: now,
            },
          });
          if (!transition.count) return false;

          // A linked reservation may already have expired; conditional release
          // prevents restoring the same stock twice.
          await this.reservationRelease.releaseInTransaction(
            tx,
            checkout.reservationId,
            now,
            true,
          );

          const deleted = await tx.discountUsage.deleteMany({
            where: {
              checkoutId: checkout.id,
              status: DiscountUsageStatus.RESERVED,
            },
          });
          if (deleted.count && checkout.discountId) {
            await tx.discount.updateMany({
              where: {
                id: checkout.discountId,
                usedCount: { gte: deleted.count },
              },
              data: { usedCount: { decrement: deleted.count } },
            });
          }
          return true;
        });
        if (changed) expiredCount += 1;
      }

      if (candidates.length < EXPIRY_BATCH_SIZE) break;
      cursor = candidates[candidates.length - 1].id;
    }

    return { scannedCount, expiredCount };
  }
}
