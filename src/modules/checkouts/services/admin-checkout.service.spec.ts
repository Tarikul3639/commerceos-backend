import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CheckoutStatus } from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateMessageService } from '../../messaging/services/create-message.service.js';
import { AdminCheckoutService } from './admin-checkout.service.js';

describe('AdminCheckoutService', () => {
  const count = vi.fn();
  const aggregate = vi.fn();

  let service: AdminCheckoutService;

  beforeEach(() => {
    vi.clearAllMocks();

    const prisma = {
      checkout: { count, aggregate },
    } as unknown as PrismaService;

    service = new AdminCheckoutService(
      prisma,
      {} as CreateMessageService,
      { get: vi.fn() } as never,
    );
  });

  describe('getSummary', () => {
    it('returns all-time abandoned checkout and recovery metrics', async () => {
      count
        .mockResolvedValueOnce(12)
        .mockResolvedValueOnce(8)
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(7);
      aggregate.mockResolvedValue({
        _sum: { total: { toString: () => '12500.00' } },
      });

      await expect(service.getSummary()).resolves.toEqual({
        total: 12,
        expired: 8,
        cancelled: 4,
        recoverySent: 5,
        recoveryPending: 7,
        abandonedValue: '12500.00',
        currency: 'BDT',
      });

      expect(count).toHaveBeenNthCalledWith(1, {
        where: {
          status: {
            in: [CheckoutStatus.EXPIRED, CheckoutStatus.CANCELLED],
          },
        },
      });
      expect(aggregate).toHaveBeenCalledWith({
        where: {
          status: {
            in: [CheckoutStatus.EXPIRED, CheckoutStatus.CANCELLED],
          },
        },
        _sum: { total: true },
      });
    });

    it('returns zero value when no abandoned checkout exists', async () => {
      count.mockResolvedValue(0);
      aggregate.mockResolvedValue({ _sum: { total: null } });

      await expect(service.getSummary()).resolves.toMatchObject({
        total: 0,
        abandonedValue: '0',
      });
    });
  });
});
