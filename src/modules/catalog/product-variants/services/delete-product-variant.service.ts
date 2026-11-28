import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../../infrastructure/database/generated/prisma/client.js';
import { ProductVariantResponseDto } from '../dto/responses/product-variant-response.dto.js';

@Injectable()
export class DeleteProductVariantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLogService: CreateActivityLogService,
  ) {}

  async execute(
    variantId: string,
    userId: string,
  ): Promise<ProductVariantResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const variant = await tx.productVariant.findFirst({
        where: { id: variantId, deletedAt: null },
        include: {
          cartItems: { select: { id: true } },
          orderItems: { select: { id: true } },
          stockReservationItems: {
            select: { id: true, reservation: { select: { status: true } } },
          },
        },
      });
      if (!variant) throw new NotFoundException('Product variant not found');

      if (variant.stock > 0) {
        throw new BadRequestException(
          'Adjust variant stock to zero before deleting this variant',
        );
      }
      if (variant.orderItems.length > 0) {
        throw new BadRequestException({
          code: 'VARIANT_ORDER_HISTORY_LOCKED',
          message:
            'This variant is linked to an existing order. Permanently deleting it would affect order history. Deactivate it instead to prevent future purchases while keeping existing order records intact.',
        });
      }

      // Active reservations may still need this variant to restore reserved stock.
      const hasActiveReservation = variant.stockReservationItems.some(
        (item) => item.reservation.status === 'ACTIVE',
      );
      if (hasActiveReservation) {
        throw new BadRequestException(
          'This variant has an active stock reservation and cannot be deleted yet',
        );
      }

      // Cart contents are disposable; remove them before deleting the referenced variant.
      if (variant.cartItems.length > 0) {
        await tx.cartItem.deleteMany({ where: { variantId: variant.id } });
      }

      // Keep reservation snapshots while removing their restrictive variant foreign key.
      if (variant.stockReservationItems.length > 0) {
        await tx.stockReservationItem.updateMany({
          where: { variantId: variant.id },
          data: { variantId: null },
        });
      }

      await tx.productVariant.delete({ where: { id: variant.id } });
      await this.createActivityLogService.execute(
        {
          type: ActivityType.DELETE,
          module: ActivityModule.PRODUCT,
          action: 'DELETE_PRODUCT_VARIANT',
          description: `Product variant "${variant.sku}" was permanently deleted`,
          entityType: 'ProductVariant',
          entityId: variant.id,
          userId,
          oldValue: variant,
          newValue: 'Variant permanently deleted',
        },
        tx,
      );

      return {
        ...variant,
        isActive: false,
        deletedAt: null,
        updatedAt: new Date(),
      } as unknown as ProductVariantResponseDto;
    });
  }
}
