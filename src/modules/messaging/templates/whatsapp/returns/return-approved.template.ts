import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_RETURN_APPROVED_TEMPLATE = {
  key: 'whatsapp.returns.return-approved',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, return request {{returnNo}} for order #{{orderNumber}} has been approved.',
  requiredVariables: ['customerName', 'returnNo', 'orderNumber'],
  description: 'Notify a customer that their return request was approved.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'return_approved',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
