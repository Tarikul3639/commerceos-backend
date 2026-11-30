import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/** In-app notification shown to staff after a supported order status change. */
export const SYSTEM_ORDER_UPDATED_TEMPLATE = {
  key: 'system.orders.order-updated',
  channel: MessageChannel.SYSTEM,
  type: MessageType.NOTIFICATION,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  subject: 'Order #{{orderNumber}} updated',
  body: 'Order #{{orderNumber}} is now {{status}}.',
  requiredVariables: ['orderNumber', 'status'],
  description: 'Notify staff when an order fulfilment status changes.',
  version: 1,
} satisfies MessageTemplate;
