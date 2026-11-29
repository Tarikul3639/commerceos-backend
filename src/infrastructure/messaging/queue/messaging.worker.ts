import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { MESSAGING_QUEUE } from '../../../modules/messaging/core/constants/messaging.constants.js';
import { DispatchMessageService } from '../../../modules/messaging/services/dispatch-message.service.js';
import type { DispatchMessageJob } from './messaging.queue.js';

@Processor(MESSAGING_QUEUE.name, { concurrency: 10 })
@Injectable()
export class MessagingWorker extends WorkerHost {
  private readonly logger = new Logger(MessagingWorker.name);

  constructor(private readonly dispatchMessage: DispatchMessageService) {
    super();
  }

  async process(job: Job<DispatchMessageJob>): Promise<unknown> {
    if (job.name !== MESSAGING_QUEUE.dispatchJob || !job.data.messageId) {
      throw new Error(`Unsupported messaging job: ${job.name}`);
    }

    this.logger.debug(`Dispatching message ${job.data.messageId}`);
    return this.dispatchMessage.execute(job.data.messageId);
  }
}
