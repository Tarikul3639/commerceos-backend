import { Injectable } from '@nestjs/common';

import {
  ActivityModule,
  ActivityType,
  NotificationType,
  Prisma,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { AuditContextService } from '../../../common/audit/audit-context.service.js';
import { CreateActivityLogInput } from '../interfaces/activity-log.interface.js';
import { CreateNotificationService } from '../../notifications/services/create-notification.service.js';

@Injectable()
export class CreateActivityLogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditContext: AuditContextService,
    private readonly createNotification: CreateNotificationService,
  ) {}

  /** Persist an activity log, optionally inside the caller's database transaction. */
  async execute(
    data: CreateActivityLogInput,
    transaction?: Prisma.TransactionClient,
  ) {
    const context = this.auditContext.get();

    const client = transaction ?? this.prisma;
    const actorUserId =
      data.userId !== undefined ? data.userId : context?.userId;

    const activityLog = await client.activityLog.create({
      data: {
        type: data.type,
        module: data.module,
        action: data.action,

        ...(data.description !== undefined && {
          description: data.description,
        }),

        ...(data.entityType !== undefined && {
          entityType: data.entityType,
        }),

        ...(data.entityId !== undefined && {
          entityId: data.entityId,
        }),

        ...(data.oldValue !== undefined && {
          oldValue: data.oldValue,
        }),

        ...(data.newValue !== undefined && {
          newValue: data.newValue,
        }),

        ...((data.ipAddress ?? context?.ipAddress) !== undefined && {
          ipAddress: (data.ipAddress ?? context?.ipAddress)!,
        }),

        ...((data.userAgent ?? context?.userAgent) !== undefined && {
          userAgent: (data.userAgent ?? context?.userAgent)!,
        }),

        ...(actorUserId && {
          user: {
            connect: { id: actorUserId },
          },
        }),
      },
    });

    // Notify other administrators for meaningful changes across audited modules.
    const notificationWorthyTypes: ActivityType[] = [
      ActivityType.CREATE,
      ActivityType.DELETE,
      ActivityType.STATUS_CHANGE,
      ActivityType.APPROVE,
      ActivityType.REJECT,
      ActivityType.COMPLETE,
      ActivityType.CANCEL,
    ];

    if (!transaction && notificationWorthyTypes.includes(data.type)) {
      const moduleLinks: Partial<Record<ActivityModule, string>> = {
        [ActivityModule.ORDER]: '/dashboard/orders',
        [ActivityModule.ORDER_RETURN]: '/dashboard/returns',
        [ActivityModule.PURCHASE]: '/dashboard/purchases',
        [ActivityModule.PURCHASE_RETURN]: '/dashboard/purchase-returns',
        [ActivityModule.INVENTORY]: '/dashboard/stock',
        [ActivityModule.STOCK_MOVEMENT]: '/dashboard/stock',
        [ActivityModule.PAYMENT]: '/dashboard/payments',
        [ActivityModule.PRODUCT]: '/dashboard/products',
        [ActivityModule.CATEGORY]: '/dashboard/categories',
        [ActivityModule.BRAND]: '/dashboard/brands',
        [ActivityModule.CUSTOMER]: '/dashboard/customers',
        [ActivityModule.USER]: '/dashboard/users',
        [ActivityModule.DISCOUNT]: '/dashboard/discounts',
        [ActivityModule.SUPPLIER]: '/dashboard/suppliers',
      };

      await this.createNotification.notifyAdmins(
        {
          title: data.action.replaceAll('_', ' '),
          message: data.description ?? `${data.action} completed`,
          type:
            data.type === ActivityType.DELETE ||
            data.type === ActivityType.REJECT
              ? NotificationType.WARNING
              : NotificationType.INFO,
          entityType: data.module,
          ...(data.entityId !== undefined && { entityId: data.entityId }),
          link: moduleLinks[data.module] ?? '/dashboard/activity-logs',
        },
        data.userId ?? context?.userId,
      );
    }

    return activityLog;
  }
}

/**
 * Example usage of CreateActivityLogService in a service method:
 *
 * await this.createActivityLogService.execute({
 *     type: ActivityType.CREATE,
 *     module: ActivityModule.EMPLOYEE,
 *     action: 'CREATE_EMPLOYEE',
 *     description: `Employee ${employee.id} created`,
 *     entityType: 'Employee',
 *     entityId: employee.id,
 *     newValue: {
 *         designation: employee.designation,
 *         userId: employee.userId,
 *     },
 *     userId: currentUserId,
 * });
 */
