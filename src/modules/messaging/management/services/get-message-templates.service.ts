import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import {
  getRegisteredTemplate,
  getRegisteredTemplateKeys,
} from '../../templates/registry/template.registry.js';

@Injectable()
export class GetMessageTemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  async execute() {
    const keys = getRegisteredTemplateKeys();
    const overrides = await this.prisma.messagingTemplateSetting.findMany({
      where: { key: { in: keys } },
    });
    const enabledByKey = new Map(
      overrides.map((item) => [item.key, item.enabled]),
    );

    return keys.flatMap((key) => {
      const template = getRegisteredTemplate(key);
      if (!template) return [];

      return [
        {
          key: template.key,
          channel: template.channel,
          type: template.type,
          status: template.status,
          enabled:
            template.status === TemplateStatus.ACTIVE &&
            (enabledByKey.get(key) ?? true),
          locale: 'locale' in template ? template.locale : undefined,
          subject: 'subject' in template ? template.subject : undefined,
          requiredVariables: template.requiredVariables ?? [],
          description: template.description,
          version: template.version,
        },
      ];
    });
  }
}
