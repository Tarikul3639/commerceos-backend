import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_AUTH_WELCOME_TEMPLATE = {
  key: 'whatsapp.auth.welcome',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.AUTHENTICATION,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{name}}, your {{appName}} account is ready. Set your password securely: {{passwordSetupUrl}}. This link expires in {{expireIn}}.',
  requiredVariables: ['name', 'appName', 'passwordSetupUrl', 'expireIn'],
  description:
    'Welcome a newly created staff account and provide its secure password setup link.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'account_welcome',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
