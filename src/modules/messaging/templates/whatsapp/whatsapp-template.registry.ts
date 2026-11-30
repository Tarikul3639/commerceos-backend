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
  [WHATSAPP_VERIFY_PHONE_TEMPLATE.key]: WHATSAPP_VERIFY_PHONE_TEMPLATE,
  [WHATSAPP_AUTH_WELCOME_TEMPLATE.key]: WHATSAPP_AUTH_WELCOME_TEMPLATE,
  [WHATSAPP_AUTH_PASSWORD_RESET_TEMPLATE.key]:
    WHATSAPP_AUTH_PASSWORD_RESET_TEMPLATE,
  [WHATSAPP_ORDER_CONFIRMATION_TEMPLATE.key]:
    WHATSAPP_ORDER_CONFIRMATION_TEMPLATE,
  [WHATSAPP_ORDER_PROCESSING_TEMPLATE.key]: WHATSAPP_ORDER_PROCESSING_TEMPLATE,
  [WHATSAPP_ORDER_SHIPPED_TEMPLATE.key]: WHATSAPP_ORDER_SHIPPED_TEMPLATE,
  [WHATSAPP_ORDER_DELIVERED_TEMPLATE.key]: WHATSAPP_ORDER_DELIVERED_TEMPLATE,
  [WHATSAPP_ORDER_CANCELLED_TEMPLATE.key]: WHATSAPP_ORDER_CANCELLED_TEMPLATE,
  [WHATSAPP_PAYMENT_SUCCESSFUL_TEMPLATE.key]:
    WHATSAPP_PAYMENT_SUCCESSFUL_TEMPLATE,
  [WHATSAPP_PAYMENT_FAILED_TEMPLATE.key]: WHATSAPP_PAYMENT_FAILED_TEMPLATE,
  [WHATSAPP_RETURN_REQUESTED_TEMPLATE.key]: WHATSAPP_RETURN_REQUESTED_TEMPLATE,
  [WHATSAPP_RETURN_APPROVED_TEMPLATE.key]: WHATSAPP_RETURN_APPROVED_TEMPLATE,
  [WHATSAPP_RETURN_REJECTED_TEMPLATE.key]: WHATSAPP_RETURN_REJECTED_TEMPLATE,
  [WHATSAPP_RETURN_COMPLETED_TEMPLATE.key]: WHATSAPP_RETURN_COMPLETED_TEMPLATE,
  [WHATSAPP_REFUND_INITIATED_TEMPLATE.key]: WHATSAPP_REFUND_INITIATED_TEMPLATE,
  [WHATSAPP_REFUND_SUCCESSFUL_TEMPLATE.key]:
    WHATSAPP_REFUND_SUCCESSFUL_TEMPLATE,
  [WHATSAPP_REFUND_FAILED_TEMPLATE.key]: WHATSAPP_REFUND_FAILED_TEMPLATE,
  [WHATSAPP_LOW_STOCK_TEMPLATE.key]: WHATSAPP_LOW_STOCK_TEMPLATE,
} satisfies Record<string, MessageTemplate>;
