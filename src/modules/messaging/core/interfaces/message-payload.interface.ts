import type { MessageChannel } from '../enums/message-channel.enum.js';
import type { MessagePriority } from '../enums/message-priority.enum.js';
import type { MessageType } from '../enums/message-type.enum.js';
import type { MessageRecipient } from './recipient.interface.js';
import type { MessageContext } from '../types/message-context.type.js';
import type { TemplateVariables } from '../types/template-variables.type.js';
import type { TemplateKey } from '../../templates/registry/template.registry.js';

/** Input accepted by the Messaging application layer before persistence/dispatch. */
export interface MessagePayload {
  channel: MessageChannel;
  type: MessageType;
  recipient: MessageRecipient;
  priority?: MessagePriority;
  /** Resolve a registered channel template when supplied. */
  templateKey?: TemplateKey;
  templateVariables?: TemplateVariables;
  /** Optional rendered content for direct/non-template messages. */
  subject?: string;
  text?: string;
  html?: string;
  /** Destination used by staff-facing SYSTEM inbox messages. */
  link?: string;
  context?: MessageContext;
  /** Stable caller-generated key used to prevent duplicate dispatch. */
  idempotencyKey?: string;
  scheduledAt?: Date;
  metadata?: Record<string, unknown>;
}
