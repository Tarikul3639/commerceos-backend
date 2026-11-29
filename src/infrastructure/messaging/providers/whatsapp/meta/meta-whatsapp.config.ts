import { ConfigService } from '@nestjs/config';

export interface MetaWhatsAppTemplateConfiguration {
  /** The exact template name approved in the Meta WhatsApp Manager. */
  name: string;
  /** The exact language/locale code approved by Meta, e.g. en_US. */
  language: string;
  /** Ordered names from MessagePayload.templateVariables for the body component. */
  bodyParameters: string[];
}

export interface MetaWhatsAppConfiguration {
  accessToken?: string;
  phoneNumberId?: string;
  graphApiVersion?: string;
  appSecret?: string;
  verifyToken?: string;
  templates: Record<string, MetaWhatsAppTemplateConfiguration>;
}

const parseTemplateMap = (
  raw: string | undefined,
): Record<string, MetaWhatsAppTemplateConfiguration> => {
  if (!raw?.trim()) return {};

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('META_WHATSAPP_TEMPLATE_MAP must contain valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('META_WHATSAPP_TEMPLATE_MAP must be a JSON object.');
  }

  const entries = Object.entries(parsed);
  const templates: Record<string, MetaWhatsAppTemplateConfiguration> = {};

  for (const [key, value] of entries) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error(`Invalid Meta WhatsApp template mapping for "${key}".`);
    }

    const candidate = value as Record<string, unknown>;
    if (
      typeof candidate.name !== 'string' ||
      !candidate.name.trim() ||
      typeof candidate.language !== 'string' ||
      !candidate.language.trim() ||
      !Array.isArray(candidate.bodyParameters) ||
      !candidate.bodyParameters.every(
        (parameter) =>
          typeof parameter === 'string' && parameter.trim().length > 0,
      )
    ) {
      throw new Error(
        `Meta WhatsApp template "${key}" requires name, language and bodyParameters.`,
      );
    }

    templates[key] = {
      name: candidate.name.trim(),
      language: candidate.language.trim(),
      bodyParameters: candidate.bodyParameters as string[],
    };
  }

  return templates;
};

/** Read optional Meta credentials without making Meta mandatory for local development. */
export const getMetaWhatsAppConfiguration = (
  config: ConfigService,
): MetaWhatsAppConfiguration => ({
  accessToken: config.get<string>('META_WHATSAPP_ACCESS_TOKEN')?.trim(),
  phoneNumberId: config.get<string>('META_WHATSAPP_PHONE_NUMBER_ID')?.trim(),
  graphApiVersion: config
    .get<string>('META_WHATSAPP_GRAPH_API_VERSION')
    ?.trim(),
  appSecret: config.get<string>('META_WHATSAPP_APP_SECRET')?.trim(),
  verifyToken: config.get<string>('META_WHATSAPP_VERIFY_TOKEN')?.trim(),
  templates: parseTemplateMap(config.get<string>('META_WHATSAPP_TEMPLATE_MAP')),
});
