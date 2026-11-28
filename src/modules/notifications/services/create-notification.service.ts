import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { ActivityModule } from '../../../infrastructure/database/generated/prisma/client.js';

import { CreateNotificationDto } from '../dto/requests/create-notification.dto.js';
import { NotificationResponseDto } from '../dto/responses/notification-response.dto.js';

@Injectable()
export class CreateNotificationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Send an actionable event to active administrators, excluding its actor. */
  async notifyAdmins(
    notification: Omit<CreateNotificationDto, 'userId'>,
    excludeUserId?: string,
  ): Promise<void> {
    try {
      const recipients = await this.prisma.user.findMany({
        where: {
          status: 'ACTIVE',
          deletedAt: null,
          role: { in: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'] },
          ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
        },
        select: { id: true },
      });

      // Notification delivery must never roll back the business operation.
      await Promise.allSettled(
        recipients.map(({ id }) =>
          this.execute({ ...notification, userId: id }),
        ),
      );
    } catch {
      // Keep the originating workflow successful when notification delivery is unavailable.
    }
  }

  async execute(
    createNotificationDto: CreateNotificationDto,
  ): Promise<NotificationResponseDto | null> {
    const { userId, title, message, type, link, entityType, entityId } =
      createNotificationDto;

    const preferenceCategory = this.getPreferenceCategory(entityType);

    if (preferenceCategory) {
      const preferences = await this.prisma.notificationPreferences.findUnique({
        where: {
          id: 'default',
        },
      });

      if (preferences && !preferences[preferenceCategory]) {
        return null;
      }
    }

    const notification = await this.prisma.notification.create({
      data: {
        userId,
        title,
        message,
        ...(type !== undefined && { type }),
        ...(link !== undefined && { link }),
        ...(entityType !== undefined && { entityType }),
        ...(entityId !== undefined && { entityId }),
      },
    });

    return notification;
  }

  private getPreferenceCategory(
    entityType?: ActivityModule,
  ):
    'ordersInApp' | 'returnsInApp' | 'inventoryInApp' | 'paymentsInApp' | null {
    switch (entityType) {
      case ActivityModule.ORDER:
        return 'ordersInApp';

      case ActivityModule.ORDER_RETURN:
      case ActivityModule.PURCHASE_RETURN:
        return 'returnsInApp';

      case ActivityModule.INVENTORY:
      case ActivityModule.STOCK_MOVEMENT:
        return 'inventoryInApp';

      case ActivityModule.PAYMENT:
        return 'paymentsInApp';

      default:
        return null;
    }
  }
}
