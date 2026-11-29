import type { MessageChannel } from '../enums/message-channel.enum.js';
import type { MessagePriority } from '../enums/message-priority.enum.js';
import type { MessageStatus } from '../enums/message-status.enum.js';
import type { MessageType } from '../enums/message-type.enum.js';
import type { MessageRecipient } from './recipient.interface.js';
import type { MessageContext } from '../types/message-context.type.js';
import type { TemplateVariables } from '../types/template-variables.type.js';

/** Persistable, provider-neutral representation of one delivery attempt lifecycle. */
export interface Message {
  id: string;
  channel: MessageChannel;
  type: MessageType;
  status: MessageStatus;
  priority: MessagePriority;
  recipient: MessageRecipient;
  templateKey?: string;
  templateVariables?: TemplateVariables;
  subject?: string;
  text?: string;
  html?: string;
  provider?: string;
  providerMessageId?: string;
  idempotencyKey?: string;
  attemptCount: number;
  maxAttempts: number;
  scheduledAt?: Date;
  acceptedAt?: Date;
  sentAt?: Date;
  deliveredAt?: Date;
  readAt?: Date;
  failedAt?: Date;
  lastError?: string;
  context?: MessageContext;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}
