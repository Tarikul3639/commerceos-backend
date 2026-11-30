/** Business-origin event names stored in MessageContext metadata. */
export const MESSAGE_CONTEXT_EVENT_NAMES = {
  CUSTOMER_PASSWORD_RESET_REQUESTED: 'customer.password-reset-requested',
  USER_PASSWORD_RESET_REQUESTED: 'user.password-reset-requested',
  USER_REGISTERED: 'user.registered',
  USER_EMAIL_VERIFICATION_REQUESTED: 'user.email-verification-requested',
  ORDER_CREATED: 'order.created',
  ORDER_UPDATED: 'order.updated',
  ORDER_CANCELLED: 'order.cancelled',
  PAYMENT_SUCCESSFUL: 'payment.successful',
  PAYMENT_FAILED: 'payment.failed',
} as const;

export type MessageContextEventName =
  (typeof MESSAGE_CONTEXT_EVENT_NAMES)[keyof typeof MESSAGE_CONTEXT_EVENT_NAMES];
