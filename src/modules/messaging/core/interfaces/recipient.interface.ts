import type { RecipientType } from '../enums/recipient-type.enum.js';

/** Resolved destination for a message, independent from provider SDKs. */
export interface MessageRecipient {
  type: RecipientType;
  /** Internal User/Customer identifier when the recipient is known locally. */
  id?: string;
  name?: string;
  email?: string;
  phone?: string;
  /** Provider-specific destination, such as a Telegram chat ID. */
  externalId?: string;
  metadata?: Record<string, unknown>;
}
