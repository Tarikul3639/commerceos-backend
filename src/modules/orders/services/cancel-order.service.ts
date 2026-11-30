import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  Prisma,
  OrderStatus,
  PaymentStatus,
  PaymentType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import { MessagingEventPublisher } from '../../messaging/events/messaging-event.publisher.js';
import { MESSAGE_CONTEXT_EVENT_NAMES } from '../../messaging/core/constants/message-context-event.constants.js';
import { RecipientType } from '../../messaging/core/enums/recipient-type.enum.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../infrastructure/database/generated/prisma/client.js';

import { CancelOrderDto } from '../dto/requests/cancel-order.dto.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';

@Injectable()
export class CancelOrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLogService: CreateActivityLogService,
    private readonly stockReservationReleaseService: StockReservationReleaseService,
    private readonly configService: ConfigService,
    private readonly messagingEvents: MessagingEventPublisher,
  ) {}

  /**
   * Cancel an eligible order, restore tracked stock and audit the change atomically.
   */
  async execute(
    orderId: string,
    cancelOrderDto: CancelOrderDto,
    userId: string,
  ) {
    const cancellationReason = cancelOrderDto.reason?.trim();
    if (!cancellationReason) {
      throw new BadRequestException('Cancellation reason is required');
    }

    try {
      const cancelledOrder = await this.prisma.$transaction(
        async (tx) => {
          const order = await tx.order.findUnique({
            where: { id: orderId },
            include: {
              orderItems: {
                select: { productId: true, variantId: true, quantity: true },
              },
            },
          });

          if (!order) {
            throw new NotFoundException('Order not found');
          }

          const paidPayments = await tx.payment.findMany({
            where: {
              orderId,
              type: PaymentType.PAYMENT,
              status: PaymentStatus.PAID,
            },
            select: { id: true, amount: true },
          });

          if (
            order.paymentStatus !== PaymentStatus.REFUNDED &&
            (order.paymentStatus === PaymentStatus.PAID || paidPayments.length)
          ) {
            throw new BadRequestException(
              'Paid orders must be fully refunded and settled before cancellation',
            );
          }

          if (order.paymentStatus === PaymentStatus.REFUNDED) {
            await this.assertAllPaymentsRefunded(tx, paidPayments);
          }

          if (
            order.status === OrderStatus.CANCELLED ||
            order.status === OrderStatus.SHIPPED ||
            order.status === OrderStatus.DELIVERED
          ) {
            throw new BadRequestException(
              `Order in ${order.status} status cannot be cancelled`,
            );
          }

          const nextPaymentStatus =
            order.paymentStatus === PaymentStatus.PENDING
              ? PaymentStatus.CANCELLED
              : order.paymentStatus;

          // A cancelled unpaid order must no longer have collectible pending payments.
          if (order.paymentStatus === PaymentStatus.PENDING) {
            await tx.payment.updateMany({
              where: {
                orderId,
                type: PaymentType.PAYMENT,
                status: PaymentStatus.PENDING,
              },
              data: { status: PaymentStatus.CANCELLED },
            });
          }

          const cancelled = await tx.order.updateMany({
            where: { id: orderId, status: order.status },
            data: {
              status: OrderStatus.CANCELLED,
              paymentStatus: nextPaymentStatus,
              cancellationReason,
              cancelAfterRefund: false,
            },
          });

          if (!cancelled.count) {
            throw new ConflictException(
              'Order status changed while cancelling. Please retry.',
            );
          }

          await this.restoreInventory(tx, order);

          const cancelledOrder = await tx.order.findUniqueOrThrow({
            where: { id: orderId },
          });

          await this.createActivityLogService.execute(
            {
              type: ActivityType.CANCEL,
              module: ActivityModule.ORDER,
              action: 'CANCEL_ORDER',
              description: `Order ${orderId} was cancelled`,
              entityType: 'Order',
              entityId: orderId,
              userId,
              oldValue: {
                status: order.status,
                paymentStatus: order.paymentStatus,
              },
              newValue: {
                status: OrderStatus.CANCELLED,
                paymentStatus: nextPaymentStatus,
                reason: cancellationReason,
                stockRestored: order.orderItems.map((item) => ({
                  productId: item.productId,
                  variantId: item.variantId,
                  quantity: item.quantity,
                })),
              },
            },
            tx,
          );

          return cancelledOrder;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        include: {
          customer: {
            select: { id: true, name: true, email: true, phone: true },
          },
        },
      });
      if (order) {
        this.messagingEvents.orderCancelled({
          recipient: {
            type: RecipientType.CUSTOMER,
            id: order.customer.id,
            name: order.customer.name,
            email: order.customer.email,
            phone: order.customer.phone ?? undefined,
          },
          templateVariables: {
            appName: this.configService.getOrThrow<string>('app.name'),
            customerName: order.customer.name,
            orderNumber: order.orderNumber,
            supportUrl:
              this.configService.getOrThrow<string>('app.storefrontUrl'),
            year: new Date().getFullYear(),
          },
          context: {
            eventName: MESSAGE_CONTEXT_EVENT_NAMES.ORDER_CANCELLED,
            entityType: 'Order',
            entityId: order.id,
          },
          idempotencyKey: `order-cancelled:${order.id}`,
        });
      }

      return cancelledOrder;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Order status changed while cancelling. Please retry.',
        );
      }

      throw error;
    }
  }

  /**
   * Complete a refund-requested cancellation inside the refund settlement
   * transaction. It is safe to call after each refund; it only transitions
   * once every captured payment has a fully settled refund.
   */
  async cancelAfterRefundInTransaction(
    tx: Prisma.TransactionClient,
    orderId: string,
    userId: string | null,
  ): Promise<boolean> {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        orderItems: {
          select: { productId: true, variantId: true, quantity: true },
        },
      },
    });

    if (!order || !order.cancelAfterRefund || !order.cancellationReason) {
      return false;
    }

    if (order.status === OrderStatus.CANCELLED) return true;
    if (
      order.status === OrderStatus.SHIPPED ||
      order.status === OrderStatus.DELIVERED
    ) {
      return false;
    }

    const paidPayments = await tx.payment.findMany({
      where: {
        orderId,
        type: PaymentType.PAYMENT,
        status: PaymentStatus.PAID,
      },
      select: { id: true, amount: true },
    });

    if (!paidPayments.length) return false;
    await this.assertAllPaymentsRefunded(tx, paidPayments);

    const changed = await tx.order.updateMany({
      where: {
        id: orderId,
        status: order.status,
        cancelAfterRefund: true,
      },
      data: {
        status: OrderStatus.CANCELLED,
        paymentStatus: PaymentStatus.REFUNDED,
        cancellationReason: order.cancellationReason,
        cancelAfterRefund: false,
      },
    });

    if (!changed.count) return false;

    await this.restoreInventory(tx, order);

    await this.createActivityLogService.execute(
      {
        type: ActivityType.CANCEL,
        module: ActivityModule.ORDER,
        action: 'CANCEL_ORDER',
        description: `Order ${orderId} was automatically cancelled after its refunds settled`,
        entityType: 'Order',
        entityId: orderId,
        userId,
        oldValue: { status: order.status },
        newValue: {
          status: OrderStatus.CANCELLED,
          reason: order.cancellationReason,
          cancellationTrigger: 'REFUND_SETTLED',
          stockRestored: order.orderItems.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        },
      },
      tx,
    );

    return true;
  }

  private async assertAllPaymentsRefunded(
    tx: Prisma.TransactionClient,
    payments: Array<{ id: string; amount: Prisma.Decimal }>,
  ) {
    for (const payment of payments) {
      const refunds = await tx.payment.aggregate({
        where: {
          originalPaymentId: payment.id,
          type: PaymentType.REFUND,
          status: PaymentStatus.PAID,
        },
        _sum: { amount: true },
      });

      if (
        (refunds._sum.amount ?? new Prisma.Decimal(0)).lessThan(payment.amount)
      ) {
        throw new BadRequestException(
          'Every paid transaction must be fully refunded and settled before cancellation',
        );
      }
    }
  }

  private async restoreInventory(
    tx: Prisma.TransactionClient,
    order: {
      id: string;
      stockReservationId: string | null;
      orderItems: Array<{
        productId: string;
        variantId: string | null;
        quantity: number;
      }>;
    },
  ) {
    if (order.stockReservationId) {
      await this.stockReservationReleaseService.cancelInTransaction(
        tx,
        order.stockReservationId,
      );
      return;
    }

    for (const item of order.orderItems) {
      if (item.variantId) {
        await tx.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { increment: item.quantity } },
        });
      } else {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        });
      }
    }
  }
}
