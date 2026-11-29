import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { OutboxService } from './outbox.service.js';

@Injectable()
export class OutboxWorker {
  private readonly logger = new Logger(OutboxWorker.name);
  private running = false;

  constructor(private readonly outbox: OutboxService) {}

  @Cron(CronExpression.EVERY_5_SECONDS)
  async publishPendingMessages(): Promise<void> {
    // Prevent overlapping scans in this application instance.
    if (this.running) return;

    this.running = true;
    try {
      const count = await this.outbox.enqueuePendingMessages();
      if (count > 0) {
        this.logger.debug(
          `Published ${count} message(s) to the delivery queue.`,
        );
      }
    } catch (error: unknown) {
      this.logger.error(
        'Outbox scan failed; pending messages will be retried.',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.running = false;
    }
  }
}
