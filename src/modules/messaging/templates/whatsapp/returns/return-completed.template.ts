import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_RETURN_COMPLETED_TEMPLATE = {
  key: 'whatsapp.returns.return-completed',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, return {{returnNo}} for order #{{orderNumber}} has been completed.',
  requiredVariables: ['customerName', 'returnNo', 'orderNumber'],
  description: 'Notify a customer that their return has been completed.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'return_completed',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
