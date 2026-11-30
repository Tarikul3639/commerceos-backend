import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_RETURN_REQUESTED_TEMPLATE = {
  key: 'whatsapp.returns.return-requested',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, we received return request {{returnNo}} for order #{{orderNumber}}. Reason: {{reason}}.',
  requiredVariables: ['customerName', 'returnNo', 'orderNumber', 'reason'],
  description: 'Confirm receipt of a customer return request.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'return_requested',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
