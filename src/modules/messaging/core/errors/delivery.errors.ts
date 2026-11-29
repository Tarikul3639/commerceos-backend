/** Base error for external delivery provider failures. */
export class DeliveryError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly retryable: boolean,
    public readonly provider?: string,
    public readonly retryAfterMs?: number,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = new.target.name;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Error raised when a delivery provider is not configured. */
export class ProviderConfigurationError extends DeliveryError {
  constructor(
    provider: string,
    message = 'The delivery provider is not configured.',
  ) {
    super(message, 'PROVIDER_NOT_CONFIGURED', false, provider);
  }
}

/** Error raised when a provider rate limit is exceeded. */
export class ProviderRateLimitError extends DeliveryError {
  constructor(
    provider: string,
    retryAfterMs?: number,
    message = 'The provider rate limit was reached.',
  ) {
    super(message, 'PROVIDER_RATE_LIMITED', true, provider, retryAfterMs);
  }
}

/** Error raised when a provider rejects a delivery request. */
export class ProviderRejectedError extends DeliveryError {
  constructor(provider: string, message: string, code = 'PROVIDER_REJECTED') {
    super(message, code, false, provider);
  }
}

/** Error raised when a delivery provider is temporarily unavailable. */
export class ProviderUnavailableError extends DeliveryError {
  constructor(
    provider: string,
    message = 'The delivery provider is temporarily unavailable.',
  ) {
    super(message, 'PROVIDER_UNAVAILABLE', true, provider);
  }
}
