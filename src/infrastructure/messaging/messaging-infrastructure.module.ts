import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MailerModule } from '@nestjs-modules/mailer';
import { OutboxModule } from './outbox/outbox.module.js';
import { MessagingQueueModule } from './queue/messaging-queue.module.js';
import { SmtpProvider } from './providers/email/smtp/smtp.provider.js';
import { getSmtpMailerOptions } from './providers/email/smtp/smtp.config.js';
import { MetaWhatsAppProvider } from './providers/whatsapp/meta/meta-whatsapp.provider.js';

@Module({
  imports: [
    ConfigModule,
    MailerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) =>
        getSmtpMailerOptions(configService),
    }),
    MessagingQueueModule,
    OutboxModule,
  ],
  providers: [SmtpProvider, MetaWhatsAppProvider],
  exports: [
    SmtpProvider,
    MetaWhatsAppProvider,
    MessagingQueueModule,
    OutboxModule,
  ],
})
export class MessagingInfrastructureModule {}
