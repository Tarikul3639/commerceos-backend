import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/**
 * Registry for reusable SMS message templates.
 *
 * TODO: Register typed SMS templates here after an SMS provider and strategy
 * are selected and implemented. Keep provider-specific constraints in the
 * infrastructure adapter rather than in these provider-neutral definitions.
 *
 * SMS delivery is deferred; this registry intentionally starts empty.
 */
export const SMS_TEMPLATE_REGISTRY = {} satisfies Record<
  string,
  MessageTemplate
>;
