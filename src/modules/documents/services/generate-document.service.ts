import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  DocumentStatus,
  DocumentType,
  PaymentType,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { GenerateDocumentDto } from '../dto/generate-document.dto.js';
import { renderDocumentTemplate } from '../templates/document-template.js';
import { DocumentStorageService } from './document-storage.service.js';
import { PuppeteerPdfRendererService } from './puppeteer-pdf-renderer.service.js';

/**
 * Generates, renders, stores, and tracks versioned PDF documents for orders,
 * payments, refunds, and returns.
 */
@Injectable()
export class GenerateDocumentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly renderer: PuppeteerPdfRendererService,
    private readonly storage: DocumentStorageService,
  ) {}

  /**
   * Builds a document snapshot for the target order and renders a persisted PDF file.
   *
   * @param orderId - Target order identifier.
   * @param dto - Requested document type and optional payment or return reference IDs.
   * @param userId - Identifier of the user triggering document generation.
   */
  async execute(orderId: string, dto: GenerateDocumentDto, userId: string) {
    // Load the order with customer contact details and line items in creation order
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: { select: { name: true, email: true, phone: true } },
        orderItems: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!order) throw new NotFoundException('Order not found');

    // Resolve and validate the settled payment/refund record when required by the document type
    let payment: {
      id: string;
      amount: { toString(): string };
      currency: string;
      method: string;
      provider: string;
      transactionId: string | null;
      createdAt: Date;
      type: PaymentType;
    } | null = null;

    if (
      dto.type === DocumentType.PAYMENT_RECEIPT ||
      dto.type === DocumentType.REFUND_RECEIPT
    ) {
      if (!dto.paymentId) {
        throw new BadRequestException(
          'A payment is required for this document',
        );
      }

      payment = await this.prisma.payment.findFirst({
        where: {
          id: dto.paymentId,
          orderId,
          type:
            dto.type === DocumentType.REFUND_RECEIPT
              ? PaymentType.REFUND
              : PaymentType.PAYMENT,
          status: 'PAID',
        },
        select: {
          id: true,
          amount: true,
          currency: true,
          method: true,
          provider: true,
          transactionId: true,
          createdAt: true,
          type: true,
        },
      });

      if (!payment) {
        throw new BadRequestException(
          'A settled payment transaction is required',
        );
      }
    }

    // Resolve the associated return record and its returned items for return slips
    let orderReturn: {
      id: string;
      returnNo: string;
      reason: string | null;
      items: Array<{ quantity: number; orderItem: { productName: string } }>;
    } | null = null;

    if (dto.type === DocumentType.RETURN_SLIP) {
      if (!dto.orderReturnId) {
        throw new BadRequestException('A return is required for this document');
      }

      orderReturn = await this.prisma.orderReturn.findFirst({
        where: { id: dto.orderReturnId, orderId },
        include: {
          items: {
            include: { orderItem: { select: { productName: true } } },
          },
        },
      });

      if (!orderReturn) throw new NotFoundException('Order return not found');
    }

    // Increment version per order and document type, and build a unique document number
    const latest = await this.prisma.document.findFirst({
      where: { orderId, type: dto.type },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const version = (latest?.version ?? 0) + 1;
    const id = randomUUID();
    const dateKey = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    const documentNumber = `DOC-${dateKey}-${id.slice(0, 8).toUpperCase()}`;
    const fileName = `${dto.type.toLowerCase().replaceAll('_', '-')}-${order.orderNumber}.pdf`;

    // Capture an immutable data snapshot so future order or catalog changes do not alter issued documents
    const snapshot = {
      documentNumber,
      orderNumber: order.orderNumber,
      createdAt: new Date().toISOString(),
      customer: order.customer,
      shipping: {
        recipientName: order.shippingRecipientName,
        phone: order.shippingPhone,
        address: [
          order.shippingAddressLine,
          order.shippingArea,
          order.shippingDistrictCity,
          order.shippingPostalCode,
        ]
          .filter(Boolean)
          .join(', '),
        country: order.shippingCountry,
      },
      items: order.orderItems.map((item) => ({
        name: item.productName,
        sku: item.variantSku,
        variant: [item.variantColor, item.variantSize]
          .filter(Boolean)
          .join(' / '),
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        subtotal: item.subtotal.toString(),
      })),
      totals: {
        subtotal: order.subtotal.toString(),
        discount: order.discount.toString(),
        promoDiscount: order.promoDiscount.toString(),
        shippingFee: order.shippingFee.toString(),
        tax: order.tax.toString(),
        total: order.total.toString(),
      },
      payment: payment
        ? {
            amount: payment.amount.toString(),
            currency: payment.currency,
            method: payment.method,
            provider: payment.provider,
            transactionId: payment.transactionId,
            createdAt: payment.createdAt.toISOString(),
            type: payment.type,
          }
        : null,
      returnInfo: orderReturn
        ? {
            returnNo: orderReturn.returnNo,
            reason: orderReturn.reason,
            items: orderReturn.items.map((item) => ({
              name: item.orderItem.productName,
              quantity: item.quantity,
            })),
          }
        : null,
    };

    // Create the initial GENERATING record before invoking template rendering and storage
    await this.prisma.document.create({
      data: {
        id,
        documentNumber,
        type: dto.type,
        status: DocumentStatus.GENERATING,
        version,
        orderId,
        paymentId: payment?.id,
        orderReturnId: orderReturn?.id,
        snapshot,
        fileName,
        generatedById: userId,
      },
    });

    try {
      // Render HTML, convert to PDF, persist file metadata, and mark document as GENERATED
      const html = await renderDocumentTemplate(dto.type, snapshot);
      const pdf = await this.renderer.render(html);
      const stored = await this.storage.save(id, pdf);
      const generated = await this.prisma.document.update({
        where: { id },
        data: {
          status: DocumentStatus.GENERATED,
          storageProvider: 'LOCAL',
          storageKey: stored.storageKey,
          fileSize: stored.fileSize,
          checksum: stored.checksum,
          generatedAt: new Date(),
        },
        select: {
          id: true,
          documentNumber: true,
          type: true,
          status: true,
          version: true,
          fileName: true,
          mimeType: true,
          fileSize: true,
          generatedAt: true,
          createdAt: true,
        },
      });

      // Serialize BigInt/Decimal fileSize to string for JSON transport
      return { ...generated, fileSize: generated.fileSize?.toString() ?? null };
    } catch (error) {
      // Mark document as FAILED with a bounded error message and surface a generic 500 error
      await this.prisma.document.update({
        where: { id },
        data: {
          status: DocumentStatus.FAILED,
          errorMessage:
            error instanceof Error
              ? error.message.slice(0, 2000)
              : 'PDF generation failed',
        },
      });
      throw new InternalServerErrorException('Unable to generate document');
    }
  }
}
