import { MessageChannel } from '../core/enums/message-channel.enum.js';
import type { TemplateKey } from '../templates/registry/template.registry.js';

export type NotificationEventType =
  'AUTHENTICATION' | 'TRANSACTIONAL' | 'ALERT';

export interface NotificationEventConfig {
  readonly eventKey: string;
  readonly label: string;
  readonly description: string;
  readonly templates: Partial<Record<MessageChannel, TemplateKey>>;
  readonly type: NotificationEventType;
}

/** Admin-configurable events and their implemented delivery-channel templates. */
export const NOTIFICATION_EVENT_CONFIG = [
  {
    eventKey: 'auth.user-registered',
    label: 'User registered',
    description: 'Welcome message sent after a new user account is registered.',
    templates: {
      [MessageChannel.EMAIL]: 'email.auth.welcome',
      [MessageChannel.WHATSAPP]: 'whatsapp.auth.welcome',
    },
    type: 'AUTHENTICATION',
  },
  {
    eventKey: 'auth.email-verification',
    label: 'Email verification requested',
    description:
      'Verification link sent when an active user requests email verification.',
    templates: {
      [MessageChannel.EMAIL]: 'email.auth.verify-email',
    },
    type: 'AUTHENTICATION',
  },
  {
    eventKey: 'auth.password-reset',
    label: 'Password reset requested',
    description:
      'Password reset instructions sent when a user requests a password reset.',
    templates: {
      [MessageChannel.EMAIL]: 'email.auth.reset-password',
      [MessageChannel.WHATSAPP]: 'whatsapp.auth.password-reset',
    },
    type: 'AUTHENTICATION',
  },
  {
    eventKey: 'order.created',
    label: 'Order placed',
    description: 'Confirmation after a customer successfully places an order.',
    templates: {
      [MessageChannel.EMAIL]: 'email.orders.order-confirmation',
      [MessageChannel.WHATSAPP]: 'whatsapp.orders.order-confirmation',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'order.processing',
    label: 'Order processing',
    description: 'When order preparation starts.',
    templates: {
      [MessageChannel.EMAIL]: 'email.orders.order-processing',
      [MessageChannel.WHATSAPP]: 'whatsapp.orders.order-processing',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'order.shipped',
    label: 'Order shipped',
    description: 'When an order is handed to the delivery carrier.',
    templates: {
      [MessageChannel.EMAIL]: 'email.orders.order-shipped',
      [MessageChannel.WHATSAPP]: 'whatsapp.orders.order-shipped',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'order.delivered',
    label: 'Order delivered',
    description: 'When delivery is completed.',
    templates: {
      [MessageChannel.EMAIL]: 'email.orders.order-delivered',
      [MessageChannel.WHATSAPP]: 'whatsapp.orders.order-delivered',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'order.cancelled',
    label: 'Order cancelled',
    description: 'When an order is cancelled.',
    templates: {
      [MessageChannel.EMAIL]: 'email.orders.order-cancelled',
      [MessageChannel.WHATSAPP]: 'whatsapp.orders.order-cancelled',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'payment.successful',
    label: 'Payment successful',
    description: 'When payment is confirmed.',
    templates: {
      [MessageChannel.EMAIL]: 'email.payments.payment-successful',
      [MessageChannel.WHATSAPP]: 'whatsapp.payments.payment-successful',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'payment.failed',
    label: 'Payment failed',
    description: 'When a payment attempt fails.',
    templates: {
      [MessageChannel.EMAIL]: 'email.payments.payment-failed',
      [MessageChannel.WHATSAPP]: 'whatsapp.payments.payment-failed',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'return.requested',
    label: 'Return requested',
    description: 'When a customer submits a return request.',
    templates: {
      [MessageChannel.EMAIL]: 'email.returns.return-requested',
      [MessageChannel.WHATSAPP]: 'whatsapp.returns.return-requested',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'return.approved',
    label: 'Return approved',
    description: 'When a return request is approved.',
    templates: {
      [MessageChannel.EMAIL]: 'email.returns.return-approved',
      [MessageChannel.WHATSAPP]: 'whatsapp.returns.return-approved',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'return.rejected',
    label: 'Return rejected',
    description: 'When a return request is rejected.',
    templates: {
      [MessageChannel.EMAIL]: 'email.returns.return-rejected',
      [MessageChannel.WHATSAPP]: 'whatsapp.returns.return-rejected',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'return.completed',
    label: 'Return completed',
    description: 'When a return is completed.',
    templates: {
      [MessageChannel.EMAIL]: 'email.returns.return-completed',
      [MessageChannel.WHATSAPP]: 'whatsapp.returns.return-completed',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'refund.initiated',
    label: 'Refund initiated',
    description: 'When refund processing starts.',
    templates: {
      [MessageChannel.EMAIL]: 'email.payments.refund-initiated',
      [MessageChannel.WHATSAPP]: 'whatsapp.payments.refund-initiated',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'refund.succeeded',
    label: 'Refund successful',
    description: 'When a refund succeeds.',
    templates: {
      [MessageChannel.EMAIL]: 'email.payments.refund-successful',
      [MessageChannel.WHATSAPP]: 'whatsapp.payments.refund-successful',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'refund.failed',
    label: 'Refund failed',
    description: 'When a refund fails.',
    templates: {
      [MessageChannel.EMAIL]: 'email.payments.refund-failed',
      [MessageChannel.WHATSAPP]: 'whatsapp.payments.refund-failed',
    },
    type: 'TRANSACTIONAL',
  },
  {
    eventKey: 'inventory.low-stock',
    label: 'Low stock alert',
    description: 'When inventory reaches the configured low-stock condition.',
    templates: {
      [MessageChannel.EMAIL]: 'email.inventory.low-stock',
      [MessageChannel.WHATSAPP]: 'whatsapp.inventory.low-stock',
    },
    type: 'ALERT',
  },
  {
    eventKey: 'staff.order-created',
    label: 'New order received (staff)',
    description: 'Notify active staff when a customer places a new order.',
    templates: {
      [MessageChannel.EMAIL]: 'email.orders.staff-order-created',
      [MessageChannel.SYSTEM]: 'system.orders.order-created',
    },
    type: 'ALERT',
  },
  {
    eventKey: 'inventory.stock-out',
    label: 'Stock out alert',
    description:
      'Notify active staff when a product or variant becomes out of stock.',
    templates: {
      [MessageChannel.EMAIL]: 'email.inventory.stock-out',
      [MessageChannel.SYSTEM]: 'system.inventory.stock-out',
    },
    type: 'ALERT',
  },
] as const satisfies readonly NotificationEventConfig[];

export type NotificationEventKey =
  (typeof NOTIFICATION_EVENT_CONFIG)[number]['eventKey'];

/** Narrows route parameters and other untrusted strings to configured event keys. */
export function isNotificationEventKey(
  value: string,
): value is NotificationEventKey {
  return NOTIFICATION_EVENT_CONFIG.some((event) => event.eventKey === value);
}
