import { Injectable, NotFoundException } from '@nestjs/common';
import { DocumentType } from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { DocumentStorageService } from './document-storage.service.js';

const CUSTOMER_DOCUMENT_TYPES = [
  DocumentType.INVOICE,
  DocumentType.PAYMENT_RECEIPT,
  DocumentType.REFUND_RECEIPT,
];

@Injectable()
export class GetCustomerDocumentFileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: DocumentStorageService,
  ) {}

  async list(orderId: string, customerId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
      select: { id: true },
    });
    if (!order) throw new NotFoundException('Order not found');

    return this.prisma.document.findMany({
      where: {
        orderId,
        type: { in: CUSTOMER_DOCUMENT_TYPES },
        status: 'GENERATED',
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        documentNumber: true,
        type: true,
        status: true,
        version: true,
        fileName: true,
        generatedAt: true,
        createdAt: true,
      },
    });
  }

  async download(orderId: string, documentId: string, customerId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
      select: { id: true },
    });
    if (!order) throw new NotFoundException('Order not found');

    const document = await this.prisma.document.findFirst({
      where: {
        id: documentId,
        orderId,
        type: { in: CUSTOMER_DOCUMENT_TYPES },
        status: 'GENERATED',
      },
      select: {
        id: true,
        fileName: true,
        mimeType: true,
        storageKey: true,
      },
    });
    if (!document?.storageKey)
      throw new NotFoundException('Document not found');

    return {
      fileName: document.fileName ?? `${document.id}.pdf`,
      mimeType: document.mimeType ?? 'application/pdf',
      content: await this.storage.read(document.storageKey),
    };
  }
}
