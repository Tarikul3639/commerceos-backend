import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

import { DashboardQueryDto } from '../dto/requests/dashboard-query.dto.js';
import { StockSummaryResponseDto } from '../dto/responses/stock-summary-response.dto.js';

@Injectable()
export class GetStockSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(query: DashboardQueryDto): Promise<StockSummaryResponseDto> {
    void query;

    // Product.stock is an inventory source only for products without variants.
    const [productCount, simpleProducts, variants] = await Promise.all([
      this.prisma.product.count({
        where: { deletedAt: null },
      }),
      this.prisma.product.findMany({
        where: {
          deletedAt: null,
          variants: { none: { deletedAt: null } },
        },
        select: {
          stock: true,
          purchasePrice: true,
        },
      }),
      this.prisma.productVariant.findMany({
        where: {
          deletedAt: null,
          isActive: true,
          product: { deletedAt: null },
        },
        select: {
          stock: true,
          product: {
            select: {
              purchasePrice: true,
            },
          },
        },
      }),
    ]);

    const totalStockQuantity =
      simpleProducts.reduce((sum, product) => sum + product.stock, 0) +
      variants.reduce((sum, variant) => sum + variant.stock, 0);

    const totalStockValue =
      simpleProducts.reduce(
        (sum, product) => sum + product.stock * Number(product.purchasePrice),
        0,
      ) +
      variants.reduce(
        (sum, variant) =>
          sum + variant.stock * Number(variant.product.purchasePrice),
        0,
      );

    const lowStockCount =
      simpleProducts.filter(
        (product) => product.stock > 0 && product.stock <= 5,
      ).length +
      variants.filter((variant) => variant.stock > 0 && variant.stock <= 5)
        .length;

    const outOfStockCount =
      simpleProducts.filter((product) => product.stock === 0).length +
      variants.filter((variant) => variant.stock === 0).length;

    return {
      totalProducts: productCount,
      totalStockQuantity,
      totalStockValue: totalStockValue.toString(),
      lowStockCount,
      outOfStockCount,
    };
  }
}
