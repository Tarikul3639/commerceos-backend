import { Injectable } from '@nestjs/common';
import {
  PaymentStatus,
  PaymentType,
  Prisma,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { CancelOrderService } from '../../orders/services/cancel-order.service.js';

@Injectable()
export class UpdateRefundStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLog: CreateActivityLogService,
    private readonly cancelOrderService: CancelOrderService,
  ) {}

  /** Reconcile Stripe refund status and complete requested cancellation atomically. */
  async execute(input: {
    eventId: string;
    refundId: string;
    status: string;
  }): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        const inserted = await tx.webhookEvent.createMany({
          data: [
            {
              provider: 'STRIPE',
              eventId: input.eventId,
              type: 'refund.updated',
              processedAt: new Date(),
            },
          ],
          skipDuplicates: true,
        });
        if (!inserted.count) return;

        const refund = await tx.payment.findFirst({
          where: {
            transactionId: input.refundId,
            type: PaymentType.REFUND,
            provider: 'STRIPE',
          },
        });
        if (!refund || refund.status !== PaymentStatus.PENDING) return;

        const nextStatus =
          input.status === 'succeeded'
            ? PaymentStatus.PAID
            : input.status === 'failed' || input.status === 'canceled'
              ? PaymentStatus.FAILED
              : PaymentStatus.PENDING;

        if (nextStatus === PaymentStatus.PENDING) return;

        const changed = await tx.payment.updateMany({
          where: { id: refund.id, status: PaymentStatus.PENDING },
          data: { status: nextStatus },
        });
        if (!changed.count) return;

        await this.createActivityLog.execute(
          {
            type: ActivityType.STATUS_CHANGE,
            module: ActivityModule.PAYMENT,
            action: 'SETTLE_REFUND',
            description: `Refund ${refund.id} settled as ${nextStatus}`,
            entityType: 'Payment',
            entityId: refund.id,
            userId: null,
            newValue: { status: nextStatus, providerRefundId: input.refundId },
          },
          tx,
        );

        if (nextStatus !== PaymentStatus.PAID || !refund.originalPaymentId) {
          return;
        }

        const original = await tx.payment.findUnique({
          where: { id: refund.originalPaymentId },
          select: { id: true, amount: true, orderId: true },
        });
        if (!original) return;

        const paidPayments = await tx.payment.findMany({
          where: {
            orderId: original.orderId,
            type: PaymentType.PAYMENT,
            status: PaymentStatus.PAID,
          },
          select: { id: true, amount: true },
        });

        let allPaymentsRefunded = paidPayments.length > 0;
        for (const payment of paidPayments) {
          const settled = await tx.payment.aggregate({
            where: {
              originalPaymentId: payment.id,
              type: PaymentType.REFUND,
              status: PaymentStatus.PAID,
            },
            _sum: { amount: true },
          });
          if (
            (settled._sum.amount ?? new Prisma.Decimal(0)).lessThan(
              payment.amount,
            )
          ) {
            allPaymentsRefunded = false;
            break;
          }
        }

        if (!allPaymentsRefunded) return;

        await tx.order.update({
          where: { id: original.orderId },
          data: { paymentStatus: PaymentStatus.REFUNDED },
        });
        await this.cancelOrderService.cancelAfterRefundInTransaction(
          tx,
          original.orderId,
          refund.userId,
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
