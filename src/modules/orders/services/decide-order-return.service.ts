import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OrderReturnStatus,
  Prisma,
} from '../../../infrastructure/database/generated/prisma/client.js';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import { MessagingEventPublisher } from '../../messaging/events/messaging-event.publisher.js';
import { RecipientType } from '../../messaging/core/enums/recipient-type.enum.js';

@Injectable()
export class DecideOrderReturnService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLog: CreateActivityLogService,
    private readonly messagingEvents: MessagingEventPublisher,
  ) {}

  async approve(returnId: string, userId: string): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        const orderReturn = await tx.orderReturn.findUnique({
          where: { id: returnId },
          include: {
            items: {
              include: {
                orderItem: { select: { id: true, quantity: true } },
              },
            },
          },
        });

        if (!orderReturn) {
          throw new NotFoundException('Order return not found');
        }

        if (orderReturn.status !== OrderReturnStatus.PENDING) {
          throw new BadRequestException(
            `Only pending returns can be approved. Current status: ${orderReturn.status}`,
          );
        }

        for (const item of orderReturn.items) {
          const previouslyApproved = await tx.orderReturnItem.aggregate({
            where: {
              orderItemId: item.orderItemId,
              orderReturn: {
                status: {
                  in: [OrderReturnStatus.APPROVED, OrderReturnStatus.COMPLETED],
                },
              },
            },
            _sum: { quantity: true },
          });

          const alreadyApproved = previouslyApproved._sum.quantity ?? 0;
          if (alreadyApproved + item.quantity > item.orderItem.quantity) {
            throw new BadRequestException(
              `Approved return quantity exceeds the purchased quantity for order item ${item.orderItemId}`,
            );
          }
        }

        const updated = await tx.orderReturn.updateMany({
          where: { id: returnId, status: OrderReturnStatus.PENDING },
          data: {
            status: OrderReturnStatus.APPROVED,
            approvedById: userId,
            approvedAt: new Date(),
            rejectionReason: null,
            rejectedById: null,
            rejectedAt: null,
          },
        });

        if (updated.count !== 1) {
          throw new BadRequestException(
            'Return status changed while approving. Refresh and try again.',
          );
        }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    await this.createActivityLog.execute({
      type: ActivityType.STATUS_CHANGE,
      module: ActivityModule.ORDER_RETURN,
      action: 'APPROVE_ORDER_RETURN',
      description: `Order return ${returnId} was approved`,
      entityType: 'OrderReturn',
      entityId: returnId,
      userId,
      newValue: { status: OrderReturnStatus.APPROVED },
    });
    await this.notifyCustomer(returnId, 'approved', userId);
  }

  async reject(
    returnId: string,
    userId: string,
    reason: string,
  ): Promise<void> {
    const result = await this.prisma.orderReturn.updateMany({
      where: { id: returnId, status: OrderReturnStatus.PENDING },
      data: {
        status: OrderReturnStatus.REJECTED,
        rejectionReason: reason.trim(),
        rejectedById: userId,
        rejectedAt: new Date(),
      },
    });

    if (result.count === 1) {
      await this.createActivityLog.execute({
        type: ActivityType.REJECT,
        module: ActivityModule.ORDER_RETURN,
        action: 'REJECT_ORDER_RETURN',
        description: `Order return ${returnId} was rejected`,
        entityType: 'OrderReturn',
        entityId: returnId,
        userId,
        newValue: { status: OrderReturnStatus.REJECTED, reason: reason.trim() },
      });
      await this.notifyCustomer(returnId, 'rejected', userId, reason.trim());
      return;
    }

    const exists = await this.prisma.orderReturn.findUnique({
      where: { id: returnId },
      select: { id: true },
    });

    if (!exists) throw new NotFoundException('Order return not found');
    throw new BadRequestException('Only pending returns can be rejected');
  }

  async complete(returnId: string, userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const orderReturn = await tx.orderReturn.findUnique({
        where: { id: returnId },
        include: {
          items: {
            include: {
              orderItem: { select: { variantId: true } },
            },
          },
        },
      });

      if (!orderReturn) {
        throw new NotFoundException('Order return not found');
      }

      if (orderReturn.status !== OrderReturnStatus.APPROVED) {
        throw new BadRequestException(
          `Only approved returns can be completed. Current status: ${orderReturn.status}`,
        );
      }

      const updated = await tx.orderReturn.updateMany({
        where: { id: returnId, status: OrderReturnStatus.APPROVED },
        data: {
          status: OrderReturnStatus.COMPLETED,
          completedById: userId,
          completedAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        throw new BadRequestException(
          'Return status changed while completing. Refresh and try again.',
        );
      }

      for (const item of orderReturn.items) {
        const variantId = item.orderItem.variantId;
        if (!variantId) continue;

        await tx.productVariant.update({
          where: { id: variantId },
          data: { stock: { increment: item.quantity } },
        });
      }
    });

    await this.createActivityLog.execute({
      type: ActivityType.COMPLETE,
      module: ActivityModule.ORDER_RETURN,
      action: 'COMPLETE_ORDER_RETURN',
      description: `Order return ${returnId} was completed and returned stock was restored`,
      entityType: 'OrderReturn',
      entityId: returnId,
      userId,
      newValue: { status: OrderReturnStatus.COMPLETED },
    });
    await this.notifyCustomer(returnId, 'completed', userId);
  }

  private async notifyCustomer(
    returnId: string,
    status: 'approved' | 'rejected' | 'completed',
    userId: string,
    rejectionReason?: string,
  ): Promise<void> {
    const orderReturn = await this.prisma.orderReturn.findUnique({
      where: { id: returnId },
      select: {
        returnNo: true,
        order: {
          select: {
            orderNumber: true,
            customer: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });
    const customer = orderReturn?.order.customer;
    if (!orderReturn || !customer?.email) return;

    const common = {
      recipient: {
        type: RecipientType.CUSTOMER,
        id: customer.id,
        name: customer.name,
        email: customer.email,
      },
      templateVariables: {
        appName: 'CommerceOS',
        customerName: customer.name,
        orderNumber: orderReturn.order.orderNumber,
        returnNo: orderReturn.returnNo,
        rejectionReason: rejectionReason ?? '',
        year: new Date().getFullYear(),
      },
      context: {
        entityType: 'ORDER_RETURN',
        entityId: returnId,
        triggeredById: userId,
      },
      idempotencyKey: `order-return:${returnId}:${status}`,
    };

    if (status === 'approved') {
      this.messagingEvents.orderReturnApproved({
        ...common,
        templateKey: 'email.returns.return-approved',
      });
    } else if (status === 'rejected') {
      this.messagingEvents.orderReturnRejected({
        ...common,
        templateKey: 'email.returns.return-rejected',
      });
    } else {
      this.messagingEvents.orderReturnCompleted({
        ...common,
        templateKey: 'email.returns.return-completed',
      });
    }
  }
}
