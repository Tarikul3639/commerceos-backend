import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/** In-app notification shown to staff when an order is cancelled. */
export const SYSTEM_ORDER_CANCELLED_TEMPLATE = {
  key: 'system.orders.order-cancelled',
  channel: MessageChannel.SYSTEM,
  type: MessageType.ALERT,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  subject: 'Order #{{orderNumber}} cancelled',
  body: 'Order #{{orderNumber}} from {{customerName}} was cancelled. {{#if cancellationReason}}Reason: {{cancellationReason}}{{/if}}',
  requiredVariables: ['orderNumber', 'customerName'],
  description: 'Notify staff when a customer order is cancelled.',
  version: 1,
} satisfies MessageTemplate;
