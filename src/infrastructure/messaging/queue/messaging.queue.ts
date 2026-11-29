import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';
import type { Job, Queue } from 'bullmq';
import { MESSAGING_QUEUE } from '../../../modules/messaging/core/constants/messaging.constants.js';

export interface DispatchMessageJob {
  messageId: string;
}

@Injectable()
export class MessagingQueue {
  constructor(
    @InjectQueue(MESSAGING_QUEUE.name)
    private readonly queue: Queue<DispatchMessageJob>,
  ) {}

  async enqueueMessage(messageId: string): Promise<Job<DispatchMessageJob>> {
    return this.queue.add(
      MESSAGING_QUEUE.dispatchJob,
      { messageId },
      {
        jobId: `message-${messageId}`,
        attempts: 5,
        backoff: { type: 'exponential', delay: 5_000 },
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
  }
}
