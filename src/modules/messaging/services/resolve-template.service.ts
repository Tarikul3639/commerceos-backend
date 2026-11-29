import { Injectable } from '@nestjs/common';
import Handlebars from 'handlebars';
import { MessageChannel } from '../core/enums/message-channel.enum.js';
import { InvalidMessageError } from '../core/errors/messaging.errors.js';
import { TemplateStatus } from '../core/enums/template-status.enum.js';
import type { MessagePayload } from '../core/interfaces/message-payload.interface.js';
import type { TemplateVariables } from '../core/types/template-variables.type.js';
import { TemplateResolver } from '../templates/registry/template-resolver.js';

@Injectable()
export class ResolveTemplateService {
  constructor(private readonly templateResolver: TemplateResolver) {}

  async execute(payload: MessagePayload): Promise<MessagePayload> {
    if (!payload.templateKey) {
      if (
        !payload.subject?.trim() ||
        (!payload.text?.trim() && !payload.html?.trim())
      ) {
        throw new InvalidMessageError(
          'A direct message requires a subject and text or HTML body.',
        );
      }
      return payload;
    }

    const template = await this.templateResolver.resolve(payload.templateKey);
    if (template.channel !== payload.channel) {
      throw new InvalidMessageError(
        'The requested template does not belong to the selected channel.',
        { templateKey: payload.templateKey, channel: payload.channel },
      );
    }
    if (template.status !== TemplateStatus.ACTIVE) {
      throw new InvalidMessageError(
        'The requested message template is not active.',
        { templateKey: payload.templateKey },
      );
    }

    const variables: TemplateVariables = {
      ...template.defaultVariables,
      ...payload.templateVariables,
    };
    const missing = (template.requiredVariables ?? []).filter((key) => {
      const value = variables[key];
      return value === undefined || value === null || value === '';
    });
    if (missing.length) {
      throw new InvalidMessageError(
        'Required template variables are missing.',
        { templateKey: payload.templateKey, missing },
      );
    }

    const render = (source: string) =>
      Handlebars.compile(source)({ ...variables, subject: template.subject });
    const subject = template.subject
      ? render(template.subject)
      : payload.subject;

    if (
      template.channel === MessageChannel.SYSTEM ||
      template.channel === MessageChannel.WHATSAPP
    ) {
      return {
        ...payload,
        subject,
        text: render(template.body),
        html: undefined,
        metadata: {
          ...payload.metadata,
          template: {
            key: template.key,
            locale: template.locale,
            version: template.version,
            ...template.metadata,
          },
        },
      };
    }

    return {
      ...payload,
      subject: render(template.subject ?? payload.subject ?? ''),
      html: render(template.body),
    };
  }
}
