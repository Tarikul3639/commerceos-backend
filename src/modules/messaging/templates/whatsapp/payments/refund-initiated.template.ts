import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_REFUND_INITIATED_TEMPLATE = {
  key: 'whatsapp.payments.refund-initiated',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, refund {{refundId}} for order #{{orderNumber}} has been initiated. Amount: {{amount}} {{currency}}.',
  requiredVariables: [
    'customerName',
    'refundId',
    'orderNumber',
    'amount',
    'currency',
  ],
  description: 'Tell a customer that their refund is being processed.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'refund_initiated',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
