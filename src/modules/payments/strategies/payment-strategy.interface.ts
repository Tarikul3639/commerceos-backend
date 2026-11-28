/** Provider-neutral contract owned by the Payments application layer. */
export type PaymentProviderCode =
  'STRIPE' | 'SSL_COMMERZ' | 'BKASH' | 'NAGAD' | 'ROCKET';

export interface CheckoutLineItem {
  name: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: string;
}

export interface CreateStorefrontCheckoutSessionInput {
  checkoutId: string;
  customerEmail?: string;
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

export interface CheckoutSessionState {
  status: string | null;
  paymentStatus: string | null;
}

/** Normalized session data; no provider SDK types cross this boundary. */
export interface CheckoutPaymentSession {
  id: string;
  provider: PaymentProviderCode;
  paymentMethod: 'CARD' | 'BKASH' | 'NAGAD' | 'ROCKET';
  checkoutId: string | null;
  clientReferenceId: string | null;
  mode: string | null;
  status: string | null;
  paymentStatus: string | null;
  amountTotalMinor: number | null;
  currency: string | null;
  paymentIntentId: string | null;
}

export type CheckoutPaymentEventType =
  'PAYMENT_SUCCEEDED' | 'PAYMENT_FAILED' | 'SESSION_EXPIRED';

export interface CheckoutPaymentEvent {
  id: string;
  provider: PaymentProviderCode;
  paymentMethod: 'CARD' | 'BKASH' | 'NAGAD' | 'ROCKET';
  type: CheckoutPaymentEventType;
  session: CheckoutPaymentSession;
}

/** Application port implemented by provider-specific infrastructure adapters. */
export interface PaymentStrategy {
  readonly provider: PaymentProviderCode;
  assertConfigured(): void;
  createStorefrontCheckoutSession(
    input: CreateStorefrontCheckoutSessionInput,
  ): Promise<{ sessionId: string; checkoutUrl: string }>;
  retrieveCheckoutSession(sessionId: string): Promise<string | null>;
  retrieveCheckoutSessionSnapshot(
    sessionId: string,
  ): Promise<CheckoutPaymentSession>;
  getCheckoutSessionState(sessionId: string): Promise<CheckoutSessionState>;
  expireCheckoutSession(sessionId: string): Promise<void>;
  verifyWebhookEvent(
    rawBody: Buffer,
    signature: string,
    webhookSecret: string,
  ): CheckoutPaymentEvent | null;
  verifyRefundWebhookEvent(
    rawBody: Buffer,
    signature: string,
    webhookSecret: string,
  ): { eventId: string; refundId: string; status: string } | null;
  refundCapturedPayment(
    paymentReference: string,
    idempotencyKey: string,
  ): Promise<{ id: string; status: string | null }>;
}
