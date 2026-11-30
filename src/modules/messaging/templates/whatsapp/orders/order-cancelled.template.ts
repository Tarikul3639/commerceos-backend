import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_ORDER_CANCELLED_TEMPLATE = {
  key: 'whatsapp.orders.order-cancelled',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, order #{{orderNumber}} has been cancelled. For help, visit {{supportUrl}}.',
  requiredVariables: ['customerName', 'orderNumber', 'supportUrl'],
  description: 'Notify a customer that their order was cancelled.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'order_cancelled',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
