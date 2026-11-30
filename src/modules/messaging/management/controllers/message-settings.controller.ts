import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../../infrastructure/database/generated/prisma/client.js';
import { UpdateMessageSettingsDto } from '../dto/update-message-settings.dto.js';
import { UpdateNotificationEventSettingsDto } from '../dto/update-notification-event-settings.dto.js';
import { isNotificationEventKey } from '../../events/notification-event.config.js';
import { NotificationEventSettingsService } from '../services/notification-event-settings.service.js';
import { UpdateMessageSettingsService } from '../services/update-message-settings.service.js';

@ApiTags('Messaging Settings')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
@Controller('messaging/settings')
export class MessageSettingsController {
  constructor(
    private readonly settings: UpdateMessageSettingsService,
    private readonly eventSettings: NotificationEventSettingsService,
  ) {}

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

  @Get('events')
  @Permissions(Permission.SETTING_READ)
  @ApiOperation({ summary: 'Get event-specific customer notification routes' })
  getEventSettings() {
    return this.eventSettings.get();
  }

  @Patch('events/:eventKey')
  @Permissions(Permission.SETTING_UPDATE)
  @ApiOperation({
    summary: 'Update selected channels for a notification event',
  })
  updateEventSettings(
    @Param('eventKey') eventKey: string,
    @Body() body: UpdateNotificationEventSettingsDto,
  ) {
    if (!isNotificationEventKey(eventKey)) {
      throw new BadRequestException('Invalid notification event key.');
    }

    return this.eventSettings.update(eventKey, body.channels);
  }
}
