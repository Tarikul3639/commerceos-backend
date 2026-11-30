import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_RETURN_REJECTED_TEMPLATE = {
  key: 'whatsapp.returns.return-rejected',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, return request {{returnNo}} for order #{{orderNumber}} was rejected. Reason: {{rejectionReason}}.',
  requiredVariables: [
    'customerName',
    'returnNo',
    'orderNumber',
    'rejectionReason',
  ],
  description: 'Notify a customer that their return request was rejected.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'return_rejected',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
