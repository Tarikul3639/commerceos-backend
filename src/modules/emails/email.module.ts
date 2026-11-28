import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { EmailController } from './controllers/email.controller.js';
import { EmailLogService } from './services/email-log.service.js';
import { GetEmailsSummaryService } from './services/get-emails-summary.service.js';

@Module({
  imports: [DatabaseModule],
  controllers: [EmailController],
  providers: [EmailLogService, GetEmailsSummaryService],
})
export class EmailModule {}
