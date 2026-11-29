import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../infrastructure/database/generated/prisma/enums.js';
import { GenerateDocumentDto } from '../dto/generate-document.dto.js';
import { GetDocumentsQueryDto } from '../dto/get-documents-query.dto.js';
import { GenerateDocumentService } from '../services/generate-document.service.js';
import { GetDocumentFileService } from '../services/get-document-file.service.js';
import { GetOrderDocumentsService } from '../services/get-order-documents.service.js';
import { GetDocumentsService } from '../services/get-documents.service.js';

@ApiTags('Documents')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly generateDocumentService: GenerateDocumentService,
    private readonly getOrderDocumentsService: GetOrderDocumentsService,
    private readonly getDocumentsService: GetDocumentsService,
    private readonly getDocumentFileService: GetDocumentFileService,
  ) {}

  @Get()
  @Permissions(Permission.ORDER_READ)
  @ApiOperation({ summary: 'List recent generated documents for verification' })
  listDocuments(@Query() query: GetDocumentsQueryDto) {
    return this.getDocumentsService.execute(query);
  }

  @Get('orders/:orderId')
  @Permissions(Permission.ORDER_READ)
  @ApiOperation({ summary: 'List documents generated for an order' })
  listOrderDocuments(@Param('orderId') orderId: string) {
    return this.getOrderDocumentsService.execute(orderId);
  }

  @Post('orders/:orderId/generate')
  @Permissions(Permission.ORDER_UPDATE)
  @ApiOperation({ summary: 'Generate an order document PDF' })
  generate(
    @Param('orderId') orderId: string,
    @Body() dto: GenerateDocumentDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.generateDocumentService.execute(orderId, dto, userId);
  }

  @Get(':documentId/download')
  @Permissions(Permission.ORDER_READ)
  @ApiOperation({ summary: 'Download a generated PDF document' })
  async download(
    @Param('documentId') documentId: string,
    @Res() response: Response,
  ) {
    const file = await this.getDocumentFileService.execute(documentId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${file.fileName.replaceAll('"', '')}"`,
    );
    response.send(file.content);
  }

  @Get(':documentId/preview')
  @Permissions(Permission.ORDER_READ)
  @ApiOperation({ summary: 'Preview a generated PDF document' })
  async preview(
    @Param('documentId') documentId: string,
    @Res() response: Response,
  ) {
    const file = await this.getDocumentFileService.execute(documentId);
    response.setHeader('Content-Type', file.mimeType);
    response.setHeader(
      'Content-Disposition',
      `inline; filename="${file.fileName.replaceAll('"', '')}"`,
    );
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.send(file.content);
  }
}
