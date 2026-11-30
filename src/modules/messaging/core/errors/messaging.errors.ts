import { ServiceUnavailableException } from '@nestjs/common';

/** Base error for application-level messaging failures. */
export class MessagingError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Error raised when a message contains invalid data. */
export class InvalidMessageError extends MessagingError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'INVALID_MESSAGE', details);
  }
}

/** Error raised when no messaging strategy exists for the requested channel. */
export class StrategyNotFoundError extends MessagingError {
  constructor(channel: string) {
    super(
      `No messaging strategy is registered for channel: ${channel}.`,
      'STRATEGY_NOT_FOUND',
      { channel },
    );
  }
}

/** Error raised when the message recipient cannot be resolved. */
export class RecipientResolutionError extends MessagingError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, 'RECIPIENT_RESOLUTION_FAILED', details);
  }
}

/** Error raised when the requested message template cannot be resolved. */
export class TemplateResolutionError extends MessagingError {
  constructor(templateKey: string, details?: Record<string, unknown>) {
    super(
      `Unable to resolve message template: ${templateKey}.`,
      'TEMPLATE_RESOLUTION_FAILED',
      { templateKey, ...details },
    );
  }
}

/** Error raised when the requested message does not exist. */
export class MessageNotFoundError extends MessagingError {
  constructor(messageId: string) {
    super(`Message not found: ${messageId}.`, 'MESSAGE_NOT_FOUND', {
      messageId,
    });
  }
}

/** Error raised when a messaging channel is globally disabled. */
export class MessageChannelDisabledError extends ServiceUnavailableException {
  constructor(
    channel: string,
    message = 'This messaging channel is temporarily unavailable. Please try again later.',
  ) {
    super({
      success: false,
      message,
      code: 'MESSAGE_CHANNEL_DISABLED',
      details: { channel },
    });
    this.name = 'MessageChannelDisabledError';
  }
}

/** Error raised when recipient preferences disable message delivery. */
export class MessagePreferenceDisabledError extends MessagingError {
  constructor(channel: string, recipientId?: string) {
    super(
      'Message delivery is disabled by recipient preferences.',
      'MESSAGE_PREFERENCE_DISABLED',
      { channel, recipientId },
    );
  }
}

/** Error raised when an idempotency key is reused with a different payload. */
export class IdempotencyConflictError extends MessagingError {
  constructor(idempotencyKey: string) {
    super(
      'The idempotency key has already been used for a different message payload.',
      'IDEMPOTENCY_CONFLICT',
      { idempotencyKey },
    );
  }
}
