import { Injectable } from '@nestjs/common';
import Stripe from 'stripe';
import { StripeClient } from './stripe.client.js';
import { toMinorUnits } from './stripe.mapper.js';
import {
  CheckoutPaymentEvent,
  CheckoutPaymentSession,
  CreateStorefrontCheckoutSessionInput,
  PaymentStrategy,
} from '../../../modules/payments/strategies/payment-strategy.interface.js';

/** Stripe SDK adapter. All Stripe-specific payloads and SDK calls stay here. */
@Injectable()
export class StripePaymentGatewayAdapter implements PaymentStrategy {
  readonly provider = 'STRIPE' as const;

  constructor(private readonly stripeClient: StripeClient) {}

  assertConfigured(): void {
    this.stripeClient.getClient();
  }

  async createStorefrontCheckoutSession(
    input: CreateStorefrontCheckoutSessionInput,
  ): Promise<{ sessionId: string; checkoutUrl: string }> {
    const stripe = this.stripeClient.getClient();
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] =
      input.lineItems.map((item) => ({
        quantity: item.quantity,
        price_data: {
          currency: input.currency.toLowerCase(),
          unit_amount: toMinorUnits(item.unitPrice),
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
          unit_amount: toMinorUnits(input.shippingFee),
          product_data: { name: 'Shipping' },
        },
      });
    }
    if (Number(input.taxAmount) > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: input.currency.toLowerCase(),
          unit_amount: toMinorUnits(input.taxAmount),
          product_data: { name: 'Tax' },
        },
      });
    }

    const discounts: Stripe.Checkout.SessionCreateParams.Discount[] = [];
    if (Number(input.discountAmount) > 0) {
      const coupon = await stripe.coupons.create(
        {
          amount_off: toMinorUnits(input.discountAmount),
          currency: input.currency.toLowerCase(),
          duration: 'once',
          // Stripe limits coupon names to 40 characters; do not append the UUID checkout number.
          name: 'Checkout discount',
        },
        { idempotencyKey: `commerceos-checkout-coupon-${input.checkoutId}` },
      );
      discounts.push({ coupon: coupon.id });
    }

    const session = await stripe.checkout.sessions.create(
      {
        mode: 'payment',
        ...(input.customerEmail ? { customer_email: input.customerEmail } : {}),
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

  async retrieveCheckoutSessionSnapshot(
    sessionId: string,
  ): Promise<CheckoutPaymentSession> {
    return this.toApplicationSession(
      await this.stripeClient.getClient().checkout.sessions.retrieve(sessionId),
    );
  }

  async getCheckoutSessionState(sessionId: string) {
    const session = await this.stripeClient
      .getClient()
      .checkout.sessions.retrieve(sessionId);
    return { status: session.status, paymentStatus: session.payment_status };
  }

  async expireCheckoutSession(sessionId: string): Promise<void> {
    await this.stripeClient.getClient().checkout.sessions.expire(sessionId);
  }

  verifyWebhookEvent(
    rawBody: Buffer,
    signature: string,
    webhookSecret: string,
  ): CheckoutPaymentEvent | null {
    const event = this.stripeClient
      .getClient()
      .webhooks.constructEvent(rawBody, signature, webhookSecret);
    const typeMap: Record<string, CheckoutPaymentEvent['type'] | undefined> = {
      'checkout.session.completed': 'PAYMENT_SUCCEEDED',
      'checkout.session.async_payment_succeeded': 'PAYMENT_SUCCEEDED',
      'checkout.session.async_payment_failed': 'PAYMENT_FAILED',
      'checkout.session.expired': 'SESSION_EXPIRED',
    };
    const type = typeMap[event.type];
    if (!type) return null;

    return {
      id: event.id,
      provider: this.provider,
      paymentMethod: 'CARD',
      type,
      session: this.toApplicationSession(
        event.data.object as Stripe.Checkout.Session,
      ),
    };
  }

  verifyRefundWebhookEvent(
    rawBody: Buffer,
    signature: string,
    webhookSecret: string,
  ): { eventId: string; refundId: string; status: string } | null {
    const event = this.stripeClient
      .getClient()
      .webhooks.constructEvent(rawBody, signature, webhookSecret);
    if (event.type !== 'refund.updated') return null;
    const refund = event.data.object;
    return {
      eventId: event.id,
      refundId: refund.id,
      status: refund.status ?? 'pending',
    };
  }

  async refundCapturedPayment(
    paymentReference: string,
    idempotencyKey: string,
  ): Promise<{ id: string; status: string | null }> {
    const refund = await this.stripeClient
      .getClient()
      .refunds.create({ payment_intent: paymentReference }, { idempotencyKey });
    return { id: refund.id, status: refund.status };
  }

  private toApplicationSession(
    session: Stripe.Checkout.Session,
  ): CheckoutPaymentSession {
    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : (session.payment_intent?.id ?? null);
    return {
      id: session.id,
      provider: this.provider,
      paymentMethod: 'CARD',
      checkoutId: session.metadata?.checkoutId ?? null,
      clientReferenceId: session.client_reference_id,
      mode: session.mode,
      status: session.status,
      paymentStatus: session.payment_status,
      amountTotalMinor: session.amount_total,
      currency: session.currency,
      paymentIntentId,
    };
  }
}
