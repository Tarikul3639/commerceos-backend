import { MessagePriority } from '../enums/message-priority.enum.js';

/** Shared defaults; channel/provider-specific limits belong in infrastructure config. */
export const MESSAGING_DEFAULTS = {
  maxAttempts: 3,
  retryDelayMs: 30_000,
  maxRetryDelayMs: 15 * 60_000,
  priority: MessagePriority.NORMAL,
} as const;

export const MESSAGING_QUEUE = {
  name: 'messaging',
  dispatchJob: 'dispatch-message',
} as const;

export const MESSAGING_IDEMPOTENCY = {
  /** Maximum accepted idempotency-key length for persisted message requests. */
  maxKeyLength: 256,
} as const;
