import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StripeBalanceAdapter } from './stripe-balance.adapter.js';

describe('StripeBalanceAdapter', () => {
  const retrieve = vi.fn();
  const stripeClient = {
    getClient: vi.fn(() => ({
      balance: { retrieve },
    })),
  };

  let adapter: StripeBalanceAdapter;

  beforeEach(() => {
    vi.clearAllMocks();
    adapter = new StripeBalanceAdapter(stripeClient as never);
  });

  it('aggregates Stripe minor units by currency and normalizes major units', async () => {
    retrieve.mockResolvedValue({
      available: [
        { currency: 'usd', amount: 1250 },
        { currency: 'usd', amount: 250 },
        { currency: 'jpy', amount: 300 },
      ],
      pending: [{ currency: 'usd', amount: 500 }],
      livemode: true,
    });

    await expect(adapter.getBalance()).resolves.toEqual({
      available: [
        { currency: 'JPY', amount: '300' },
        { currency: 'USD', amount: '15' },
      ],
      pending: [{ currency: 'USD', amount: '5' }],
      livemode: true,
    });
  });
});
