import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { CustomerJwtAuthGuard } from '../../common/guards/customer-jwt-auth.guard.js';
import { CustomerJwtStrategy } from '../../common/strategies/customer-jwt.strategy.js';
import { DocumentsController } from './controllers/documents.controller.js';
import { StorefrontDocumentsController } from './controllers/storefront-documents.controller.js';
import { DocumentStorageService } from './services/document-storage.service.js';
import { GenerateDocumentService } from './services/generate-document.service.js';
import { GetCustomerDocumentFileService } from './services/get-customer-document-file.service.js';
import { GetDocumentFileService } from './services/get-document-file.service.js';
import { GetOrderDocumentsService } from './services/get-order-documents.service.js';
import { GetDocumentsService } from './services/get-documents.service.js';
import { PuppeteerPdfRendererService } from './services/puppeteer-pdf-renderer.service.js';

@Module({
  imports: [PassportModule],
  controllers: [DocumentsController, StorefrontDocumentsController],
  providers: [
    CustomerJwtStrategy,
    CustomerJwtAuthGuard,
    DocumentStorageService,
    PuppeteerPdfRendererService,
    GenerateDocumentService,
    GetOrderDocumentsService,
    GetDocumentsService,
    GetDocumentFileService,
    GetCustomerDocumentFileService,
  ],
  exports: [GetOrderDocumentsService, GetCustomerDocumentFileService],
})
export class DocumentsModule {}
