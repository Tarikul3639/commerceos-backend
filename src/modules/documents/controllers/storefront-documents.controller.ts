import { Controller, Get, Param, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { GetCustomerDocumentFileService } from '../services/get-customer-document-file.service.js';

@ApiTags('Storefront Documents')
@ApiBearerAuth()
@UseGuards(CustomerJwtAuthGuard)
@Controller('auth/customer/orders')
export class StorefrontDocumentsController {
  constructor(
    private readonly getCustomerDocumentFileService: GetCustomerDocumentFileService,
  ) {}

  @Get(':orderId/documents')
  @ApiOperation({ summary: 'List customer-accessible documents for an order' })
  list(
    @Param('orderId') orderId: string,
    @CurrentCustomer('id') customerId: string,
  ) {
    return this.getCustomerDocumentFileService.list(orderId, customerId);
  }

  @Get(':orderId/documents/:documentId/download')
  @ApiOperation({
    summary: 'Download a document belonging to the customer order',
  })
  async download(
    @Param('orderId') orderId: string,
    @Param('documentId') documentId: string,
    @CurrentCustomer('id') customerId: string,
    @Res() response: Response,
  ) {
    const file = await this.getCustomerDocumentFileService.download(
      orderId,
      documentId,
      customerId,
    );
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName.replaceAll('"', '')}"`,
    );
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.send(file.content);
  }
}
