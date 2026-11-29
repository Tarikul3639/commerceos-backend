import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';
import { WHATSAPP_VERIFY_PHONE_TEMPLATE } from './auth/verify-phone.template.js';
import { WHATSAPP_ORDER_CONFIRMATION_TEMPLATE } from './orders/order-confirmation.template.js';
import { WHATSAPP_ORDER_DELIVERED_TEMPLATE } from './orders/order-delivered.template.js';
import { WHATSAPP_ORDER_SHIPPED_TEMPLATE } from './orders/order-shipped.template.js';
import { WHATSAPP_PAYMENT_SUCCESSFUL_TEMPLATE } from './payments/payment-successful.template.js';

/**
 * Provider-neutral WhatsApp message definitions.
 * Provider-specific approved template IDs and parameter mappings belong in
 * the selected WhatsApp infrastructure adapter, not in this registry.
 */
export const WHATSAPP_TEMPLATE_REGISTRY = {
  [WHATSAPP_VERIFY_PHONE_TEMPLATE.key]: WHATSAPP_VERIFY_PHONE_TEMPLATE,
  [WHATSAPP_ORDER_CONFIRMATION_TEMPLATE.key]:
    WHATSAPP_ORDER_CONFIRMATION_TEMPLATE,
  [WHATSAPP_ORDER_SHIPPED_TEMPLATE.key]: WHATSAPP_ORDER_SHIPPED_TEMPLATE,
  [WHATSAPP_ORDER_DELIVERED_TEMPLATE.key]: WHATSAPP_ORDER_DELIVERED_TEMPLATE,
  [WHATSAPP_PAYMENT_SUCCESSFUL_TEMPLATE.key]:
    WHATSAPP_PAYMENT_SUCCESSFUL_TEMPLATE,
} satisfies Record<string, MessageTemplate>;
