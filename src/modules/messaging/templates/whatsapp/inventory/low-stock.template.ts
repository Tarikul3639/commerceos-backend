import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

/** Staff-facing WhatsApp alert when inventory reaches its configured threshold. */
export const WHATSAPP_LOW_STOCK_TEMPLATE = {
  key: 'whatsapp.inventory.low-stock',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.ALERT,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Low stock alert: {{productName}} (SKU: {{sku}}) has {{availableQuantity}} units remaining. Threshold: {{threshold}}. Review inventory: {{productUrl}}',
  requiredVariables: [
    'productName',
    'sku',
    'availableQuantity',
    'threshold',
    'productUrl',
  ],
  description:
    'Alert store operators when a product reaches its low-stock threshold.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'low_stock_alert',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
