import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailerService } from '@nestjs-modules/mailer';
import { MessageStatus } from '../../../../../modules/messaging/core/enums/message-status.enum.js';
import type { MessagePayload } from '../../../../../modules/messaging/core/interfaces/message-payload.interface.js';
import type { MessageResult } from '../../../../../modules/messaging/core/interfaces/message-result.interface.js';
import {
  DeliveryError,
  ProviderRejectedError,
  ProviderUnavailableError,
} from '../../../../../modules/messaging/core/errors/delivery.errors.js';
import { getSmtpConfiguration } from './smtp.config.js';

interface SmtpMailOptions {
  from: string;
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

interface SmtpSendInfo {
  messageId?: string;
  accepted?: string[];
  rejected?: string[];
}

@Injectable()
export class SmtpProvider {
  readonly provider = 'SMTP' as const;

  constructor(
    private readonly configService: ConfigService,
    private readonly mailerService: MailerService,
  ) {}

  /** Send an already-rendered email through NestJS MailerService. */
  async send(payload: MessagePayload): Promise<MessageResult> {
    const email = this.getEmailContent(payload);

    try {
      const info = (await this.mailerService.sendMail(
        email,
      )) as unknown as SmtpSendInfo;
      if (info.rejected?.length && !info.accepted?.length) {
        throw new ProviderRejectedError(
          this.provider,
          'The SMTP server rejected the recipient.',
          'SMTP_RECIPIENT_REJECTED',
        );
      }

      return {
        status: MessageStatus.ACCEPTED,
        provider: this.provider,
        ...(info.messageId ? { providerMessageId: info.messageId } : {}),
        acceptedAt: new Date(),
        metadata: {
          acceptedRecipients: info.accepted?.length ?? 0,
          rejectedRecipients: info.rejected?.length ?? 0,
        },
      };
    } catch (error: unknown) {
      if (error instanceof DeliveryError) throw error;
      throw this.normalizeError(error);
    }
  }

  /** Fail fast when SMTP is selected but its credentials are missing. */
  assertConfigured(): void {
    getSmtpConfiguration(this.configService);
  }

  private getEmailContent(payload: MessagePayload): SmtpMailOptions {
    const to = payload.recipient.email?.trim();
    if (!to || !payload.subject?.trim() || (!payload.text && !payload.html)) {
      throw new ProviderRejectedError(
        this.provider,
        'Email recipient, subject and rendered text or HTML content are required.',
        'INVALID_EMAIL_PAYLOAD',
      );
    }

    return {
      from: getSmtpConfiguration(this.configService).from,
      to,
      subject: payload.subject,
      ...(payload.text ? { text: payload.text } : {}),
      ...(payload.html ? { html: payload.html } : {}),
    };
  }

  private normalizeError(error: unknown): DeliveryError {
    const details =
      typeof error === 'object' && error !== null
        ? (error as { code?: unknown; responseCode?: unknown })
        : {};
    const responseCode = Number(details.responseCode);
    const code = typeof details.code === 'string' ? details.code : undefined;

    if (responseCode >= 500 && responseCode <= 599) {
      return new ProviderRejectedError(
        this.provider,
        'The SMTP server permanently rejected the email.',
        code ?? `SMTP_${responseCode}`,
      );
    }

    if (responseCode >= 400 && responseCode <= 499) {
      return new ProviderUnavailableError(
        this.provider,
        'The SMTP server temporarily rejected the email.',
      );
    }

    return new ProviderUnavailableError(
      this.provider,
      code
        ? `SMTP transport failed (${code}).`
        : 'SMTP transport is unavailable.',
    );
  }
}
