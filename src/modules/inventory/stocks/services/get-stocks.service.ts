import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { StockQueryDto } from '../dto/requests/stock-query.dto.js';
import { StockListResponseDto } from '../dto/responses/stock-response.dto.js';

@Injectable()
export class GetStocksService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(query: StockQueryDto): Promise<StockListResponseDto> {
    const page = Math.max(Number(query.page ?? 1), 1);
    const limit = Math.min(Math.max(Number(query.limit ?? 10), 1), 100);
    const search = query.search?.trim();
    const variantWhere: Prisma.ProductVariantWhereInput = {
      deletedAt: null,
      isActive: true,
      product: { deletedAt: null },
      ...(search
        ? {
            OR: [
              { sku: { contains: search, mode: 'insensitive' } },
              { product: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
      ...(query.lowStock === 'true' ? { stock: { lte: 5 } } : {}),
    };
    const productWhere: Prisma.ProductWhereInput = {
      deletedAt: null,
      variants: { none: { deletedAt: null } },
      ...(search ? { name: { contains: search, mode: 'insensitive' } } : {}),
      ...(query.lowStock === 'true' ? { stock: { lte: 5 } } : {}),
    };

    const [variants, products, variantCount, productCount] =
      await this.prisma.$transaction([
        this.prisma.productVariant.findMany({
          where: variantWhere,
          include: {
            product: {
              include: {
                images: { orderBy: { sortOrder: 'asc' }, take: 1 },
                options: { orderBy: { sortOrder: 'asc' } },
              },
            },
          },
          orderBy: [{ stock: 'asc' }, { id: 'asc' }],
          take: page * limit,
        }),
        this.prisma.product.findMany({
          where: productWhere,
          include: { images: { orderBy: { sortOrder: 'asc' }, take: 1 } },
          orderBy: [{ stock: 'asc' }, { id: 'asc' }],
          take: page * limit,
        }),
        this.prisma.productVariant.count({ where: variantWhere }),
        this.prisma.product.count({ where: productWhere }),
      ]);

    const rows = [
      ...variants.map((variant) => ({
        id: variant.id,
        variantId: variant.id,
        productId: variant.productId,
        quantity: variant.stock,
        sku: variant.sku,
        variantOptions: variant.product.options.flatMap((option) => {
          const selected = (variant.options as Record<string, string>)[
            option.id
          ];
          const value = (
            option.values as Array<{ id: string; label: string }>
          ).find((item) => item.id === selected);
          return value ? [{ name: option.name, value: value.label }] : [];
        }),
        productName: variant.product.name,
        productImage: variant.product.images[0]?.imageUrl ?? null,
        updatedAt: variant.updatedAt,
      })),
      ...products.map((product) => ({
        id: product.id,
        variantId: null,
        productId: product.id,
        quantity: product.stock,
        sku: null,
        variantOptions: [],
        productName: product.name,
        productImage: product.images[0]?.imageUrl ?? null,
        updatedAt: product.updatedAt,
      })),
    ].sort((a, b) => a.quantity - b.quantity || a.id.localeCompare(b.id));

    const total = variantCount + productCount;
    const totalPages = Math.ceil(total / limit);
    return {
      data: rows.slice((page - 1) * limit, page * limit),
      meta: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }
}
