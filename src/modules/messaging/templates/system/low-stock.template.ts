import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { MessageType } from '../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/** In-app alert shown to staff when stock reaches its configured threshold. */
export const SYSTEM_LOW_STOCK_TEMPLATE = {
  key: 'system.inventory.low-stock',
  channel: MessageChannel.SYSTEM,
  type: MessageType.ALERT,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  subject: 'Low stock: {{productName}}',
  body: '{{productName}} (SKU: {{sku}}) has {{availableQuantity}} units remaining. Low-stock threshold: {{threshold}}.',
  requiredVariables: ['productName', 'sku', 'availableQuantity', 'threshold'],
  description:
    'Alert staff when inventory reaches its configured low-stock threshold.',
  version: 1,
} satisfies MessageTemplate;
