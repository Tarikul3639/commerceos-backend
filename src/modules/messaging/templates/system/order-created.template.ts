import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/** In-app notification shown to staff when a new order is placed. */
export const SYSTEM_ORDER_CREATED_TEMPLATE = {
  key: 'system.orders.order-created',
  channel: MessageChannel.SYSTEM,
  type: MessageType.NOTIFICATION,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  subject: 'New order received: #{{orderNumber}}',
  body: 'A new order from {{customerName}} has been placed. Order total: {{total}}.',
  requiredVariables: ['orderNumber', 'customerName', 'total'],
  description: 'Notify staff when a customer places a new order.',
  version: 1,
} satisfies MessageTemplate;
