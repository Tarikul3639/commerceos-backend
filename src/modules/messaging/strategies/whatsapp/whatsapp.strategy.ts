import { Injectable } from '@nestjs/common';
import { MetaWhatsAppProvider } from '../../../../infrastructure/messaging/providers/whatsapp/meta/meta-whatsapp.provider.js';
import { MessageChannel } from '../../core/enums/message-channel.enum.js';
import { InvalidMessageError } from '../../core/errors/messaging.errors.js';
import type { MessagePayload } from '../../core/interfaces/message-payload.interface.js';
import type { MessageResult } from '../../core/interfaces/message-result.interface.js';
import type { MessagingStrategy } from '../../core/interfaces/messaging-strategy.interface.js';
import { ResolveTemplateService } from '../../services/resolve-template.service.js';

/** WhatsApp application orchestration; Meta Graph API details remain in infrastructure. */
@Injectable()
export class WhatsAppStrategy implements MessagingStrategy {
  readonly channel = MessageChannel.WHATSAPP;

  constructor(
    private readonly metaWhatsAppProvider: MetaWhatsAppProvider,
    private readonly resolveTemplate: ResolveTemplateService,
  ) {}

  async send(payload: MessagePayload): Promise<MessageResult> {
    if (payload.channel !== this.channel || !payload.templateKey) {
      throw new InvalidMessageError(
        'WhatsApp messages must use a registered WhatsApp template.',
      );
    }

    const rendered = await this.resolveTemplate.execute(payload);
    return this.metaWhatsAppProvider.send(rendered);
  }
}
