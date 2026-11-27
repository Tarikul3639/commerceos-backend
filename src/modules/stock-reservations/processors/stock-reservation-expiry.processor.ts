import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { StockReservationExpiryService } from '../services/stock-reservation-expiry.service.js';

@Injectable()
export class StockReservationExpiryProcessor {
  private readonly logger = new Logger(StockReservationExpiryProcessor.name);
  private isRunning = false;

  constructor(
    private readonly stockReservationExpiryService: StockReservationExpiryService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async handleExpiredReservations(): Promise<void> {
    // Avoid overlapping executions inside the same application instance.
    // Database-level conditional transitions protect across instances.
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;

    try {
      const result =
        await this.stockReservationExpiryService.processExpiredReservations();

      if (result.releasedCount > 0) {
        this.logger.log(`Expired ${result.releasedCount} stock reservation(s)`);
      }
    } catch (error) {
      this.logger.error(
        'Failed to process expired stock reservations',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.isRunning = false;
    }
  }
}
