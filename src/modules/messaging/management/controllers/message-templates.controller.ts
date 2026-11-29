import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../../infrastructure/database/generated/prisma/client.js';
import { UpdateMessageTemplateDto } from '../dto/update-message-template.dto.js';
import { GetMessageTemplatesService } from '../services/get-message-templates.service.js';
import { UpdateMessageTemplateService } from '../services/update-message-template.service.js';

@ApiTags('Messaging Templates')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
@Controller('messaging/templates')
export class MessageTemplatesController {
  constructor(
    private readonly getTemplates: GetMessageTemplatesService,
    private readonly updateTemplate: UpdateMessageTemplateService,
  ) {}

  @Get()
  @Permissions(Permission.SETTING_READ)
  @ApiOperation({ summary: 'List registered messaging templates' })
  findAll() {
    return this.getTemplates.execute();
  }

  @Patch(':key')
  @Permissions(Permission.SETTING_UPDATE)
  @ApiOperation({
    summary: 'Enable or disable a registered messaging template',
  })
  update(@Param('key') key: string, @Body() body: UpdateMessageTemplateDto) {
    return this.updateTemplate.execute(key, body);
  }
}
