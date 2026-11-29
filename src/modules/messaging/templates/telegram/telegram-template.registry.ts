import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';

/**
 * Registry for reusable Telegram message templates.
 *
 * TODO: Register typed Telegram templates here after the bot delivery strategy
 * and recipient/chat-ID resolution are implemented. Keep Telegram formatting
 * and API details in the infrastructure adapter.
 *
 * Telegram delivery is deferred; this registry intentionally starts empty.
 */
export const TELEGRAM_TEMPLATE_REGISTRY = {} satisfies Record<
  string,
  MessageTemplate
>;
