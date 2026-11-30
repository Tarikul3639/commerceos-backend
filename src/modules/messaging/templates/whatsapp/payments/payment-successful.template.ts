import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

/** Provider-neutral WhatsApp payment confirmation; provider approval is required. */
export const WHATSAPP_PAYMENT_SUCCESSFUL_TEMPLATE = {
  key: 'whatsapp.payments.payment-successful',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Payment received! We received {{amount}} for order #{{orderNumber}} on {{paymentDate}}. Thank you, {{customerName}}.',
  requiredVariables: ['amount', 'orderNumber', 'paymentDate', 'customerName'],
  description: 'Confirm successful payment for a customer order.',
  version: 1,
  metadata: { providerCategory: 'UTILITY', templateName: 'payment_successful' },
} satisfies MessageTemplate;
