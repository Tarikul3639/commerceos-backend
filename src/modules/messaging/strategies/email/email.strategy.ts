import { Injectable } from '@nestjs/common';
import { SmtpProvider } from '../../../../infrastructure/messaging/providers/email/smtp/smtp.provider.js';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import type { MessagePayload } from '../../core/interfaces/message-payload.interface.js';
import type { MessageResult } from '../../core/interfaces/message-result.interface.js';
import type { MessagingStrategy } from '../../core/interfaces/messaging-strategy.interface.js';
import { ResolveTemplateService } from '../../services/resolve-template.service.js';

/** Email orchestration; SMTP transport remains in infrastructure. */
@Injectable()
export class EmailStrategy implements MessagingStrategy {
  readonly channel = MessageChannel.EMAIL;

  constructor(
    private readonly smtpProvider: SmtpProvider,
    private readonly resolveTemplate: ResolveTemplateService,
  ) {}

  async send(payload: MessagePayload): Promise<MessageResult> {
    return this.smtpProvider.send(await this.resolveTemplate.execute(payload));
  }
}
