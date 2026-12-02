import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { StockResponseDto } from '../dto/responses/stock-response.dto.js';

@Injectable()
export class GetStockService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(id: string): Promise<StockResponseDto> {
    const variant = await this.prisma.productVariant.findFirst({
      where: {
        id,
        deletedAt: null,
        isActive: true,
        product: { deletedAt: null },
      },
      include: {
        product: {
          include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
        },
      },
    });
    if (variant)
      return {
        id: variant.id,
        variantId: variant.id,
        productId: variant.productId,
        quantity: variant.stock,
        sku: variant.sku,
        productName: variant.product.name,
        productImage: variant.product.images[0]?.imageUrl ?? null,
        updatedAt: variant.updatedAt,
      };

    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null, variants: { none: { deletedAt: null } } },
      include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
    });
    if (!product) throw new NotFoundException('Stock record not found');
    return {
      id: product.id,
      variantId: null,
      productId: product.id,
      quantity: product.stock,
      sku: null,
      productName: product.name,
      productImage: product.images[0]?.imageUrl ?? null,
      updatedAt: product.updatedAt,
    };
  }
}
