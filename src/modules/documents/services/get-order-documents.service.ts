import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetOrderDocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(orderId: string) {
    const exists = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Order not found');

    const documents = await this.prisma.document.findMany({
      where: { orderId },
      orderBy: [{ createdAt: 'desc' }, { version: 'desc' }],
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
        paymentId: true,
      },
    });

    return documents.map((document) => ({
      ...document,
      fileSize: document.fileSize?.toString() ?? null,
    }));
  }
}
