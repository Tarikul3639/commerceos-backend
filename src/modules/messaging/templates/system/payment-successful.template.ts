import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/** In-app notification shown to staff after a successful payment. */
export const SYSTEM_PAYMENT_SUCCESSFUL_TEMPLATE = {
  key: 'system.payments.payment-successful',
  channel: MessageChannel.SYSTEM,
  type: MessageType.NOTIFICATION,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  subject: 'Payment received for order #{{orderNumber}}',
  body: 'A payment of {{amount}} was successfully received for order #{{orderNumber}}.',
  requiredVariables: ['orderNumber', 'amount'],
  description: 'Notify staff when an order payment succeeds.',
  version: 1,
} satisfies MessageTemplate;
