import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_PAYMENT_FAILED_TEMPLATE = {
  key: 'whatsapp.payments.payment-failed',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.TRANSACTIONAL,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{customerName}}, payment of {{amount}} for order #{{orderNumber}} could not be completed. Try again here: {{retryPaymentUrl}}',
  requiredVariables: [
    'customerName',
    'amount',
    'orderNumber',
    'retryPaymentUrl',
  ],
  description:
    'Inform a customer that their payment failed and provide the retry link.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'payment_failed',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
