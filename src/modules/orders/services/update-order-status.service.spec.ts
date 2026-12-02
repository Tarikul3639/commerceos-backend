import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { UpdateOrderStatusService } from './update-order-status.service.js';

function createService(payment: {
  provider: string;
  method: string;
  status: string;
}) {
  const order = {
    id: 'order-1',
    status: 'PENDING',
    paymentStatus: 'PENDING',
    payments: [payment],
  };
  const tx = {
    order: {
      findUnique: vi.fn().mockResolvedValue(order),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({
        id: 'order-1',
        status: 'CONFIRMED',
      }),
    },
  };
  const prisma = {
    order: { findUnique: vi.fn().mockResolvedValue(null) },
    $transaction: vi.fn((callback: (transaction: never) => unknown) =>
      callback(tx as never),
    ),
  };
  const service = new UpdateOrderStatusService(
    prisma as unknown as PrismaService,
    { execute: vi.fn() } as never,
    { getOrThrow: vi.fn() } as never,
    { orderUpdated: vi.fn() } as never,
  );

  return { service, tx };
}

describe('UpdateOrderStatusService payment rules', () => {
  it('allows a pending COD order to be confirmed before cash collection', async () => {
    const { service, tx } = createService({
      provider: 'MANUAL',
      method: 'CASH',
      status: 'PENDING',
    });

    await expect(
      service.execute('order-1', { status: 'CONFIRMED' }, 'staff-1'),
    ).resolves.toMatchObject({ status: 'CONFIRMED' });
    expect(tx.order.updateMany).toHaveBeenCalledOnce();
  });

  it('blocks fulfillment for a pending online payment', async () => {
    const { service, tx } = createService({
      provider: 'STRIPE',
      method: 'CARD',
      status: 'PENDING',
    });

    await expect(
      service.execute('order-1', { status: 'CONFIRMED' }, 'staff-1'),
    ).rejects.toThrow(BadRequestException);
    expect(tx.order.updateMany).not.toHaveBeenCalled();
  });

  it('does not treat a failed manual cash transaction as COD', async () => {
    const { service, tx } = createService({
      provider: 'MANUAL',
      method: 'CASH',
      status: 'FAILED',
    });

    await expect(
      service.execute('order-1', { status: 'CONFIRMED' }, 'staff-1'),
    ).rejects.toThrow(BadRequestException);
    expect(tx.order.updateMany).not.toHaveBeenCalled();
  });
});
