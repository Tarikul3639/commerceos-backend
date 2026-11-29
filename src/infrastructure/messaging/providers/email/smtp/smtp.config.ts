import type { ConfigService } from '@nestjs/config';
import type { MailerOptions } from '@nestjs-modules/mailer';
import { ProviderConfigurationError } from '../../../../../modules/messaging/core/errors/delivery.errors.js';

export interface SmtpConfiguration {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

/** Resolve and validate the existing CommerceOS SMTP environment configuration. */
export function getSmtpConfiguration(
  configService: ConfigService,
): SmtpConfiguration {
  const provider = 'SMTP';
  const host = configService.get<string>('mail.host');
  const port = Number(configService.get<number | string>('mail.port'));
  const secure = configService.get<boolean>('mail.secure') ?? false;
  const user = configService.get<string>('mail.user');
  const pass = configService.get<string>('mail.pass');
  const from = configService.get<string>('mail.from');

  if (
    !host ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65_535 ||
    !user ||
    !pass ||
    !from
  ) {
    throw new ProviderConfigurationError(
      provider,
      'SMTP configuration is incomplete. Check SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM.',
    );
  }

  return { host, port, secure, user, pass, from };
}

/** Build the options consumed by NestJS MailerModule.forRootAsync(). */
export function getSmtpMailerOptions(
  configService: ConfigService,
): MailerOptions {
  const config = getSmtpConfiguration(configService);

  return {
    transport: {
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    },
    defaults: {
      from: config.from,
    },
  };
}
