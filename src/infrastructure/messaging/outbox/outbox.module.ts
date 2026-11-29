import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../database/database.module.js';
import { MessagingQueueModule } from '../queue/messaging-queue.module.js';
import { OutboxService } from './outbox.service.js';
import { OutboxWorker } from './outbox.worker.js';

@Module({
  imports: [DatabaseModule, MessagingQueueModule],
  providers: [OutboxService, OutboxWorker],
  exports: [OutboxService],
})
export class OutboxModule {}
