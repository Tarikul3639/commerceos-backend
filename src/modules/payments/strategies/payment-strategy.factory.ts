import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { PaymentStrategy } from './payment-strategy.interface.js';
import { PAYMENT_STRATEGIES } from './payment-strategy.tokens.js';

/** Resolves an application port by provider without coupling Checkout to an SDK. */
@Injectable()
export class PaymentStrategyFactory {
  private readonly strategiesByProvider: Map<string, PaymentStrategy>;

  constructor(@Inject(PAYMENT_STRATEGIES) strategies: PaymentStrategy[]) {
    this.strategiesByProvider = new Map();
    for (const strategy of strategies) {
      if (this.strategiesByProvider.has(strategy.provider)) {
        throw new Error(
          `Multiple payment strategies registered for ${strategy.provider}.`,
        );
      }
      this.strategiesByProvider.set(strategy.provider, strategy);
    }
  }

  get(provider: string): PaymentStrategy {
    const strategy = this.strategiesByProvider.get(provider);
    if (!strategy) {
      throw new BadRequestException(
        `Payment provider ${provider} is not available for online checkout.`,
      );
    }
    return strategy;
  }
}
