import type { MessageStatus } from '../enums/message-status.enum.js';

/** Normalized outcome returned by a channel strategy/provider adapter. */
export interface MessageResult {
  status: MessageStatus;
  provider: string;
  providerMessageId?: string;
  acceptedAt?: Date;
  error?: {
    code?: string;
    message: string;
    retryable: boolean;
    retryAfterMs?: number;
  };
  metadata?: Record<string, unknown>;
}
