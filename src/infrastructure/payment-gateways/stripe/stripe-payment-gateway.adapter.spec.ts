import { describe, expect, it, vi } from 'vitest';
import { StripeClient } from './stripe.client.js';
import { StripePaymentGatewayAdapter } from './stripe-payment-gateway.adapter.js';

describe('StripePaymentGatewayAdapter', () => {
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
