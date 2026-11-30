import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/** In-app alert shown to staff when an order payment fails. */
export const SYSTEM_PAYMENT_FAILED_TEMPLATE = {
  key: 'system.payments.payment-failed',
  channel: MessageChannel.SYSTEM,
  type: MessageType.ALERT,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  subject: 'Payment failed for order #{{orderNumber}}',
  body: 'The payment of {{amount}} for order #{{orderNumber}} could not be completed.',
  requiredVariables: ['orderNumber', 'amount'],
  description: 'Alert staff when an order payment fails.',
  version: 1,
} satisfies MessageTemplate;
