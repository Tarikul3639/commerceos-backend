import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/** In-app alert shown to staff when a customer requests a return. */
export const SYSTEM_RETURN_REQUESTED_TEMPLATE = {
  key: 'system.returns.return-requested',
  channel: MessageChannel.SYSTEM,
  type: MessageType.ALERT,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  subject: 'Return requested for order #{{orderNumber}}',
  body: '{{customerName}} requested a return for order #{{orderNumber}}. Return reference: {{returnId}}.',
  requiredVariables: ['orderNumber', 'customerName', 'returnId'],
  description: 'Alert staff when a customer submits a return request.',
  version: 1,
} satisfies MessageTemplate;
