import type { MessageStatus } from '../core/enums/message-status.enum.js';

export type ProviderWebhookHeaders = Record<
  string,
  string | string[] | undefined
>;

/** A normalized delivery update emitted by a provider webhook. */
export interface ProviderWebhookEvent {
  providerMessageId: string;
  status: MessageStatus;
  occurredAt?: Date;
  error?: string;
}

/**
 * Provider-specific signature verification and payload parsing contract.
 * Implementations belong beside the provider adapter, never in controllers.
 */
export interface ProviderWebhookHandler {
  /** Stable provider key used in the inbound webhook URL. */
  readonly provider: string;
  verifySignature(
    rawBody: Buffer,
    headers: ProviderWebhookHeaders,
  ): Promise<boolean> | boolean;
  parse(
    payload: unknown,
    headers: ProviderWebhookHeaders,
  ): Promise<ProviderWebhookEvent[]> | ProviderWebhookEvent[];
}
