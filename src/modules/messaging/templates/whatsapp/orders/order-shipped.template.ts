import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

/** Provider-neutral WhatsApp shipment update; provider approval is required. */
export const WHATSAPP_ORDER_SHIPPED_TEMPLATE = {
  key: 'whatsapp.orders.order-shipped',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Good news, {{customerName}}! Order #{{orderNumber}} has been shipped. {{#if trackingNumber}}Tracking number: {{trackingNumber}}.{{/if}} {{#if trackingUrl}}Track your order: {{trackingUrl}}{{/if}}',
  requiredVariables: ['customerName', 'orderNumber'],
  description: 'Notify a customer that their order has shipped.',
  version: 1,
  metadata: { providerCategory: 'UTILITY', templateName: 'order_shipped' },
} satisfies MessageTemplate;
