import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PaymentGatewayMode,
  PaymentProvider,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import { GatewayBalanceProvider } from '../contracts/gateway-balance-provider.interface.js';
import { GatewayBalanceSyncService } from './gateway-balance-sync.service.js';

describe('GatewayBalanceSyncService', () => {
  const createMany = vi.fn();
  const findMany = vi.fn();
  const gateway = {
    id: 'gateway-id',
    provider: PaymentProvider.STRIPE,
    displayName: 'Stripe',
    isEnabled: true,
    mode: PaymentGatewayMode.LIVE,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    createMany.mockResolvedValue({ count: 1 });
    findMany.mockResolvedValue([]);
  });

  function createService(providers: GatewayBalanceProvider[] = []) {
    const prisma = {
      paymentGatewayBalanceSnapshot: { createMany, findMany },
    };

    return new GatewayBalanceSyncService(prisma as never, providers);
  }

  it('fetches and persists live currency-separated balances', async () => {
    const provider: GatewayBalanceProvider = {
      provider: PaymentProvider.STRIPE,
      getBalance: vi.fn().mockResolvedValue({
        available: [{ currency: 'USD', amount: '120.50' }],
        pending: [{ currency: 'USD', amount: '30.25' }],
        livemode: true,
      }),
    };
    const service = createService([provider]);

    const result = await service.syncGateway(gateway);

    expect(result).toMatchObject({
      gatewayId: gateway.id,
      provider: PaymentProvider.STRIPE,
      status: 'CONNECTED',
      livemode: true,
      currencies: [
        {
          currency: 'USD',
          availableAmount: '120.50',
          pendingAmount: '30.25',
        },
      ],
    });
    expect(createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          gatewayId: gateway.id,
          provider: PaymentProvider.STRIPE,
          currency: 'USD',
          availableAmount: '120.50',
          pendingAmount: '30.25',
        }),
      ],
    });
  });

  it('does not call a provider for a disabled gateway', async () => {
    const getBalance = vi.fn();
    const service = createService([
      { provider: PaymentProvider.STRIPE, getBalance },
    ]);

    const result = await service.syncGateway({
      ...gateway,
      isEnabled: false,
    });

    expect(result.status).toBe('DISABLED');
    expect(getBalance).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
  });

  it('reports providers without a balance adapter as unsupported', async () => {
    const service = createService([]);

    const result = await service.syncGateway({
      ...gateway,
      provider: PaymentProvider.BKASH,
    });

    expect(result.status).toBe('UNSUPPORTED');
    expect(createMany).not.toHaveBeenCalled();
  });
});
