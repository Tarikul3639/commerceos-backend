/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { vi } from 'vitest';
import {
  CheckoutStatus,
  PaymentProvider,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PaymentStrategyFactory } from '../../payments/strategies/payment-strategy.factory.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';
import { CheckoutExpiryService } from './checkout-expiry.service.js';

vi.mock('../../../infrastructure/database/prisma.service.js', () => ({
  PrismaService: class PrismaService {},
}));

describe('CheckoutExpiryService', () => {
  it('expires checkout and releases inventory and reserved coupon usage atomically', async () => {
    const now = new Date('2026-11-28T10:00:00.000Z');
    const tx = {
      checkout: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'checkout-1',
          reservationId: 'reservation-1',
          discountId: 'discount-1',
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      discountUsage: {
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      discount: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      checkout: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'checkout-1',
            sessionId: null,
            paymentProvider: PaymentProvider.STRIPE,
          },
        ]),
      },
      $transaction: vi.fn((callback: (transaction: never) => unknown) =>
        callback(tx as never),
      ),
    };
    const stripeStrategy = {
      expireCheckoutSession: vi.fn(),
      getCheckoutSessionState: vi.fn(),
    };
    const paymentStrategyFactory = {
      get: vi.fn().mockReturnValue(stripeStrategy),
    };
    const reservationRelease = {
      releaseInTransaction: vi.fn().mockResolvedValue(true),
    };

    const service = new CheckoutExpiryService(
      prisma as unknown as PrismaService,
      paymentStrategyFactory as unknown as PaymentStrategyFactory,
      reservationRelease as unknown as StockReservationReleaseService,
    );

    const result = await service.processExpired(now);

    expect(result).toEqual({ scannedCount: 1, expiredCount: 1 });
    expect(tx.checkout.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'checkout-1',
          status: CheckoutStatus.PAYMENT_PENDING,
        }),
        data: expect.objectContaining({ status: CheckoutStatus.EXPIRED }),
      }),
    );
    expect(reservationRelease.releaseInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      'reservation-1',
      now,
      true,
    );
    expect(tx.discountUsage.deleteMany).toHaveBeenCalled();
    expect(tx.discount.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'discount-1', usedCount: { gte: 1 } },
        data: { usedCount: { decrement: 1 } },
      }),
    );
  });

  it('does not release stock when Stripe reports a completed paid session', async () => {
    const prisma = {
      checkout: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'checkout-1',
            sessionId: 'cs_paid',
            paymentProvider: PaymentProvider.STRIPE,
          },
        ]),
      },
      $transaction: vi.fn(),
    };
    const stripeStrategy = {
      expireCheckoutSession: vi
        .fn()
        .mockRejectedValue(new Error('Already complete')),
      getCheckoutSessionState: vi.fn().mockResolvedValue({
        status: 'complete',
        paymentStatus: 'paid',
      }),
    };
    const paymentStrategyFactory = {
      get: vi.fn().mockReturnValue(stripeStrategy),
    };
    const reservationRelease = {
      releaseInTransaction: vi.fn(),
    };

    const service = new CheckoutExpiryService(
      prisma as unknown as PrismaService,
      paymentStrategyFactory as unknown as PaymentStrategyFactory,
      reservationRelease as unknown as StockReservationReleaseService,
    );

    const result = await service.processExpired();

    expect(result).toEqual({ scannedCount: 1, expiredCount: 0 });
    expect(paymentStrategyFactory.get).toHaveBeenCalledWith(
      PaymentProvider.STRIPE,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(reservationRelease.releaseInTransaction).not.toHaveBeenCalled();
  });
});
