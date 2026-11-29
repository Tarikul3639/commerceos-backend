import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';

@Injectable()
export class DeleteNotificationService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(id: string, userId: string): Promise<void> {
    const result = await this.prisma.notification.deleteMany({
      where: { id, userId },
    });
    if (!result.count) throw new NotFoundException('Notification not found');
  }
}
