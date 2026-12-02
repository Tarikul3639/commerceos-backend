import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../../infrastructure/database/generated/prisma/client.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { MessagingEventPublisher } from '../../../messaging/events/messaging-event.publisher.js';
import { RecipientType } from '../../../messaging/core/enums/recipient-type.enum.js';
import { ConfigService } from '@nestjs/config';
import { CreateActivityLogService } from '../../../activity-logs/services/create-activity-log.service.js';
import { AdjustStockDto } from '../dto/requests/adjust-stock.dto.js';
import { StockResponseDto } from '../dto/responses/stock-response.dto.js';

@Injectable()
export class AdjustStockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLog: CreateActivityLogService,
    private readonly messagingEvents: MessagingEventPublisher,
    private readonly configService: ConfigService,
  ) {}

  async execute(
    userId: string,
    dto: AdjustStockDto,
  ): Promise<StockResponseDto> {
    if (dto.quantity === 0)
      throw new BadRequestException('Stock adjustment quantity cannot be zero');
    if (Boolean(dto.variantId) === Boolean(dto.productId)) {
      throw new BadRequestException('Provide either variantId or productId');
    }

    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          if (dto.variantId) {
            const variant = await tx.productVariant.findFirst({
              where: {
                id: dto.variantId,
                deletedAt: null,
                isActive: true,
                product: { deletedAt: null },
              },
              select: { id: true, productId: true, stock: true },
            });
            if (!variant)
              throw new NotFoundException('Product variant not found');
            const changed = await tx.productVariant.updateMany({
              where: {
                id: variant.id,
                deletedAt: null,
                stock: { gte: dto.quantity < 0 ? -dto.quantity : 0 },
              },
              data: { stock: { increment: dto.quantity } },
            });
            if (!changed.count)
              throw new BadRequestException('Stock cannot be negative');
            const updated = await tx.productVariant.findUniqueOrThrow({
              where: { id: variant.id },
              include: {
                product: {
                  include: {
                    images: { orderBy: { sortOrder: 'asc' }, take: 1 },
                  },
                },
              },
            });
            return {
              previousStock: variant.stock,
              id: updated.id,
              variantId: updated.id,
              productId: updated.productId,
              quantity: updated.stock,
              sku: updated.sku,
              productName: updated.product.name,
              productImage: updated.product.images[0]?.imageUrl ?? null,
              updatedAt: updated.updatedAt,
              entityType: 'ProductVariant',
            };
          }

          const product = await tx.product.findFirst({
            where: {
              id: dto.productId,
              deletedAt: null,
              variants: { none: { deletedAt: null } },
            },
            select: { id: true, stock: true },
          });
          if (!product)
            throw new NotFoundException('Variantless product not found');
          const changed = await tx.product.updateMany({
            where: {
              id: product.id,
              deletedAt: null,
              variants: { none: { deletedAt: null } },
              stock: { gte: dto.quantity < 0 ? -dto.quantity : 0 },
            },
            data: { stock: { increment: dto.quantity } },
          });
          if (!changed.count)
            throw new BadRequestException('Stock cannot be negative');
          const updated = await tx.product.findUniqueOrThrow({
            where: { id: product.id },
            include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
          });
          return {
            previousStock: product.stock,
            id: updated.id,
            variantId: null,
            productId: updated.id,
            quantity: updated.stock,
            sku: null,
            productName: updated.name,
            productImage: updated.images[0]?.imageUrl ?? null,
            updatedAt: updated.updatedAt,
            entityType: 'Product',
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      const isStockOut = result.previousStock > 0 && result.quantity === 0;
      await this.createActivityLog.execute({
        type: isStockOut ? ActivityType.STATUS_CHANGE : ActivityType.UPDATE,
        module: ActivityModule.STOCK_MOVEMENT,
        action: isStockOut ? 'STOCK_OUT' : 'ADJUST_STOCK',
        description: isStockOut
          ? `Stock depleted for ${result.entityType} ${result.id}`
          : `Stock adjusted by ${dto.quantity} for ${result.entityType} ${result.id}`,
        entityType: result.entityType,
        entityId: result.id,
        oldValue: { quantity: result.previousStock },
        newValue: {
          quantity: result.quantity,
          adjustment: dto.quantity,
          reason: dto.reason ?? null,
        },
        userId,
      });
      if (isStockOut) {
        this.messagingEvents.stockOut({
          recipient: { type: RecipientType.USER },
          templateVariables: {
            appName: this.configService.getOrThrow<string>('app.name'),
            productName: result.productName,
            sku: result.sku ?? 'N/A',
            year: new Date().getFullYear(),
          },
          context: {
            entityType: result.entityType,
            entityId: result.id,
            triggeredById: userId,
          },
          idempotencyKey:
            'stock-out:' +
            result.entityType +
            ':' +
            result.id +
            ':' +
            result.updatedAt.toISOString(),
        });
      }

      return {
        id: result.id,
        variantId: result.variantId,
        productId: result.productId,
        quantity: result.quantity,
        sku: result.sku,
        productName: result.productName,
        productImage: result.productImage,
        updatedAt: result.updatedAt,
      };
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Stock changed during this adjustment. Please retry.',
        );
      }
      throw error;
    }
  }
}
