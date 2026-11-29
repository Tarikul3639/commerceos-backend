import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { GetMessagesDto } from '../dto/get-messages.dto.js';

@Injectable()
export class GetMessagesService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(query: GetMessagesDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const recipient = query.recipient?.trim();
    const templateKey = query.templateKey?.trim();

    const filters: Prisma.MessageWhereInput[] = [];
    if (recipient) {
      filters.push({
        OR: [
          { recipientName: { contains: recipient, mode: 'insensitive' } },
          { recipientEmail: { contains: recipient, mode: 'insensitive' } },
          { recipientPhone: { contains: recipient, mode: 'insensitive' } },
        ],
      });
    }
    if (templateKey) {
      filters.push({
        templateKey: { contains: templateKey, mode: 'insensitive' },
      });
    }
    if (search) {
      filters.push({
        OR: [
          { recipientName: { contains: search, mode: 'insensitive' } },
          { recipientEmail: { contains: search, mode: 'insensitive' } },
          { recipientPhone: { contains: search, mode: 'insensitive' } },
          { subject: { contains: search, mode: 'insensitive' } },
          { templateKey: { contains: search, mode: 'insensitive' } },
          { entityType: { contains: search, mode: 'insensitive' } },
          { entityId: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.MessageWhereInput = {
      ...(query.channel && { channel: query.channel }),
      ...(query.status && { status: query.status }),
      ...((query.fromDate || query.toDate) && {
        createdAt: {
          ...(query.fromDate && { gte: new Date(query.fromDate) }),
          ...(query.toDate && { lte: new Date(query.toDate) }),
        },
      }),
      ...(filters.length > 0 && { AND: filters }),
    };

    const [messages, total] = await this.prisma.$transaction([
      this.prisma.message.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          channel: true,
          type: true,
          status: true,
          priority: true,
          recipientType: true,
          recipientName: true,
          recipientEmail: true,
          recipientPhone: true,
          templateKey: true,
          subject: true,
          preview: true,
          provider: true,
          attemptCount: true,
          maxAttempts: true,
          sentAt: true,
          deliveredAt: true,
          failedAt: true,
          lastError: true,
          entityType: true,
          entityId: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.message.count({ where }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: messages,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }
}
