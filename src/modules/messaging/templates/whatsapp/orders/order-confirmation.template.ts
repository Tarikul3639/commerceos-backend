import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

/** Provider-neutral WhatsApp order confirmation; provider approval is required. */
export const WHATSAPP_ORDER_CONFIRMATION_TEMPLATE = {
  key: 'whatsapp.orders.order-confirmation',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, your order #{{orderNumber}} has been confirmed. Order total: {{total}}. Thank you for shopping with {{appName}}.',
  requiredVariables: ['customerName', 'orderNumber', 'total', 'appName'],
  description: 'Confirm that a customer order has been received.',
  version: 1,
  metadata: { providerCategory: 'UTILITY', templateName: 'order_confirmation' },
} satisfies MessageTemplate;
