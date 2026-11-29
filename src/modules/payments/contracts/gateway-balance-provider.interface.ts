import type { PaymentProviderCode } from '../strategies/payment-strategy.interface.js';

/** Provider-neutral money balance returned by a payment gateway. Amounts use major currency units. */
export interface GatewayCurrencyBalance {
  currency: string;
  amount: string;
}

/** Application port implemented by gateway-specific infrastructure adapters. */
export interface GatewayBalanceProvider {
  readonly provider: PaymentProviderCode;
  getBalance(): Promise<GatewayBalanceData>;
}

export interface GatewayBalanceData {
  available: GatewayCurrencyBalance[];
  pending: GatewayCurrencyBalance[];
  livemode?: boolean;
}
