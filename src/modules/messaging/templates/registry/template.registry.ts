import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';
import { EMAIL_TEMPLATE_REGISTRY } from '../email/email-template.registry.js';
import type { RegisteredEmailTemplate } from '../email/email-template.registry.js';
import { SMS_TEMPLATE_REGISTRY } from '../sms/sms-template.registry.js';
import { SYSTEM_TEMPLATE_REGISTRY } from '../system/system-template.registry.js';
import { TELEGRAM_TEMPLATE_REGISTRY } from '../telegram/telegram-template.registry.js';
import { WHATSAPP_TEMPLATE_REGISTRY } from '../whatsapp/whatsapp-template.registry.js';

/**
 * Central registry for every messaging channel.
 *
 * Email entries point to Handlebars files; other channel entries keep their
 * provider-neutral template definitions inline. Deferred channels are
 * registered as empty channel registries until their implementations exist.
 */
export type RegisteredTemplate = RegisteredEmailTemplate | MessageTemplate;

export const TEMPLATE_REGISTRY = {
  ...EMAIL_TEMPLATE_REGISTRY,
  ...SYSTEM_TEMPLATE_REGISTRY,
  ...WHATSAPP_TEMPLATE_REGISTRY,
  ...SMS_TEMPLATE_REGISTRY,
  ...TELEGRAM_TEMPLATE_REGISTRY,
} satisfies Readonly<Record<string, RegisteredTemplate>>;

/** Exact keys supported by the currently registered messaging templates. */
export type TemplateKey = keyof typeof TEMPLATE_REGISTRY;

/** Narrows untrusted/persisted strings to a registered template key. */
export function isTemplateKey(value: string): value is TemplateKey {
  return Object.hasOwn(TEMPLATE_REGISTRY, value);
}

export function getRegisteredTemplate(
  templateKey: string,
): RegisteredTemplate | undefined {
  return TEMPLATE_REGISTRY[templateKey as TemplateKey];
}

export function getRegisteredTemplateKeys(): string[] {
  return Object.keys(TEMPLATE_REGISTRY);
}
