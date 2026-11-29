import { Injectable, NotFoundException } from '@nestjs/common';
import {
  Prisma,
  MessageChannel,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { EmailLogQueryDto } from '../dto/requests/email-log-query.dto.js';
import { EmailLogResponseDto } from '../dto/responses/email-log-response.dto.js';

@Injectable()
export class EmailLogService {
  constructor(private readonly prisma: PrismaService) {}

  private toResponse(message: {
    id: string;
    recipientEmail: string | null;
    subject: string | null;
    preview: string | null;
    status: EmailLogResponseDto['status'];
    attemptCount: number;
    sentAt: Date | null;
    entityType: string | null;
    entityId: string | null;
    triggeredById: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): EmailLogResponseDto {
    return {
      id: message.id,
      to: message.recipientEmail ?? '',
      subject: message.subject ?? '',
      preview: message.preview ?? '',
      status: message.status,
      attemptCount: message.attemptCount,
      sentAt: message.sentAt,
      entityType: message.entityType,
      entityId: message.entityId,
      triggeredById: message.triggeredById,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
    };
  }

  async findAll(query: EmailLogQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.MessageWhereInput = {
      channel: MessageChannel.EMAIL,
      ...(query.status && { status: query.status }),
      ...((query.fromDate || query.toDate) && {
        createdAt: {
          ...(query.fromDate && { gte: new Date(query.fromDate) }),
          ...(query.toDate && { lte: new Date(query.toDate) }),
        },
      }),
      ...(search && {
        OR: [
          { recipientEmail: { contains: search, mode: 'insensitive' } },
          { subject: { contains: search, mode: 'insensitive' } },
          { entityType: { contains: search, mode: 'insensitive' } },
          { entityId: { contains: search, mode: 'insensitive' } },
        ],
      }),
    };

    const [messages, total] = await this.prisma.$transaction([
      this.prisma.message.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.message.count({ where }),
    ]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: messages.map((message) => this.toResponse(message)),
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

  async findById(id: string): Promise<EmailLogResponseDto> {
    const message = await this.prisma.message.findFirst({
      where: { id, channel: MessageChannel.EMAIL },
    });
    if (!message) throw new NotFoundException('Email log not found');
    return this.toResponse(message);
  }
}
