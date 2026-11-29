import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { DocumentStorageService } from './document-storage.service.js';

@Injectable()
export class GetDocumentFileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: DocumentStorageService,
  ) {}

  async execute(documentId: string) {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        status: true,
        fileName: true,
        mimeType: true,
        storageKey: true,
      },
    });

    if (!document || document.status !== 'GENERATED' || !document.storageKey) {
      throw new NotFoundException('Generated document not found');
    }

    return {
      fileName: document.fileName ?? `${document.id}.pdf`,
      mimeType: document.mimeType ?? 'application/pdf',
      content: await this.storage.read(document.storageKey),
    };
  }
}
