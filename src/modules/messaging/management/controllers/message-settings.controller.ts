import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../../infrastructure/database/generated/prisma/client.js';
import { UpdateMessageSettingsDto } from '../dto/update-message-settings.dto.js';
import { UpdateMessageSettingsService } from '../services/update-message-settings.service.js';

@ApiTags('Messaging Settings')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
@Controller('messaging/settings')
export class MessageSettingsController {
  constructor(private readonly settings: UpdateMessageSettingsService) {}

  @Get()
  @Permissions(Permission.SETTING_READ)
  @ApiOperation({ summary: 'Get messaging channel enablement settings' })
  getSettings() {
    return this.settings.get();
  }

  @Patch()
  @Permissions(Permission.SETTING_UPDATE)
  @ApiOperation({ summary: 'Update messaging channel enablement settings' })
  updateSettings(@Body() body: UpdateMessageSettingsDto) {
    return this.settings.update(body);
  }
}
