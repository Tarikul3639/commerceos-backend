import { ActivityModule } from '../../../../infrastructure/database/generated/prisma/client.js';

export interface CreateNotificationDto {
  userId: string;
  title: string;
  message: string;
  link?: string;
  entityType?: ActivityModule;
  entityId?: string;
  idempotencyKey?: string;
}
