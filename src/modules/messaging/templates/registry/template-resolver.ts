import { Injectable } from '@nestjs/common';
import Handlebars from 'handlebars';
import { readFile } from 'node:fs/promises';
import { TemplateResolutionError } from '../../core/errors/messaging.errors.js';
import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';
import {
  getRegisteredTemplate,
  getRegisteredTemplateKeys,
} from './template.registry.js';

const EMAIL_TEMPLATE_ROOT = new URL('../email/', import.meta.url);

/** Resolves registered templates for all supported messaging channels. */
@Injectable()
export class TemplateResolver {
  private layoutsPromise: Promise<void> | null = null;

  async resolve(templateKey: string): Promise<MessageTemplate> {
    const registeredTemplate = getRegisteredTemplate(templateKey);

    if (!registeredTemplate) {
      throw new TemplateResolutionError(templateKey, {
        reason: 'Template key is not registered.',
      });
    }

    if (!('file' in registeredTemplate)) {
      return registeredTemplate;
    }

    try {
      await this.registerLayouts();
      const body = await readFile(
        new URL(registeredTemplate.file, EMAIL_TEMPLATE_ROOT),
        'utf8',
      );

      return {
        key: registeredTemplate.key,
        channel: registeredTemplate.channel,
        type: registeredTemplate.type,
        status: registeredTemplate.status,
        locale: registeredTemplate.locale,
        subject: registeredTemplate.subject,
        body,
        requiredVariables: registeredTemplate.requiredVariables,
        description: registeredTemplate.description,
        version: registeredTemplate.version,
      };
    } catch (error: unknown) {
      throw new TemplateResolutionError(templateKey, {
        reason: 'Template file could not be loaded.',
        cause: error instanceof Error ? error.message : String(error),
      });
    }
  }

  getRegisteredKeys(): string[] {
    return getRegisteredTemplateKeys();
  }

  private registerLayouts(): Promise<void> {
    this.layoutsPromise ??= Promise.all([
      readFile(new URL('layouts/base.hbs', EMAIL_TEMPLATE_ROOT), 'utf8'),
      readFile(new URL('layouts/auth.hbs', EMAIL_TEMPLATE_ROOT), 'utf8'),
    ]).then(([baseLayout, authLayout]) => {
      Handlebars.registerPartial('base', baseLayout);
      Handlebars.registerPartial('auth', authLayout);
    });

    return this.layoutsPromise;
  }
}
