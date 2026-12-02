import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { DashboardQueryDto } from '../dto/requests/dashboard-query.dto.js';
import { LowStockProductItemDto } from '../dto/responses/low-stock-products-response.dto.js';

@Injectable()
export class GetLowStockProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(query: DashboardQueryDto): Promise<LowStockProductItemDto[]> {
    void query;
    const [variants, products] = await this.prisma.$transaction([
      this.prisma.productVariant.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          stock: { lte: 5 },
          product: { deletedAt: null },
        },
        orderBy: { stock: 'asc' },
        take: 10,
        include: {
          product: {
            include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
          },
        },
      }),
      this.prisma.product.findMany({
        where: {
          deletedAt: null,
          stock: { lte: 5 },
          variants: { none: { deletedAt: null } },
        },
        orderBy: { stock: 'asc' },
        take: 10,
        include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
      }),
    ]);
    return [
      ...variants.map((variant) => ({
        variantId: variant.id,
        productId: variant.productId,
        productName: variant.product.name,
        sku: variant.sku,
        productImage: variant.product.images[0]?.imageUrl ?? null,
        quantity: variant.stock,
      })),
      ...products.map((product) => ({
        variantId: null,
        productId: product.id,
        productName: product.name,
        sku: null,
        productImage: product.images[0]?.imageUrl ?? null,
        quantity: product.stock,
      })),
    ]
      .sort((a, b) => a.quantity - b.quantity)
      .slice(0, 10);
  }
}
