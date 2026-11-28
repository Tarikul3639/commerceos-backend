import { Injectable, Logger } from '@nestjs/common';
import { CheckoutStatus } from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PaymentStrategyFactory } from '../../payments/strategies/payment-strategy.factory.js';
import { HandleCheckoutPaymentEventService } from './handle-checkout-payment-event.service.js';

const RECONCILIATION_BATCH_SIZE = 100;

@Injectable()
export class CheckoutReconciliationService {
  private readonly logger = new Logger(CheckoutReconciliationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly paymentStrategyFactory: PaymentStrategyFactory,
    private readonly webhookService: HandleCheckoutPaymentEventService,
  ) {}

  /**
   * Reconciles all pending sessions in bounded batches through the same idempotent settlement
   * service used by Stripe webhooks; it never creates a second order path.
   */
  async reconcilePendingCheckouts() {
    let cursor: string | undefined;
    let scannedCount = 0;
    let reconciledCount = 0;

    while (true) {
      const checkouts = await this.prisma.checkout.findMany({
        where: {
          status: CheckoutStatus.PAYMENT_PENDING,
          sessionId: { not: null },
          expiresAt: { lte: new Date() },
        },
        select: { id: true, sessionId: true, paymentProvider: true },
        orderBy: { id: 'asc' },
        take: RECONCILIATION_BATCH_SIZE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (!checkouts.length) break;
      scannedCount += checkouts.length;

      for (const checkout of checkouts) {
        if (!checkout.sessionId) continue;
        try {
          const strategy = this.paymentStrategyFactory.get(
            checkout.paymentProvider,
          );
          const session = await strategy.retrieveCheckoutSessionSnapshot(
            checkout.sessionId,
          );
          if (
            session.paymentStatus === 'paid' ||
            session.status === 'expired'
          ) {
            await this.webhookService.reconcileSession(session);
            reconciledCount += 1;
          }
        } catch (error) {
          this.logger.warn(
            `Could not reconcile Checkout ${checkout.id}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      if (checkouts.length < RECONCILIATION_BATCH_SIZE) break;
      cursor = checkouts[checkouts.length - 1].id;
    }

    return { scannedCount, reconciledCount };
  }
}
