import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CheckoutExpiryService } from '../services/checkout-expiry.service.js';

@Injectable()
export class CheckoutExpiryProcessor {
  private readonly logger = new Logger(CheckoutExpiryProcessor.name);
  private running = false;

  constructor(private readonly expiryService: CheckoutExpiryService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleExpiredCheckouts(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const result = await this.expiryService.processExpired();
      if (result.expiredCount) {
        this.logger.log(`Expired ${result.expiredCount} checkout(s)`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to process expired checkouts',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.running = false;
    }
  }
}
