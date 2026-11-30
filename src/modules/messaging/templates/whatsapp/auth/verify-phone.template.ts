import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

/**
 * Provider-neutral WhatsApp authentication content.
 * The final provider template must be approved by Meta before production use.
 */
export const WHATSAPP_VERIFY_PHONE_TEMPLATE = {
  key: 'whatsapp.auth.verify-phone',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.AUTHENTICATION,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Your {{appName}} verification code is {{code}}. It expires in {{expireIn}}. Do not share this code with anyone.',
  requiredVariables: ['appName', 'code', 'expireIn'],
  description: 'Send a one-time code to verify a customer phone number.',
  version: 1,
  metadata: {
    providerCategory: 'AUTHENTICATION',
    templateName: 'verify_phone',
  },
} satisfies MessageTemplate;
