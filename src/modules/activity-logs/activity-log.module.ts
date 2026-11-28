import { Global, Module } from '@nestjs/common';

import { ActivityLogController } from './controllers/activity-log.controller.js';

import { CreateActivityLogService } from './services/create-activity-log.service.js';
import { GetActivityLogService } from './services/get-activity-log.service.js';
import { GetActivityLogsService } from './services/get-activity-logs.service.js';
import { GetActivityLogsSummaryService } from './services/get-activity-logs-summary.service.js';
import { NotificationModule } from '../notifications/notification.module.js';

@Global()
@Module({
  imports: [NotificationModule],
  controllers: [ActivityLogController],

  providers: [
    CreateActivityLogService,
    GetActivityLogService,
    GetActivityLogsService,
    GetActivityLogsSummaryService,
  ],

  exports: [
    CreateActivityLogService,
    GetActivityLogService,
    GetActivityLogsService,
  ],
})
export class ActivityLogModule {}
