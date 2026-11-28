import { Module } from '@nestjs/common';
import { StripeClient } from './stripe.client.js';
import { StripePaymentGatewayAdapter } from './stripe-payment-gateway.adapter.js';

/** Composition boundary for Stripe's SDK client and application-port adapter. */
@Module({
  providers: [StripeClient, StripePaymentGatewayAdapter],
  exports: [StripePaymentGatewayAdapter],
})
export class StripeGatewayModule {}
