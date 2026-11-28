import { ConflictException } from '@nestjs/common';
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { vi } from 'vitest';

vi.mock('../../../infrastructure/database/prisma.service.js', () => ({
  PrismaService: class PrismaService {},
}));

import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import {
  CheckoutStatus,
  PaymentProvider,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PaymentStrategyFactory } from '../../payments/strategies/payment-strategy.factory.js';
import type { CheckoutPaymentEvent } from '../../payments/strategies/payment-strategy.interface.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';
import { HandleCheckoutPaymentEventService } from './handle-checkout-payment-event.service.js';

describe('HandleCheckoutPaymentEventService', () => {
  const createFixture = (options?: {
    paymentStatus?: string;
    amountTotal?: number;
    duplicate?: boolean;
    inventoryAvailable?: boolean;
    inventoryConflict?: boolean;
    couponConflict?: boolean;
    sessionIdMissing?: boolean;
  }) => {
    const checkout = {
      id: 'checkout-1',
      paymentProvider: PaymentProvider.STRIPE,
      status: CheckoutStatus.PAYMENT_PENDING,
      sessionId: options?.sessionIdMissing ? null : 'cs_test_123',
      customerId: 'customer-1',
      reservationId: 'reservation-1',
      subtotal: { toString: () => '100.00' },
      promoDiscount: { toString: () => '0.00' },
      discount: new Prisma.Decimal('0.00'),
      discountCode: null,
      discountId: options?.couponConflict ? 'discount-1' : null,
      shippingFee: { toString: () => '0.00' },
      tax: { toString: () => '0.00' },
      total: { toString: () => '100.00' },
      currency: 'BDT',
      shippingRecipientName: 'Test Customer',
      shippingPhone: '01700000000',
      shippingAddressLine: '1 Test Street',
      shippingArea: null,
      shippingDistrictCity: 'Dhaka',
      shippingPostalCode: null,
      shippingCountry: 'Bangladesh',
      reservation: {
        items: [
          {
            productId: 'product-1',
            variantId: null,
            productName: 'Test Product',
            quantity: 2,
            unitPrice: new Prisma.Decimal('50.00'),
            variantSku: null,
          },
        ],
      },
    };
    const tx = {
      webhookEvent: {
        createMany: vi
          .fn()
          .mockResolvedValue({ count: options?.duplicate ? 0 : 1 }),
      },
      checkout: {
        findUnique: vi.fn().mockResolvedValue(checkout),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      product: {
        findMany: vi.fn().mockResolvedValue([{ id: 'product-1', options: [] }]),
      },
      productVariant: { findMany: vi.fn().mockResolvedValue([]) },
      order: { create: vi.fn().mockResolvedValue({ id: 'order-1' }) },
      payment: { create: vi.fn().mockResolvedValue({ id: 'payment-1' }) },
      cartItem: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
      $queryRaw: vi.fn().mockResolvedValue([{ value: 42n }]),
      discountUsage: {
        findUnique: vi.fn().mockResolvedValue(
          options?.couponConflict
            ? {
                id: 'usage-2',
                checkoutId: 'newer-checkout',
                status: 'RESERVED',
              }
            : null,
        ),
        deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
        create: vi.fn().mockResolvedValue({}),
        update: vi.fn().mockResolvedValue({}),
      },
      discount: {
        findUnique: vi
          .fn()
          .mockResolvedValue(
            options?.couponConflict
              ? { id: 'discount-1', usageLimit: 10, usedCount: 1 }
              : null,
          ),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      checkout: {
        findUnique: vi.fn().mockResolvedValue({
          id: checkout.id,
          sessionId: checkout.sessionId,
          paymentProvider: checkout.paymentProvider,
          total: checkout.total,
          currency: checkout.currency,
          status: checkout.status,
          discountId: options?.couponConflict ? 'discount-1' : null,
          reservationId: 'reservation-1',
        }),
      },
      $transaction: vi.fn((callback: (transaction: never) => unknown) =>
        callback(tx as never),
      ),
    };
    const paymentStrategy = {
      refundCapturedPayment: vi.fn().mockResolvedValue('re_test_refund'),
    };
    const paymentStrategyFactory = {
      get: vi.fn().mockReturnValue(paymentStrategy),
    };
    const reservationRelease = {
      reacquireInTransaction: vi
        .fn()
        .mockImplementation(() =>
          options?.inventoryConflict
            ? Promise.reject(
                new ConflictException('Inventory is no longer available'),
              )
            : Promise.resolve(options?.inventoryAvailable ?? true),
        ),
      consumeInTransaction: vi.fn().mockResolvedValue(true),
      releaseInTransaction: vi.fn().mockResolvedValue(true),
    };
    const createActivityLog = { execute: vi.fn().mockResolvedValue({}) };
    const service = new HandleCheckoutPaymentEventService(
      prisma as unknown as PrismaService,
      paymentStrategyFactory as unknown as PaymentStrategyFactory,
      createActivityLog as never,
      reservationRelease as unknown as StockReservationReleaseService,
    );
    const event: CheckoutPaymentEvent = {
      id: 'evt_checkout_123',
      provider: 'STRIPE',
      type: 'PAYMENT_SUCCEEDED',
      paymentMethod: 'CARD',
      session: {
        id: 'cs_test_123',
        provider: 'STRIPE',
        paymentMethod: 'CARD',
        clientReferenceId: checkout.id,
        checkoutId: checkout.id,
        mode: 'payment',
        status: 'complete',
        amountTotalMinor: options?.amountTotal ?? 10000,
        currency: 'bdt',
        paymentStatus: options?.paymentStatus ?? 'paid',
        paymentIntentId: 'pi_test_123',
      },
    };
    return { service, event, tx, prisma, paymentStrategy, reservationRelease };
  };

  it('creates the Order, OrderItems and PAID Payment after a verified paid event', async () => {
    const { service, event, tx, reservationRelease } = createFixture();
    await service.execute(event);
    expect(reservationRelease.reacquireInTransaction).toHaveBeenCalledWith(
      expect.anything(),
      'reservation-1',
      expect.any(Date),
    );
    expect(reservationRelease.consumeInTransaction).toHaveBeenCalled();
    expect(tx.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          checkoutId: 'checkout-1',
          paymentStatus: 'PAID',
          orderItems: {
            create: [
              expect.objectContaining({
                productName: 'Test Product',
                quantity: 2,
              }),
            ],
          },
        }),
      }),
    );
    expect(tx.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: 'order-1',
          provider: PaymentProvider.STRIPE,
          status: 'PAID',
          sessionId: 'cs_test_123',
        }),
      }),
    );
    expect(tx.cartItem.deleteMany).toHaveBeenCalled();
  });

  it('ignores a completed session that the provider has not marked paid', async () => {
    const { service, event, prisma } = createFixture({
      paymentStatus: 'unpaid',
    });
    await service.execute(event);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refunds a paid session whose amount does not match the Checkout snapshot', async () => {
    const { service, event, tx, paymentStrategy } = createFixture({
      amountTotal: 9999,
    });
    await service.execute(event);
    expect(paymentStrategy.refundCapturedPayment).toHaveBeenCalledWith(
      'pi_test_123',
      'commerceos-late-checkout-refund-checkout-1',
    );
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.checkout.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CheckoutStatus.CANCELLED,
          refundId: 're_test_refund',
        }),
      }),
    );
  });

  it('settles when saving the session ID raced with the webhook', async () => {
    const { service, event, tx } = createFixture({ sessionIdMissing: true });
    await service.execute(event);
    expect(tx.checkout.update).toHaveBeenCalledWith({
      where: { id: 'checkout-1' },
      data: { sessionId: 'cs_test_123' },
    });
    expect(tx.order.create).toHaveBeenCalled();
  });

  it('does not create a second Order for a duplicate event', async () => {
    const { service, event, tx } = createFixture({ duplicate: true });
    await service.execute(event);
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it('refunds a late payment if its one-use coupon is held by a newer checkout', async () => {
    const { service, event, tx, paymentStrategy, reservationRelease } =
      createFixture({ couponConflict: true });
    await service.execute(event);
    expect(reservationRelease.reacquireInTransaction).not.toHaveBeenCalled();
    expect(paymentStrategy.refundCapturedPayment).toHaveBeenCalledWith(
      'pi_test_123',
      'commerceos-late-checkout-refund-checkout-1',
    );
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.checkout.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CheckoutStatus.CANCELLED,
          refundId: 're_test_refund',
        }),
      }),
    );
  });

  it('refunds a late payment when reserved inventory cannot be reacquired', async () => {
    const { service, event, tx, paymentStrategy } = createFixture({
      inventoryAvailable: false,
    });
    await service.execute(event);
    expect(paymentStrategy.refundCapturedPayment).toHaveBeenCalledWith(
      'pi_test_123',
      'commerceos-late-checkout-refund-checkout-1',
    );
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.checkout.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CheckoutStatus.CANCELLED,
          refundId: 're_test_refund',
        }),
      }),
    );
  });

  it('refunds a late payment when inventory reacquisition throws a conflict', async () => {
    const { service, event, tx, paymentStrategy } = createFixture({
      inventoryConflict: true,
    });
    await service.execute(event);
    expect(paymentStrategy.refundCapturedPayment).toHaveBeenCalledWith(
      'pi_test_123',
      'commerceos-late-checkout-refund-checkout-1',
    );
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.checkout.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CheckoutStatus.CANCELLED,
          refundId: 're_test_refund',
        }),
      }),
    );
  });

  it('releases inventory and coupon holds after an asynchronous payment failure', async () => {
    const { service, event, tx, reservationRelease } = createFixture();
    event.type = 'PAYMENT_FAILED';
    event.session.paymentStatus = 'unpaid';
    await service.execute(event);
    expect(tx.checkout.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'checkout-1', status: CheckoutStatus.PAYMENT_PENDING },
        data: expect.objectContaining({ status: CheckoutStatus.EXPIRED }),
      }),
    );
    expect(reservationRelease.releaseInTransaction).toHaveBeenCalled();
    expect(tx.order.create).not.toHaveBeenCalled();
  });
});
