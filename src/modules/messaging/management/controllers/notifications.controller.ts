import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../../infrastructure/database/generated/prisma/client.js';
import { NotificationQueryDto } from '../dto/notification-query.dto.js';
import { DeleteNotificationService } from '../services/delete-notification.service.js';
import { GetNotificationByIdService } from '../services/get-notification-by-id.service.js';
import { GetNotificationSummaryService } from '../services/get-notification-summary.service.js';
import { GetNotificationsService } from '../services/get-notifications.service.js';
import { MarkAllNotificationsReadService } from '../services/mark-all-notifications-read.service.js';
import { MarkNotificationReadService } from '../services/mark-notification-read.service.js';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
@Controller('messaging/notifications')
export class NotificationsController {
  constructor(
    private readonly getNotifications: GetNotificationsService,
    private readonly getNotification: GetNotificationByIdService,
    private readonly getNotificationSummary: GetNotificationSummaryService,
    private readonly markRead: MarkNotificationReadService,
    private readonly markAllRead: MarkAllNotificationsReadService,
    private readonly deleteNotification: DeleteNotificationService,
  ) {}

  @Get()
  @Permissions(Permission.NOTIFICATION_READ)
  @ApiOperation({ summary: 'Get the current staff member notification inbox' })
  findAll(
    @Query() query: NotificationQueryDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.getNotifications.execute(userId, query);
  }

  @Get('summary')
  @Permissions(Permission.NOTIFICATION_READ)
  getSummary(@CurrentUser('id') userId: string) {
    return this.getNotificationSummary.execute(userId);
  }

  @Get(':id')
  @Permissions(Permission.NOTIFICATION_READ)
  findOne(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.getNotification.execute(id, userId);
  }

  @Patch('read-all')
  @Permissions(Permission.NOTIFICATION_UPDATE)
  markAllAsRead(@CurrentUser('id') userId: string) {
    return this.markAllRead.execute(userId);
  }

  @Patch(':id/read')
  @Permissions(Permission.NOTIFICATION_UPDATE)
  markAsRead(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.markRead.execute(id, userId);
  }

  @Delete(':id')
  @Permissions(Permission.NOTIFICATION_DELETE)
  remove(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.deleteNotification.execute(id, userId);
  }
}
