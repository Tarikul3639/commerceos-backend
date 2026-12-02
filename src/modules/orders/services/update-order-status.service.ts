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
  ActivityModule,
  ActivityType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import { MessagingEventPublisher } from '../../messaging/events/messaging-event.publisher.js';
import { MESSAGE_CONTEXT_EVENT_NAMES } from '../../messaging/core/constants/message-context-event.constants.js';
import { RecipientType } from '../../messaging/core/enums/recipient-type.enum.js';

import { UpdateOrderStatusDto } from '../dto/requests/update-order-status.dto.js';

const editableStatuses: OrderStatus[] = [
  OrderStatus.PENDING,
  OrderStatus.CONFIRMED,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

const fulfillmentStatuses: OrderStatus[] = [
  OrderStatus.CONFIRMED,
  OrderStatus.PROCESSING,
  OrderStatus.SHIPPED,
  OrderStatus.DELIVERED,
];

@Injectable()
export class UpdateOrderStatusService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLogService: CreateActivityLogService,
    private readonly configService: ConfigService,
    private readonly messagingEvents: MessagingEventPublisher,
  ) {}

  /**
   * Correct an order's fulfilment stage and audit the acting staff member.
   * Cancellation remains a separate stock-aware operation and is not reversible here.
   */
  async execute(
    orderId: string,
    updateOrderStatusDto: UpdateOrderStatusDto,
    userId: string,
  ) {
    try {
      const updatedOrder = await this.prisma.$transaction(
        async (tx) => {
          const order = await tx.order.findUnique({
            where: { id: orderId },
            include: {
              payments: {
                where: { type: 'PAYMENT' },
                select: {
                  status: true,
                  provider: true,
                  method: true,
                },
                orderBy: { createdAt: 'desc' },
              },
            },
          });

          if (!order) {
            throw new NotFoundException('Order not found');
          }

          const isMovingIntoFulfillment = fulfillmentStatuses.includes(
            updateOrderStatusDto.status,
          );
          const hasPaidPayment = order.paymentStatus === 'PAID';
          const isCashOnDelivery = order.payments.some(
            (payment) =>
              payment.provider === 'MANUAL' &&
              payment.method === 'CASH' &&
              payment.status === 'PENDING',
          );

          if (isMovingIntoFulfillment && !hasPaidPayment && !isCashOnDelivery) {
            throw new BadRequestException(
              'Online payment must be completed before confirming or processing this order',
            );
          }

          if (
            !editableStatuses.includes(order.status) ||
            !editableStatuses.includes(updateOrderStatusDto.status)
          ) {
            throw new BadRequestException(
              'Cancelled orders cannot be changed through order status updates',
            );
          }

          if (order.status === updateOrderStatusDto.status) {
            throw new BadRequestException(
              'Order is already at the selected status',
            );
          }

          const updatedCount = await tx.order.updateMany({
            where: {
              id: orderId,
              status: order.status,
            },
            data: {
              status: updateOrderStatusDto.status,
            },
          });

          if (updatedCount.count === 0) {
            throw new ConflictException(
              'Order status changed while updating. Please retry.',
            );
          }

          const updatedOrder = await tx.order.findUniqueOrThrow({
            where: { id: orderId },
          });

          const reason = updateOrderStatusDto.reason?.trim();
          await this.createActivityLogService.execute(
            {
              type: ActivityType.STATUS_CHANGE,
              module: ActivityModule.ORDER,
              action: 'UPDATE_ORDER_STATUS',
              description: [
                `Order ${orderId} status changed from ${order.status} to ${updatedOrder.status}`,
                reason ? `Reason: ${reason}` : undefined,
              ]
                .filter(Boolean)
                .join('. '),
              entityType: 'Order',
              entityId: orderId,
              userId,
              oldValue: { status: order.status },
              newValue: {
                status: updatedOrder.status,
                ...(reason ? { reason } : {}),
              },
            },
            tx,
          );

          return updatedOrder;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      if (
        updatedOrder.status === OrderStatus.PROCESSING ||
        updatedOrder.status === OrderStatus.SHIPPED ||
        updatedOrder.status === OrderStatus.DELIVERED
      ) {
        const order = await this.prisma.order.findUnique({
          where: { id: orderId },
          include: {
            customer: {
              select: { id: true, name: true, email: true, phone: true },
            },
          },
        });
        if (order) {
          this.messagingEvents.orderUpdated({
            status: order.status,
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
              orderUrl: `${this.configService.getOrThrow<string>('app.storefrontUrl')}/account/orders/${order.id}`,
              deliveredDate: order.updatedAt.toLocaleDateString('en-US'),
              year: new Date().getFullYear(),
            },
            context: {
              eventName: MESSAGE_CONTEXT_EVENT_NAMES.ORDER_UPDATED,
              entityType: 'Order',
              entityId: order.id,
            },
            idempotencyKey: `order-status:${order.id}:${order.status}`,
          });
        }
      }

      return updatedOrder;
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Order status changed while updating. Please retry.',
        );
      }

      throw error;
    }
  }
}
