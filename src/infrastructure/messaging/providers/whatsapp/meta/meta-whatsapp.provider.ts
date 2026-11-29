import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MessageChannel } from '../../../../../modules/messaging/core/enums/message-channel.enum.js';
import { MessageStatus } from '../../../../../modules/messaging/core/enums/message-status.enum.js';
import {
  DeliveryError,
  ProviderConfigurationError,
  ProviderRateLimitError,
  ProviderRejectedError,
  ProviderUnavailableError,
} from '../../../../../modules/messaging/core/errors/delivery.errors.js';
import type { MessagePayload } from '../../../../../modules/messaging/core/interfaces/message-payload.interface.js';
import type { MessageResult } from '../../../../../modules/messaging/core/interfaces/message-result.interface.js';
import { getMetaWhatsAppConfiguration } from './meta-whatsapp.config.js';

interface MetaSendResponse {
  messages?: Array<{ id?: string; message_status?: string }>;
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    is_transient?: boolean;
  };
}

interface MetaTemplatePayload {
  messaging_product: 'whatsapp';
  recipient_type: 'individual';
  to: string;
  type: 'template';
  template: {
    name: string;
    language: { code: string };
    components?: Array<{
      type: 'body';
      parameters: Array<{ type: 'text'; text: string }>;
    }>;
  };
}

const toWhatsAppNumber = (phone: string): string => {
  const normalized = phone.replace(/[\s()+.-]/g, '');
  if (!/^\d{7,15}$/.test(normalized)) {
    throw new ProviderRejectedError(
      'META_WHATSAPP',
      'The recipient phone number must be in international E.164 format.',
      'INVALID_WHATSAPP_RECIPIENT',
    );
  }
  return normalized;
};

const toParameterText = (value: unknown, key: string): string => {
  if (value === undefined || value === null) {
    throw new ProviderRejectedError(
      'META_WHATSAPP',
      `Required WhatsApp template parameter "${key}" is missing.`,
      'MISSING_WHATSAPP_TEMPLATE_PARAMETER',
    );
  }
  if (value instanceof Date) return value.toISOString();
  if (
    typeof value !== 'string' &&
    typeof value !== 'number' &&
    typeof value !== 'boolean'
  ) {
    throw new ProviderRejectedError(
      'META_WHATSAPP',
      `WhatsApp template parameter "${key}" must be a scalar value.`,
      'INVALID_WHATSAPP_TEMPLATE_PARAMETER',
    );
  }
  return String(value);
};

@Injectable()
export class MetaWhatsAppProvider {
  readonly provider = 'META_WHATSAPP' as const;

  constructor(private readonly configService: ConfigService) {}

  /** Sends one approved Meta template; free-form messages are intentionally unsupported. */
  async send(payload: MessagePayload): Promise<MessageResult> {
    if (payload.channel !== MessageChannel.WHATSAPP || !payload.templateKey) {
      throw new ProviderRejectedError(
        this.provider,
        'Meta WhatsApp delivery requires a registered WhatsApp template.',
        'WHATSAPP_TEMPLATE_REQUIRED',
      );
    }

    const configuration = getMetaWhatsAppConfiguration(this.configService);
    if (
      !configuration.accessToken ||
      !configuration.phoneNumberId ||
      !configuration.graphApiVersion
    ) {
      throw new ProviderConfigurationError(
        this.provider,
        'Configure META_WHATSAPP_ACCESS_TOKEN, META_WHATSAPP_PHONE_NUMBER_ID and META_WHATSAPP_GRAPH_API_VERSION.',
      );
    }

    const template = configuration.templates[payload.templateKey];
    if (!template) {
      throw new ProviderConfigurationError(
        this.provider,
        `No approved Meta template mapping is configured for "${payload.templateKey}". Set META_WHATSAPP_TEMPLATE_MAP using the exact approved Meta template name, language and parameter order.`,
      );
    }

    const phone = payload.recipient.phone?.trim();
    if (!phone) {
      throw new ProviderRejectedError(
        this.provider,
        'A recipient phone number is required for WhatsApp delivery.',
        'WHATSAPP_RECIPIENT_REQUIRED',
      );
    }

    const bodyParameters = template.bodyParameters.map((key) => ({
      type: 'text' as const,
      text: toParameterText(payload.templateVariables?.[key], key),
    }));

    const requestBody: MetaTemplatePayload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: toWhatsAppNumber(phone),
      type: 'template',
      template: {
        name: template.name,
        language: { code: template.language },
        ...(bodyParameters.length
          ? { components: [{ type: 'body', parameters: bodyParameters }] }
          : {}),
      },
    };

    const endpoint = `https://graph.facebook.com/${configuration.graphApiVersion}/${configuration.phoneNumberId}/messages`;

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${configuration.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error: unknown) {
      if (error instanceof DeliveryError) throw error;
      throw new ProviderUnavailableError(
        this.provider,
        error instanceof Error && error.name === 'TimeoutError'
          ? 'Meta WhatsApp request timed out.'
          : 'Meta WhatsApp API is temporarily unavailable.',
      );
    }

    const result = (await response
      .json()
      .catch(() => ({}))) as MetaSendResponse;
    if (!response.ok || result.error) {
      this.throwProviderError(response, result);
    }

    const providerMessageId = result.messages?.[0]?.id;
    if (!providerMessageId) {
      throw new ProviderUnavailableError(
        this.provider,
        'Meta WhatsApp API returned an invalid acceptance response.',
      );
    }

    return {
      status: MessageStatus.ACCEPTED,
      provider: this.provider,
      providerMessageId,
      acceptedAt: new Date(),
      metadata: {
        templateName: template.name,
        language: template.language,
      },
    };
  }

  private throwProviderError(
    response: Response,
    result: MetaSendResponse,
  ): never {
    const providerError = result.error;
    const message = providerError?.message
      ? `Meta WhatsApp rejected the request: ${providerError.message}`
      : 'Meta WhatsApp rejected the delivery request.';
    const code = providerError?.code
      ? `META_WHATSAPP_${providerError.code}`
      : `META_WHATSAPP_HTTP_${response.status}`;

    const retryAfterHeader = response.headers.get('retry-after');
    const retryAfterSeconds = retryAfterHeader
      ? Number(retryAfterHeader)
      : undefined;
    const retryAfterMs =
      retryAfterSeconds !== undefined && Number.isFinite(retryAfterSeconds)
        ? Math.max(0, retryAfterSeconds * 1000)
        : undefined;

    if (response.status === 429) {
      throw new ProviderRateLimitError(this.provider, retryAfterMs, message);
    }

    if (providerError?.is_transient || response.status >= 500) {
      throw new ProviderUnavailableError(this.provider, message);
    }

    throw new ProviderRejectedError(this.provider, message, code);
  }
}
