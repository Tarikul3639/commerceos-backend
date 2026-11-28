import { describe, expect, it, vi } from 'vitest';
import type Stripe from 'stripe';
import { StripeClient } from './stripe.client.js';
import { StripePaymentGatewayAdapter } from './stripe-payment-gateway.adapter.js';

describe('StripePaymentGatewayAdapter', () => {
  it('uses a Stripe-compatible coupon name when a checkout discount is applied', async () => {
    const createSession = vi.fn().mockResolvedValue({
      id: 'cs_test_discount',
      url: 'https://checkout.stripe.test/session',
    });
    const createCoupon = vi.fn().mockResolvedValue({ id: 'coupon_test_123' });
    const stripeClient = {
      getClient: () => ({
        coupons: { create: createCoupon },
        checkout: { sessions: { create: createSession } },
      }),
    } as unknown as StripeClient;
    const adapter = new StripePaymentGatewayAdapter(stripeClient);

    await adapter.createStorefrontCheckoutSession({
      checkoutId: 'checkout-12345678-1234-1234-1234-1234567890ab',
      checkoutNumber: 'checkout-12345678-1234-1234-1234-1234567890ab',
      customerEmail: 'customer@example.com',
      lineItems: [{ name: 'Test Product', quantity: 1, unitPrice: '100.00' }],
      discountAmount: '10.00',
      shippingFee: '0',
      taxAmount: '0',
      currency: 'BDT',
      successUrl: 'https://store.example/checkout/success',
      cancelUrl: 'https://store.example/checkout/cancel',
      idempotencyKey: 'commerceos-checkout-test',
    });

    expect(createCoupon).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Checkout discount' }),
      expect.any(Object),
    );
    const couponParams = createCoupon.mock.calls[0]?.[0] as
      Stripe.CouponCreateParams | undefined;
    expect(couponParams?.name?.length).toBeLessThanOrEqual(40);
    expect(createSession).toHaveBeenCalledWith(
      expect.objectContaining({ discounts: [{ coupon: 'coupon_test_123' }] }),
      expect.any(Object),
    );
  });

  it('passes the customer email and product images to the hosted Checkout Session', async () => {
    const create = vi.fn().mockResolvedValue({
      id: 'cs_test_123',
      url: 'https://checkout.stripe.test/session',
    });
    const stripeClient = {
      getClient: () => ({ checkout: { sessions: { create } } }),
    } as unknown as StripeClient;
    const adapter = new StripePaymentGatewayAdapter(stripeClient);

    const result = await adapter.createStorefrontCheckoutSession({
      checkoutId: 'checkout-1',
      checkoutNumber: 'checkout-1',
      customerEmail: 'customer@example.com',
      lineItems: [
        {
          name: 'Test Product',
          imageUrl: 'https://cdn.example.com/product-1.jpg',
          quantity: 2,
          unitPrice: '50.00',
        },
      ],
      discountAmount: '0',
      shippingFee: '0',
      taxAmount: '0',
      currency: 'BDT',
      successUrl: 'https://store.example/checkout/success',
      cancelUrl: 'https://store.example/checkout/cancel',
      idempotencyKey: 'commerceos-checkout-checkout-1',
    });

    expect(result).toEqual({
      sessionId: 'cs_test_123',
      checkoutUrl: 'https://checkout.stripe.test/session',
    });
    const payload = create.mock.calls[0]?.[0] as
      Stripe.Checkout.SessionCreateParams | undefined;
    expect(payload).toMatchObject({
      customer_email: 'customer@example.com',
      line_items: [
        {
          price_data: {
            product_data: {
              images: ['https://cdn.example.com/product-1.jpg'],
            },
          },
        },
      ],
    });
    expect(create).toHaveBeenCalledWith(expect.any(Object), {
      idempotencyKey: 'commerceos-checkout-checkout-1',
    });
  });

  it('verifies and normalizes a paid Checkout event without leaking Stripe payloads', () => {
    const session = {
      id: 'cs_test_123',
      metadata: { checkoutId: 'checkout-1' },
      client_reference_id: 'checkout-1',
      mode: 'payment',
      status: 'complete',
      payment_status: 'paid',
      amount_total: 12000,
      currency: 'bdt',
      payment_intent: { id: 'pi_test_123' },
    };
    const constructEvent = vi.fn().mockReturnValue({
      id: 'evt_test_123',
      type: 'checkout.session.completed',
      data: { object: session },
    });
    const stripeClient = {
      getClient: () => ({ webhooks: { constructEvent } }),
    } as unknown as StripeClient;
    const adapter = new StripePaymentGatewayAdapter(stripeClient);

    const event = adapter.verifyWebhookEvent(
      Buffer.from('raw-body'),
      'stripe-signature',
      'webhook-secret',
    );

    expect(constructEvent).toHaveBeenCalledWith(
      expect.any(Buffer),
      'stripe-signature',
      'webhook-secret',
    );
    expect(event).toEqual({
      id: 'evt_test_123',
      provider: 'STRIPE',
      paymentMethod: 'CARD',
      type: 'PAYMENT_SUCCEEDED',
      session: {
        id: 'cs_test_123',
        provider: 'STRIPE',
        paymentMethod: 'CARD',
        checkoutId: 'checkout-1',
        clientReferenceId: 'checkout-1',
        mode: 'payment',
        status: 'complete',
        paymentStatus: 'paid',
        amountTotalMinor: 12000,
        currency: 'bdt',
        paymentIntentId: 'pi_test_123',
      },
    });
  });

  it('ignores verified Stripe event types outside the Checkout payment lifecycle', () => {
    const stripeClient = {
      getClient: () => ({
        webhooks: {
          constructEvent: vi.fn().mockReturnValue({
            id: 'evt_other',
            type: 'customer.updated',
            data: { object: {} },
          }),
        },
      }),
    } as unknown as StripeClient;
    const adapter = new StripePaymentGatewayAdapter(stripeClient);

    expect(
      adapter.verifyWebhookEvent(Buffer.from('body'), 'sig', 'secret'),
    ).toBeNull();
  });
});
