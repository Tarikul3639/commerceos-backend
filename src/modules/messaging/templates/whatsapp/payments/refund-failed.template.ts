import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_REFUND_FAILED_TEMPLATE = {
  key: 'whatsapp.payments.refund-failed',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, refund {{refundId}} for order #{{orderNumber}} could not be completed. Amount: {{amount}} {{currency}}. Please contact support.',
  requiredVariables: [
    'customerName',
    'refundId',
    'orderNumber',
    'amount',
    'currency',
  ],
  description: 'Notify a customer that their refund failed.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'refund_failed',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
