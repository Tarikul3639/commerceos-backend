import { vi } from 'vitest';

vi.mock('../../../infrastructure/database/prisma.service.js', () => ({
  PrismaService: class PrismaService {},
}));

import {
  OrderStatus,
  PaymentStatus,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CancelOrderService } from './cancel-order.service.js';

describe('CancelOrderService', () => {
  const createService = (paymentStatus: PaymentStatus) => {
    const order = {
      id: 'order-1',
      status: OrderStatus.PENDING,
      paymentStatus,
      stockReservationId: 'reservation-1',
      cancellationReason: null,
      cancelAfterRefund: false,
      orderItems: [{ productId: 'product-1', variantId: null, quantity: 2 }],
    };
    const cancelledOrder = {
      ...order,
      status: OrderStatus.CANCELLED,
      paymentStatus:
        paymentStatus === PaymentStatus.PENDING
          ? PaymentStatus.CANCELLED
          : paymentStatus,
      cancellationReason: 'Customer requested cancellation',
    };
    const tx = {
      order: {
        findUnique: vi.fn().mockResolvedValue(order),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn().mockResolvedValue(cancelledOrder),
      },
      payment: {
        findMany: vi.fn().mockResolvedValue([]),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      order: { findUnique: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn((callback: (transaction: never) => unknown) =>
        callback(tx as never),
      ),
    };
    const activityLog = { execute: vi.fn() };
    const stockReservationRelease = { cancelInTransaction: vi.fn() };

    return {
      service: new CancelOrderService(
        prisma as unknown as PrismaService,
        activityLog as never,
        stockReservationRelease as never,
        {
          getOrThrow: vi.fn().mockReturnValue('https://store.example.com'),
        } as never,
        { orderCancelled: vi.fn() } as never,
      ),
      tx,
      activityLog,
      stockReservationRelease,
      cancelledOrder,
    };
  };

  it('cancels pending payment transactions when an unpaid order is cancelled', async () => {
    const { service, tx, activityLog, cancelledOrder } = createService(
      PaymentStatus.PENDING,
    );

    await expect(
      service.execute(
        'order-1',
        { reason: 'Customer requested cancellation' },
        'admin-1',
      ),
    ).resolves.toMatchObject({
      status: OrderStatus.CANCELLED,
      paymentStatus: PaymentStatus.CANCELLED,
    });

    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: {
        orderId: 'order-1',
        type: 'PAYMENT',
        status: PaymentStatus.PENDING,
      },
      data: { status: PaymentStatus.CANCELLED },
    });
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-1', status: OrderStatus.PENDING },
      data: {
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.CANCELLED,
        cancellationReason: 'Customer requested cancellation',
        cancelAfterRefund: false,
      },
    });
    expect(activityLog.execute).toHaveBeenCalledTimes(1);
    expect(cancelledOrder.paymentStatus).toBe(PaymentStatus.CANCELLED);
  });

  it('preserves REFUNDED payment status for a refunded order cancellation', async () => {
    const { service, tx } = createService(PaymentStatus.REFUNDED);

    await service.execute(
      'order-1',
      { reason: 'Customer requested cancellation' },
      'admin-1',
    );

    expect(tx.payment.updateMany).not.toHaveBeenCalled();
    expect(tx.order.updateMany).toHaveBeenCalledWith({
      where: { id: 'order-1', status: OrderStatus.PENDING },
      data: {
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.REFUNDED,
        cancellationReason: 'Customer requested cancellation',
        cancelAfterRefund: false,
      },
    });
  });
});
