import { BullModule } from '@nestjs/bullmq';
import type { ConnectionOptions } from 'bullmq';
import { Module } from '@nestjs/common';
import { RedisModule } from '../../redis/redis.module.js';
import { RedisProvider } from '../../redis/providers/redis.provider.js';
import { MESSAGING_QUEUE } from '../../../modules/messaging/core/constants/messaging.constants.js';
import { MessagingQueue } from './messaging.queue.js';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [RedisModule],
      inject: [RedisProvider],
      useFactory: (redis: RedisProvider) => ({
        connection: redis.getConnectionOptions({
          maxRetriesPerRequest: null,
        }) as ConnectionOptions,
      }),
    }),
    BullModule.registerQueue({ name: MESSAGING_QUEUE.name }),
  ],
  providers: [MessagingQueue],
  exports: [BullModule, MessagingQueue],
})
export class MessagingQueueModule {}
