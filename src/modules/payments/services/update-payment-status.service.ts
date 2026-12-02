import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  Prisma,
  PaymentStatus,
  PaymentType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PaymentMethod } from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { MessagingEventPublisher } from '../../messaging/events/messaging-event.publisher.js';
import { MESSAGE_CONTEXT_EVENT_NAMES } from '../../messaging/core/constants/message-context-event.constants.js';
import { RecipientType } from '../../messaging/core/enums/recipient-type.enum.js';

import { UpdatePaymentStatusDto } from '../dto/requests/update-payment-status.dto.js';

@Injectable()
export class UpdatePaymentStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLogService: CreateActivityLogService,
    private readonly configService: ConfigService,
    private readonly messagingEvents: MessagingEventPublisher,
  ) {}

  /**
   * Apply only supported manual payment transitions using a conditional state update.
   */
  async execute(id: string, dto: UpdatePaymentStatusDto, userId: string) {
    const updatedPayment = await this.prisma.$transaction(
      async (tx) => {
        const payment = await tx.payment.findUnique({
          where: { id },
          include: {
            order: {
              select: {
                status: true,
                paymentStatus: true,
              },
            },
          },
        });

        if (!payment) {
          throw new NotFoundException('Payment not found');
        }

        if (payment.type !== PaymentType.PAYMENT) {
          throw new BadRequestException(
            'Only payment transactions can be updated',
          );
        }

        if (payment.status !== PaymentStatus.PENDING) {
          throw new BadRequestException(
            'Only pending payments can be manually updated',
          );
        }

        if (
          dto.status !== PaymentStatus.PAID &&
          dto.status !== PaymentStatus.FAILED &&
          dto.status !== PaymentStatus.CANCELLED
        ) {
          throw new BadRequestException(
            'Unsupported manual payment status transition',
          );
        }

        if (dto.status === PaymentStatus.PAID) {
          if (
            payment.provider !== 'MANUAL' ||
            payment.method !== PaymentMethod.CASH
          ) {
            throw new BadRequestException(
              'Gateway payments can only be settled by a verified provider callback',
            );
          }

          if (payment.order.status === 'CANCELLED') {
            throw new BadRequestException(
              'Cancelled orders cannot be marked as paid',
            );
          }
        }

        if (dto.status === PaymentStatus.PAID) {
          const alreadyPaid = await tx.payment.findFirst({
            where: {
              id: { not: id },
              orderId: payment.orderId,
              type: PaymentType.PAYMENT,
              status: PaymentStatus.PAID,
            },
            select: { id: true },
          });

          if (alreadyPaid) {
            throw new BadRequestException(
              'This order already has a paid payment transaction',
            );
          }
        }

        const updatedCount = await tx.payment.updateMany({
          where: {
            id,
            type: PaymentType.PAYMENT,
            status: PaymentStatus.PENDING,
          },
          data: {
            status: dto.status,
            transactionId: dto.transactionId ?? payment.transactionId,
            notes: dto.notes ?? payment.notes,
          },
        });

        if (updatedCount.count === 0) {
          throw new BadRequestException(
            'Only pending payments can be manually updated',
          );
        }

        const [paidPayment, pendingPayment] = await Promise.all([
          tx.payment.findFirst({
            where: {
              orderId: payment.orderId,
              type: PaymentType.PAYMENT,
              status: PaymentStatus.PAID,
            },
            select: { id: true },
          }),
          tx.payment.findFirst({
            where: {
              orderId: payment.orderId,
              type: PaymentType.PAYMENT,
              status: PaymentStatus.PENDING,
            },
            select: { id: true },
          }),
        ]);

        const orderPaymentStatus = paidPayment
          ? PaymentStatus.PAID
          : pendingPayment
            ? PaymentStatus.PENDING
            : dto.status;

        await tx.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: orderPaymentStatus },
        });

        const updatedPayment = await tx.payment.findUnique({
          where: { id },
        });

        if (!updatedPayment) {
          throw new NotFoundException('Payment not found');
        }

        await this.createActivityLogService.execute(
          {
            type: ActivityType.STATUS_CHANGE,
            module: ActivityModule.PAYMENT,
            action: 'UPDATE_PAYMENT_STATUS',
            description: `Payment ${id} status changed from ${payment.status} to ${updatedPayment.status}`,
            entityType: 'Payment',
            entityId: id,
            userId,
            oldValue: {
              status: payment.status,
              orderPaymentStatus: payment.order.paymentStatus,
            },
            newValue: {
              status: updatedPayment.status,
              orderPaymentStatus,
              transactionId: updatedPayment.transactionId,
              notes: updatedPayment.notes,
            },
          },
          tx,
        );

        return {
          ...updatedPayment,
          amount: updatedPayment.amount.toString(),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    if (
      dto.status === PaymentStatus.PAID ||
      dto.status === PaymentStatus.FAILED
    ) {
      const order = await this.prisma.order.findUnique({
        where: { id: updatedPayment.orderId },
        include: {
          customer: {
            select: { id: true, name: true, email: true, phone: true },
          },
        },
      });

      if (order) {
        const commonEvent = {
          recipient: {
            type: RecipientType.CUSTOMER,
            id: order.customer.id,
            name: order.customer.name,
            email: order.customer.email,
            phone: order.customer.phone ?? undefined,
          },
          context: {
            eventName:
              dto.status === PaymentStatus.PAID
                ? MESSAGE_CONTEXT_EVENT_NAMES.PAYMENT_SUCCESSFUL
                : MESSAGE_CONTEXT_EVENT_NAMES.PAYMENT_FAILED,
            entityType: 'Payment',
            entityId: updatedPayment.id,
          },
        };

        if (dto.status === PaymentStatus.PAID) {
          this.messagingEvents.paymentSuccessful({
            ...commonEvent,
            templateVariables: {
              appName: this.configService.getOrThrow<string>('app.name'),
              customerName: order.customer.name,
              orderNumber: order.orderNumber,
              paymentDate: updatedPayment.updatedAt.toLocaleDateString('en-US'),
              paymentMethod: updatedPayment.method,
              amount: updatedPayment.amount.toString(),
              orderUrl: `${this.configService.getOrThrow<string>('app.storefrontUrl')}/account/orders/${order.id}`,
              year: new Date().getFullYear(),
            },
            idempotencyKey: `payment-successful:${updatedPayment.id}`,
          });
        } else {
          this.messagingEvents.paymentFailed({
            ...commonEvent,
            templateVariables: {
              appName: this.configService.getOrThrow<string>('app.name'),
              customerName: order.customer.name,
              orderNumber: order.orderNumber,
              amount: updatedPayment.amount.toString(),
              retryPaymentUrl: `${this.configService.getOrThrow<string>('app.storefrontUrl')}/checkout`,
              year: new Date().getFullYear(),
            },
            idempotencyKey: `payment-failed:${updatedPayment.id}`,
          });
        }
      }
    }

    return {
      ...updatedPayment,
      amount: updatedPayment.amount.toString(),
    };
  }
}
