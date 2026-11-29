import { Injectable } from '@nestjs/common';
import { PaymentProvider } from '../../../infrastructure/database/generated/prisma/enums.js';
import {
  GatewayBalanceData,
  GatewayBalanceProvider,
} from '../../../modules/payments/contracts/gateway-balance-provider.interface.js';
import { StripeClient } from './stripe.client.js';

/** Maps Stripe's minor-unit balance response to the provider-neutral balance port. */
@Injectable()
export class StripeBalanceAdapter implements GatewayBalanceProvider {
  readonly provider = PaymentProvider.STRIPE;

  constructor(private readonly stripeClient: StripeClient) {}

  async getBalance(): Promise<GatewayBalanceData> {
    const balance = await this.stripeClient.getClient().balance.retrieve();

    return {
      available: this.aggregate(balance.available),
      pending: this.aggregate(balance.pending),
      livemode: balance.livemode,
    };
  }

  private aggregate(
    entries: { amount: number; currency: string }[],
  ): { currency: string; amount: string }[] {
    const totals = new Map<string, bigint>();

    for (const entry of entries) {
      const currency = entry.currency.toUpperCase();
      totals.set(currency, (totals.get(currency) ?? 0n) + BigInt(entry.amount));
    }

    return [...totals.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([currency, amount]) => ({
        currency,
        amount: this.minorToMajor(amount, currency),
      }));
  }

  private minorToMajor(amount: bigint, currency: string): string {
    const fractionDigits =
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
      }).resolvedOptions().maximumFractionDigits ?? 2;
    const divisor = 10n ** BigInt(fractionDigits);
    const absolute = amount < 0n ? -amount : amount;
    const whole = absolute / divisor;

    if (fractionDigits === 0) {
      return `${amount < 0n ? '-' : ''}${whole}`;
    }

    const fraction = (absolute % divisor)
      .toString()
      .padStart(fractionDigits, '0')
      .replace(/0+$/, '');

    return `${amount < 0n ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
  }
}
