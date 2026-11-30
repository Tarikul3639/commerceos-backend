import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  Prisma,
  PaymentProvider,
  PaymentStatus,
  PaymentType,
  OrderStatus,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { CancelOrderService } from '../../orders/services/cancel-order.service.js';
import { PaymentStrategyFactory } from '../strategies/payment-strategy.factory.js';
import { CreateRefundDto } from '../dto/requests/create-refund.dto.js';
import { MessagingEventPublisher } from '../../messaging/events/messaging-event.publisher.js';
import { RecipientType } from '../../messaging/core/enums/recipient-type.enum.js';

@Injectable()
export class CreateRefundService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLogService: CreateActivityLogService,
    private readonly paymentStrategyFactory: PaymentStrategyFactory,
    private readonly cancelOrderService: CancelOrderService,
    private readonly messagingEvents: MessagingEventPublisher,
  ) {}

  /** Reserve the refund and cancellation intent before calling Stripe. */
  async execute(paymentId: string, dto: CreateRefundDto, userId: string) {
    const amount = new Prisma.Decimal(dto.amount);
    const cancellationReason = dto.cancellationReason.trim();
    if (!cancellationReason) {
      throw new BadRequestException('Cancellation reason is required');
    }

    const refund = await this.prisma.$transaction(
      async (tx) => {
        const payment = await tx.payment.findUnique({
          where: { id: paymentId },
        });
        if (!payment) throw new NotFoundException('Payment not found');
        if (
          payment.type !== PaymentType.PAYMENT ||
          payment.status !== PaymentStatus.PAID
        ) {
          throw new BadRequestException(
            'Only paid payment transactions can be refunded',
          );
        }
        if (
          payment.provider !== PaymentProvider.STRIPE ||
          !payment.transactionId
        ) {
          throw new BadRequestException(
            'Automatic refunds are currently available only for Stripe payments with a valid PaymentIntent',
          );
        }

        const order = await tx.order.findUnique({
          where: { id: payment.orderId },
          select: { id: true, status: true },
        });
        if (!order) throw new NotFoundException('Order not found');
        if (
          order.status === OrderStatus.CANCELLED ||
          order.status === OrderStatus.SHIPPED ||
          order.status === OrderStatus.DELIVERED
        ) {
          throw new BadRequestException(
            `Order in ${order.status} status cannot be cancelled after refund`,
          );
        }

        const refunded = await tx.payment.aggregate({
          where: {
            originalPaymentId: payment.id,
            type: PaymentType.REFUND,
            status: { in: [PaymentStatus.PENDING, PaymentStatus.PAID] },
          },
          _sum: { amount: true },
        });
        const alreadyReserved = refunded._sum.amount ?? new Prisma.Decimal(0);
        if (
          amount.lessThanOrEqualTo(0) ||
          alreadyReserved.plus(amount).greaterThan(payment.amount)
        ) {
          throw new BadRequestException(
            'Refund amount exceeds the refundable amount',
          );
        }

        await tx.order.update({
          where: { id: order.id },
          data: {
            cancelAfterRefund: true,
            cancellationReason,
          },
        });

        return tx.payment.create({
          data: {
            orderId: payment.orderId,
            originalPaymentId: payment.id,
            amount,
            currency: payment.currency,
            method: payment.method,
            provider: payment.provider,
            status: PaymentStatus.PENDING,
            type: PaymentType.REFUND,
            notes: dto.notes,
            userId,
            idempotencyKey: `commerceos-refund-${payment.id}-${crypto.randomUUID()}`,
          },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    try {
      const original = await this.prisma.payment.findUniqueOrThrow({
        where: { id: paymentId },
        select: { transactionId: true, provider: true },
      });
      if (!refund.idempotencyKey || !original.transactionId) {
        throw new ServiceUnavailableException(
          'Refund reference is unavailable',
        );
      }
      const refundResult = await this.paymentStrategyFactory
        .get(original.provider)
        .refundCapturedPayment(original.transactionId, refund.idempotencyKey);

      const updated = await this.prisma.$transaction(async (tx) => {
        const saved = await tx.payment.update({
          where: { id: refund.id },
          data: {
            transactionId: refundResult.id,
            status:
              refundResult.status === 'succeeded'
                ? PaymentStatus.PAID
                : refundResult.status === 'failed'
                  ? PaymentStatus.FAILED
                  : PaymentStatus.PENDING,
          },
        });

        const paidPayments = await tx.payment.findMany({
          where: {
            orderId: refund.orderId,
            type: PaymentType.PAYMENT,
            status: PaymentStatus.PAID,
          },
          select: { id: true, amount: true },
        });

        let allPaymentsRefunded = paidPayments.length > 0;
        for (const paidPayment of paidPayments) {
          const totals = await tx.payment.aggregate({
            where: {
              originalPaymentId: paidPayment.id,
              type: PaymentType.REFUND,
              status: PaymentStatus.PAID,
            },
            _sum: { amount: true },
          });
          if (
            (totals._sum.amount ?? new Prisma.Decimal(0)).lessThan(
              paidPayment.amount,
            )
          ) {
            allPaymentsRefunded = false;
            break;
          }
        }

        if (allPaymentsRefunded) {
          await tx.order.update({
            where: { id: refund.orderId },
            data: { paymentStatus: PaymentStatus.REFUNDED },
          });
          await this.cancelOrderService.cancelAfterRefundInTransaction(
            tx,
            refund.orderId,
            userId,
          );
        }

        await this.createActivityLogService.execute(
          {
            type: ActivityType.STATUS_CHANGE,
            module: ActivityModule.PAYMENT,
            action: 'PROCESS_REFUND',
            description: `Refund ${saved.id} provider status: ${refundResult.status}`,
            entityType: 'Payment',
            entityId: saved.id,
            userId,
            newValue: {
              originalPaymentId: paymentId,
              amount: saved.amount.toString(),
              status: saved.status,
              providerRefundId: refundResult.id,
              cancellationRequested: true,
            },
          },
          tx,
        );
        return saved;
      });
      await this.notifyCustomer(updated.id, 'initiated', userId);
      if (updated.status === PaymentStatus.PAID) {
        await this.notifyCustomer(updated.id, 'succeeded', userId);
      } else if (updated.status === PaymentStatus.FAILED) {
        await this.notifyCustomer(updated.id, 'failed', userId);
      }
      return { ...updated, amount: updated.amount.toString() };
    } catch {
      // Keep the reservation pending when the provider outcome is unknown.
      // A timeout may happen after Stripe accepted the request.
      throw new ServiceUnavailableException(
        'Refund outcome is being reconciled. Do not submit another refund for this payment yet.',
      );
    }
  }

  private async notifyCustomer(
    refundId: string,
    status: 'initiated' | 'succeeded' | 'failed',
    triggeredById?: string | null,
  ): Promise<void> {
    const refund = await this.prisma.payment.findUnique({
      where: { id: refundId },
      include: {
        order: {
          select: {
            orderNumber: true,
            customer: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });
    const customer = refund?.order.customer;
    if (!refund || !customer?.email) return;

    const event = {
      recipient: {
        type: RecipientType.CUSTOMER,
        id: customer.id,
        name: customer.name,
        email: customer.email,
      },
      templateVariables: {
        appName: 'CommerceOS',
        customerName: customer.name,
        orderNumber: refund.order.orderNumber,
        refundId: refund.id,
        amount: refund.amount.toString(),
        currency: refund.currency,
        year: new Date().getFullYear(),
      },
      context: {
        entityType: 'PAYMENT_REFUND',
        entityId: refund.id,
        ...(triggeredById ? { triggeredById } : {}),
      },
      idempotencyKey: `refund:${refund.id}:${status}`,
    };

    if (status === 'initiated') {
      this.messagingEvents.refundInitiated({
        ...event,
        templateKey: 'email.payments.refund-initiated',
      });
    } else if (status === 'succeeded') {
      this.messagingEvents.refundSucceeded({
        ...event,
        templateKey: 'email.payments.refund-successful',
      });
    } else {
      this.messagingEvents.refundFailed({
        ...event,
        templateKey: 'email.payments.refund-failed',
      });
    }
  }

}
