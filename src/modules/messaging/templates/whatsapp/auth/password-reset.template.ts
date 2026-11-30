import { MessageChannel } from '../../../core/enums/message-channel.enum.js';
import { MessageType } from '../../../core/enums/message-type.enum.js';
import { TemplateStatus } from '../../../core/enums/template-status.enum.js';
import type { MessageTemplate } from '../../../core/interfaces/message-template.interface.js';

export const WHATSAPP_AUTH_PASSWORD_RESET_TEMPLATE = {
  key: 'whatsapp.auth.password-reset',
  channel: MessageChannel.WHATSAPP,
  type: MessageType.AUTHENTICATION,
  status: TemplateStatus.ACTIVE,
  locale: 'en',
  body: 'Hi {{name}}, reset your {{appName}} password using this secure link: {{resetPasswordUrl}}. The link expires in {{expireIn}}. If you did not request this, ignore this message.',
  requiredVariables: ['name', 'appName', 'resetPasswordUrl', 'expireIn'],
  description: 'Send a password reset link to an account holder.',
  version: 1,
  metadata: {
    providerCategory: 'UTILITY',
    templateName: 'password_reset',
    approvalRequired: true,
  },
} satisfies MessageTemplate;
