import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

/** Provider-neutral WhatsApp delivery confirmation; provider approval is required. */
export const WHATSAPP_ORDER_DELIVERED_TEMPLATE = {
  key: 'whatsapp.orders.order-delivered',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, your order #{{orderNumber}} was delivered on {{deliveredDate}}. Thank you for choosing {{appName}}!',
  requiredVariables: [
    'customerName',
    'orderNumber',
    'deliveredDate',
    'appName',
  ],
  description: 'Confirm successful delivery of a customer order.',
  version: 1,
  metadata: { providerCategory: 'UTILITY', templateName: 'order_delivered' },
} satisfies MessageTemplate;
