import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { CheckoutReconciliationService } from '../services/checkout-reconciliation.service.js';

@Injectable()
export class CheckoutReconciliationProcessor {
  private readonly logger = new Logger(CheckoutReconciliationProcessor.name);
  private running = false;

  constructor(
    private readonly reconciliationService: CheckoutReconciliationService,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async reconcilePendingSessions(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const result =
        await this.reconciliationService.reconcilePendingCheckouts();
      if (result.reconciledCount) {
        this.logger.log(
          `Reconciled ${result.reconciledCount} checkout session(s)`,
        );
      }
    } catch (error) {
      this.logger.error(
        'Failed to reconcile pending checkout sessions',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.running = false;
    }
  }
}
