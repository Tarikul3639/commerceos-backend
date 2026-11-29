import { Module } from '@nestjs/common';
import { StripeClient } from './stripe.client.js';
import { StripePaymentGatewayAdapter } from './stripe-payment-gateway.adapter.js';
import { StripeBalanceAdapter } from './stripe-balance.adapter.js';

/** Composition boundary for Stripe's SDK client and application-port adapter. */
@Module({
  providers: [StripeClient, StripePaymentGatewayAdapter, StripeBalanceAdapter],
  exports: [StripePaymentGatewayAdapter, StripeBalanceAdapter],
})
export class StripeGatewayModule {}
