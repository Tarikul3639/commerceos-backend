import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { PaymentStrategyFactory } from './payment-strategy.factory.js';
import type { PaymentStrategy } from './payment-strategy.interface.js';

describe('PaymentStrategyFactory', () => {
  it('resolves a registered strategy by provider', () => {
    const stripe = { provider: 'STRIPE' } as PaymentStrategy;
    const factory = new PaymentStrategyFactory([stripe]);

    expect(factory.get('STRIPE')).toBe(stripe);
  });

  it('rejects providers that have no registered adapter', () => {
    const factory = new PaymentStrategyFactory([]);

    expect(() => factory.get('BKASH')).toThrow(BadRequestException);
  });

  it('fails fast when a provider is registered more than once', () => {
    const first = { provider: 'STRIPE' } as PaymentStrategy;
    const second = { provider: 'STRIPE' } as PaymentStrategy;

    expect(() => new PaymentStrategyFactory([first, second])).toThrow(
      'Multiple payment strategies registered for STRIPE.',
    );
  });
});
