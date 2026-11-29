import type { MessageChannel } from '../enums/message-channel.enum.js';
import type { MessageType } from '../enums/message-type.enum.js';
import type { TemplateStatus } from '../enums/template-status.enum.js';
import type { TemplateVariables } from '../types/template-variables.type.js';

/** Provider-neutral template definition. Rendering is handled by the template layer. */
export interface MessageTemplate {
  key: string;
  channel: MessageChannel;
  type: MessageType;
  status: TemplateStatus;
  locale?: string;
  subject?: string;
  /** Template source or pre-rendered body, depending on the channel renderer. */
  body: string;
  /** Names required by this template; used for validation before rendering. */
  requiredVariables?: readonly string[];
  defaultVariables?: TemplateVariables;
  description?: string;
  version?: number;
  metadata?: Record<string, unknown>;
}
