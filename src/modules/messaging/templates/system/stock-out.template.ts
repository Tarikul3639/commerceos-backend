import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/** In-app alert shown to staff when a product or variant is depleted. */
export const SYSTEM_STOCK_OUT_TEMPLATE = {
  key: 'system.inventory.stock-out',
  channel: MessageChannel.SYSTEM,
  type: MessageType.ALERT,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  subject: 'Out of stock: {{productName}}',
  body: '{{productName}} (SKU: {{sku}}) is now out of stock.',
  requiredVariables: ['productName', 'sku'],
  description: 'Alert staff when a product or variant reaches zero stock.',
  version: 1,
} satisfies MessageTemplate;
