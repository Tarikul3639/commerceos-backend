import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';
import { WHATSAPP_AUTH_PASSWORD_RESET_TEMPLATE } from './auth/password-reset.template.js';
import { WHATSAPP_LOW_STOCK_TEMPLATE } from './inventory/low-stock.template.js';
import { WHATSAPP_VERIFY_PHONE_TEMPLATE } from './auth/verify-phone.template.js';
import { WHATSAPP_AUTH_WELCOME_TEMPLATE } from './auth/welcome.template.js';
import { WHATSAPP_ORDER_CANCELLED_TEMPLATE } from './orders/order-cancelled.template.js';
import { WHATSAPP_ORDER_CONFIRMATION_TEMPLATE } from './orders/order-confirmation.template.js';
import { WHATSAPP_ORDER_DELIVERED_TEMPLATE } from './orders/order-delivered.template.js';
import { WHATSAPP_ORDER_PROCESSING_TEMPLATE } from './orders/order-processing.template.js';
import { WHATSAPP_ORDER_SHIPPED_TEMPLATE } from './orders/order-shipped.template.js';
import { WHATSAPP_PAYMENT_FAILED_TEMPLATE } from './payments/payment-failed.template.js';
import { WHATSAPP_PAYMENT_SUCCESSFUL_TEMPLATE } from './payments/payment-successful.template.js';
import { WHATSAPP_REFUND_FAILED_TEMPLATE } from './payments/refund-failed.template.js';
import { WHATSAPP_REFUND_INITIATED_TEMPLATE } from './payments/refund-initiated.template.js';
import { WHATSAPP_REFUND_SUCCESSFUL_TEMPLATE } from './payments/refund-successful.template.js';
import { WHATSAPP_RETURN_APPROVED_TEMPLATE } from './returns/return-approved.template.js';
import { WHATSAPP_RETURN_COMPLETED_TEMPLATE } from './returns/return-completed.template.js';
import { WHATSAPP_RETURN_REJECTED_TEMPLATE } from './returns/return-rejected.template.js';
import { WHATSAPP_RETURN_REQUESTED_TEMPLATE } from './returns/return-requested.template.js';

/** Provider-neutral templates. Meta approval and exact mapping are required for delivery. */
export const WHATSAPP_TEMPLATE_REGISTRY = {
  'whatsapp.auth.verify-phone': WHATSAPP_VERIFY_PHONE_TEMPLATE,
  'whatsapp.auth.welcome': WHATSAPP_AUTH_WELCOME_TEMPLATE,
  'whatsapp.auth.password-reset': WHATSAPP_AUTH_PASSWORD_RESET_TEMPLATE,
  'whatsapp.orders.order-confirmation': WHATSAPP_ORDER_CONFIRMATION_TEMPLATE,
  'whatsapp.orders.order-processing': WHATSAPP_ORDER_PROCESSING_TEMPLATE,
  'whatsapp.orders.order-shipped': WHATSAPP_ORDER_SHIPPED_TEMPLATE,
  'whatsapp.orders.order-delivered': WHATSAPP_ORDER_DELIVERED_TEMPLATE,
  'whatsapp.orders.order-cancelled': WHATSAPP_ORDER_CANCELLED_TEMPLATE,
  'whatsapp.payments.payment-successful': WHATSAPP_PAYMENT_SUCCESSFUL_TEMPLATE,
  'whatsapp.payments.payment-failed': WHATSAPP_PAYMENT_FAILED_TEMPLATE,
  'whatsapp.returns.return-requested': WHATSAPP_RETURN_REQUESTED_TEMPLATE,
  'whatsapp.returns.return-approved': WHATSAPP_RETURN_APPROVED_TEMPLATE,
  'whatsapp.returns.return-rejected': WHATSAPP_RETURN_REJECTED_TEMPLATE,
  'whatsapp.returns.return-completed': WHATSAPP_RETURN_COMPLETED_TEMPLATE,
  'whatsapp.payments.refund-initiated': WHATSAPP_REFUND_INITIATED_TEMPLATE,
  'whatsapp.payments.refund-successful': WHATSAPP_REFUND_SUCCESSFUL_TEMPLATE,
  'whatsapp.payments.refund-failed': WHATSAPP_REFUND_FAILED_TEMPLATE,
  'whatsapp.inventory.low-stock': WHATSAPP_LOW_STOCK_TEMPLATE,
} satisfies Record<string, MessageTemplate>;
