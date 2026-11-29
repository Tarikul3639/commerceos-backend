import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MESSAGING_QUEUE } from '../../../modules/messaging/core/constants/messaging.constants.js';
import { MessagingQueue } from './messaging.queue.js';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          host: configService.get<string>('REDIS_HOST', '127.0.0.1'),
          port: configService.get<number>('REDIS_PORT', 6379),
          password: configService.get<string>('REDIS_PASSWORD') || undefined,
          db: configService.get<number>('REDIS_DB', 0),
          maxRetriesPerRequest: null,
        },
      }),
    }),
    BullModule.registerQueue({ name: MESSAGING_QUEUE.name }),
  ],
  providers: [MessagingQueue],
  exports: [BullModule, MessagingQueue],
})
export class MessagingQueueModule {}
