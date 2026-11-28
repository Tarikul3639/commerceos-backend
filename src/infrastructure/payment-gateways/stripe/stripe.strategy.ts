import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';
import { PaymentProvider } from '../../database/generated/prisma/enums.js';
import { StripeClient } from './stripe.client.js';
import { toStripeMinorUnits } from './stripe.mapper.js';
import { CheckoutLineItem } from '../../../modules/payments/strategies/payment-strategy.interface.js';

export interface CreateStorefrontCheckoutSessionInput {
  checkoutId: string;
  checkoutNumber: string;
  lineItems: CheckoutLineItem[];
  discountAmount: string;
  shippingFee: string;
  taxAmount: string;
  currency: string;
  successUrl: string;
  cancelUrl: string;
  idempotencyKey: string;
}

@Injectable()
export class StripeStrategy {
  readonly provider = PaymentProvider.STRIPE;

  constructor(private readonly stripeClient: StripeClient) {}

  /** Fail fast before creating a local Checkout when Stripe credentials are absent. */
  assertConfigured(): void {
    this.stripeClient.getClient();
  }

  /**
   * Creates a hosted payment session from the immutable Checkout snapshot.
   * No Order or Payment record is needed until Stripe confirms payment.
   */
  async createStorefrontCheckoutSession(
    input: CreateStorefrontCheckoutSessionInput,
  ): Promise<{ sessionId: string; checkoutUrl: string }> {
    const stripe = this.stripeClient.getClient();
    const lineItems = input.lineItems.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: input.currency.toLowerCase(),
        unit_amount: toStripeMinorUnits(item.unitPrice),
        product_data: {
          name: item.name,
          ...(item.imageUrl ? { images: [item.imageUrl] } : {}),
        },
      },
    }));

    if (Number(input.shippingFee) > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: input.currency.toLowerCase(),
          unit_amount: toStripeMinorUnits(input.shippingFee),
          product_data: { name: 'Shipping' },
        },
      });
    }

    if (Number(input.taxAmount) > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: input.currency.toLowerCase(),
          unit_amount: toStripeMinorUnits(input.taxAmount),
          product_data: { name: 'Tax' },
        },
      });
    }

    const discounts = [];
    if (Number(input.discountAmount) > 0) {
      const coupon = await stripe.coupons.create(
        {
          amount_off: toStripeMinorUnits(input.discountAmount),
          currency: input.currency.toLowerCase(),
          duration: 'once',
          name: `Discount · Checkout ${input.checkoutNumber}`,
        },
        {
          idempotencyKey: `commerceos-checkout-coupon-${input.checkoutId}`,
        },
      );
      discounts.push({ coupon: coupon.id });
    }

    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        line_items: lineItems,
        ...(discounts.length ? { discounts } : {}),
        client_reference_id: input.checkoutId,
        metadata: {
          checkoutId: input.checkoutId,
          checkoutNumber: input.checkoutNumber,
        },
        payment_intent_data: {
          metadata: {
            checkoutId: input.checkoutId,
            checkoutNumber: input.checkoutNumber,
          },
        },
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
      },
      { idempotencyKey: input.idempotencyKey },
    );

    if (!session.url) throw new Error('Stripe did not return a Checkout URL.');
    return { sessionId: session.id, checkoutUrl: session.url };
  }

  async retrieveCheckoutSession(sessionId: string): Promise<string | null> {
    const session = await this.stripeClient
      .getClient()
      .checkout.sessions.retrieve(sessionId);
    return session.url;
  }

  async retrieveCheckoutSessionDetails(
    sessionId: string,
  ): Promise<Stripe.Checkout.Session> {
    return this.stripeClient.getClient().checkout.sessions.retrieve(sessionId);
  }

  async getCheckoutSessionState(sessionId: string): Promise<{
    status: Stripe.Checkout.Session.Status | null;
    paymentStatus: Stripe.Checkout.Session.PaymentStatus | null;
  }> {
    const session = await this.stripeClient
      .getClient()
      .checkout.sessions.retrieve(sessionId);
    return { status: session.status, paymentStatus: session.payment_status };
  }

  /** Expires a hosted session before releasing its local inventory hold. */
  async expireCheckoutSession(sessionId: string): Promise<void> {
    await this.stripeClient.getClient().checkout.sessions.expire(sessionId);
  }

  /** Uses a stable idempotency key so webhook retries cannot duplicate refunds. */
  async refundPaymentIntent(
    paymentIntentId: string,
    checkoutId: string,
  ): Promise<string> {
    const refund = await this.stripeClient
      .getClient()
      .refunds.create(
        { payment_intent: paymentIntentId },
        { idempotencyKey: `commerceos-late-checkout-refund-${checkoutId}` },
      );
    return refund.id;
  }
}
