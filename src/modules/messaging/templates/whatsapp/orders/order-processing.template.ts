import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_ORDER_PROCESSING_TEMPLATE = {
  key: 'whatsapp.orders.order-processing',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, we have started processing order #{{orderNumber}}. Track your order: {{orderUrl}}',
  requiredVariables: ['customerName', 'orderNumber', 'orderUrl'],
  description: 'Notify a customer that order preparation has started.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'order_processing',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
