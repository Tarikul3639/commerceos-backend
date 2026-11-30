import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

import { CreateOrderReturnDto } from '../dto/requests/create-order-return.dto.js';
import { OrderReturnResponseDto } from '../dto/responses/order-return-response.dto.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import { MessagingEventPublisher } from '../../messaging/events/messaging-event.publisher.js';
import { RecipientType } from '../../messaging/core/enums/recipient-type.enum.js';

import {
  generateDocumentNumber,
  getDocumentPrefix,
} from '../../../common/utils/document-number.util.js';

@Injectable()
export class CreateOrderReturnService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLog: CreateActivityLogService,
    private readonly messagingEvents: MessagingEventPublisher,
  ) {}

  async execute(
    orderId: string,
    createOrderReturnDto: CreateOrderReturnDto,
    userId: string,
  ): Promise<OrderReturnResponseDto> {
    const { reason, items } = createOrderReturnDto;

    const order = await this.prisma.order.findUnique({
      where: {
        id: orderId,
      },

      include: {
        orderItems: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const orderItemIds = items.map((item) => item.orderItemId);

    const uniqueOrderItemIds = [...new Set(orderItemIds)];

    if (uniqueOrderItemIds.length !== orderItemIds.length) {
      throw new BadRequestException('Duplicate order items are not allowed');
    }

    const orderItemsMap = new Map(
      order.orderItems.map((item) => [item.id, item]),
    );

    for (const item of items) {
      const orderItem = orderItemsMap.get(item.orderItemId);

      if (!orderItem) {
        throw new BadRequestException(
          'Order item does not belong to this order',
        );
      }

      if (item.quantity > orderItem.quantity) {
        throw new BadRequestException(
          'Return quantity cannot exceed ordered quantity',
        );
      }
    }

    const response = await this.prisma.$transaction(async (tx) => {
      const prefix = getDocumentPrefix('OR');
      const returnNo = generateDocumentNumber(prefix, 1);

      const orderReturn = await tx.orderReturn.create({
        data: {
          returnNo,
          ...(reason !== undefined && {
            reason,
          }),
          orderId,
          createdById: userId,

          items: {
            create: items.map((item) => ({
              orderItemId: item.orderItemId,
              quantity: item.quantity,
              ...(item.reason !== undefined && {
                reason: item.reason,
              }),
              /*
               * Connect OrderItem
               */
              orderItem: {
                connect: {
                  id: item.orderItemId,
                },
              },
            })),
          },
        },

        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,

              customer: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },

          items: {
            include: {
              orderItem: {
                include: {
                  product: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                },
              },
            },
          },

          createdBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },

          approvedBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          rejectedBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          completedBy: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      return {
        id: orderReturn.id,
        returnNo: orderReturn.returnNo,
        status: orderReturn.status,
        reason: orderReturn.reason,
        rejectionReason: orderReturn.rejectionReason,
        order: orderReturn.order,

        items: orderReturn.items.map((item) => ({
          id: item.id,
          quantity: item.quantity,
          reason: item.reason,
          orderItemId: item.orderItemId,
          orderItem: item.orderItem,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        })),

        createdBy: orderReturn.createdBy,
        approvedBy: orderReturn.approvedBy,
        approvedAt: orderReturn.approvedAt,
        rejectedBy: orderReturn.rejectedBy,
        rejectedAt: orderReturn.rejectedAt,
        completedBy: orderReturn.completedBy,
        completedAt: orderReturn.completedAt,
        createdAt: orderReturn.createdAt,
        updatedAt: orderReturn.updatedAt,
      };
    });

    await this.createActivityLog.execute({
      type: ActivityType.CREATE,
      module: ActivityModule.ORDER_RETURN,
      action: 'CREATE_ORDER_RETURN',
      description: `Return ${response.returnNo} was requested for order ${response.order.orderNumber}`,
      entityType: 'OrderReturn',
      entityId: response.id,
      userId,
      newValue: {
        orderId,
        status: response.status,
        itemCount: response.items.length,
      },
    });

    const notification = await this.prisma.orderReturn.findUnique({
      where: { id: response.id },
      select: {
        returnNo: true,
        reason: true,
        order: {
          select: {
            orderNumber: true,
            customer: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });
    const customer = notification?.order.customer;
    if (notification && customer?.email) {
      this.messagingEvents.orderReturnRequested({
        recipient: {
          type: RecipientType.CUSTOMER,
          id: customer.id,
          name: customer.name,
          email: customer.email,
        },
        templateKey: 'email.returns.return-requested',
        templateVariables: {
          appName: 'CommerceOS',
          customerName: customer.name,
          orderNumber: notification.order.orderNumber,
          returnNo: notification.returnNo,
          reason: notification.reason ?? 'Not provided',
          year: new Date().getFullYear(),
        },
        context: {
          entityType: 'ORDER_RETURN',
          entityId: response.id,
          triggeredById: userId,
        },
        idempotencyKey: `order-return:${response.id}:requested`,
      });
    }

    return response;
  }
}
