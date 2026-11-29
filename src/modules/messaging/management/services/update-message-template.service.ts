import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { TemplateStatus } from '../../core/enums/template-status.enum.js';
import { getRegisteredTemplate } from '../../templates/registry/template.registry.js';
import type { UpdateMessageTemplateDto } from '../dto/update-message-template.dto.js';

@Injectable()
export class UpdateMessageTemplateService {
    constructor(private readonly prisma: PrismaService) { }

    async execute(key: string, input: UpdateMessageTemplateDto) {
        if (!key.trim()) throw new BadRequestException('Template key is required.');
        const template = getRegisteredTemplate(key);
        if (!template) throw new NotFoundException('Messaging template not found.');
        if (input.enabled && template.status !== TemplateStatus.ACTIVE) {
            throw new BadRequestException('Only active templates can be enabled.');
        }

        return this.prisma.messagingTemplateSetting.upsert({
            where: { key },
            create: { key, enabled: input.enabled },
            update: { enabled: input.enabled },
        });
    }
}
