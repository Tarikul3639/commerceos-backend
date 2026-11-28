import { Injectable, Logger } from '@nestjs/common';
import { CheckoutStatus } from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { StripeStrategy } from '../../../infrastructure/payment-gateways/stripe/stripe.strategy.js';
import { HandleStripeCheckoutWebhookService } from './handle-stripe-checkout-webhook.service.js';

const RECONCILIATION_BATCH_SIZE = 100;

@Injectable()
export class CheckoutReconciliationService {
  private readonly logger = new Logger(CheckoutReconciliationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeStrategy: StripeStrategy,
    private readonly webhookService: HandleStripeCheckoutWebhookService,
  ) {}

  /**
   * Reconciles all pending sessions in bounded batches through the same idempotent settlement
   * service used by Stripe webhooks; it never creates a second order path.
   */
  async reconcilePendingCheckouts() {
    let cursor: string | undefined;
    let scannedCount = 0;
    let reconciledCount = 0;

    while (true) {
      const checkouts = await this.prisma.checkout.findMany({
        where: {
          status: CheckoutStatus.PAYMENT_PENDING,
          sessionId: { not: null },
          expiresAt: { lte: new Date() },
        },
        select: { id: true, sessionId: true },
        orderBy: { id: 'asc' },
        take: RECONCILIATION_BATCH_SIZE,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      if (!checkouts.length) break;
      scannedCount += checkouts.length;

      for (const checkout of checkouts) {
        if (!checkout.sessionId) continue;
        try {
          const session =
            await this.stripeStrategy.retrieveCheckoutSessionDetails(
              checkout.sessionId,
            );
          if (
            session.payment_status === 'paid' ||
            session.status === 'expired'
          ) {
            await this.webhookService.reconcileSession(session);
            reconciledCount += 1;
          }
        } catch (error) {
          this.logger.warn(
            `Could not reconcile Checkout ${checkout.id}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      }

      if (checkouts.length < RECONCILIATION_BATCH_SIZE) break;
      cursor = checkouts[checkouts.length - 1].id;
    }

    return { scannedCount, reconciledCount };
  }
}
