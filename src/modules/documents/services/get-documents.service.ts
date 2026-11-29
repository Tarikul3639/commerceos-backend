import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { GetDocumentsQueryDto } from '../dto/get-documents-query.dto.js';

@Injectable()
export class GetDocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(query: GetDocumentsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const search = query.search?.trim();

    const where: Prisma.DocumentWhereInput = search
      ? {
          OR: [
            { documentNumber: { contains: search, mode: 'insensitive' } },
            {
              order: { orderNumber: { contains: search, mode: 'insensitive' } },
            },
            {
              order: {
                customer: { name: { contains: search, mode: 'insensitive' } },
              },
            },
            {
              order: {
                customer: { email: { contains: search, mode: 'insensitive' } },
              },
            },
            {
              order: {
                customer: { phone: { contains: search, mode: 'insensitive' } },
              },
            },
          ],
        }
      : {};

    const [documents, total] = await this.prisma.$transaction([
      this.prisma.document.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { version: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          documentNumber: true,
          type: true,
          status: true,
          version: true,
          fileName: true,
          mimeType: true,
          fileSize: true,
          errorMessage: true,
          generatedAt: true,
          createdAt: true,
          order: {
            select: {
              id: true,
              orderNumber: true,
              customer: { select: { name: true, email: true, phone: true } },
            },
          },
          payment: { select: { id: true, type: true } },
          orderReturn: { select: { id: true, returnNo: true } },
        },
      }),
      this.prisma.document.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: documents.map((document) => ({
        ...document,
        fileSize: document.fileSize?.toString() ?? null,
      })),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }
}
