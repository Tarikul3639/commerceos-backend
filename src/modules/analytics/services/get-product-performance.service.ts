import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { ProductPerformanceQueryDto } from '../dto/requests/product-performance-query.dto.js';
import { ProductPerformanceResponseDto } from '../dto/responses/product-performance-response.dto.js';
import { getAnalyticsDateRange } from '../utils/analytics-date-range.util.js';
import { getCreatedAtFilter } from '../utils/analytics-where.util.js';

@Injectable()
export class GetProductPerformanceService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    query: ProductPerformanceQueryDto,
  ): Promise<ProductPerformanceResponseDto> {
    const { startDate, endDate } = getAnalyticsDateRange(query);
    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      ...(query.search
        ? { name: { contains: query.search.trim(), mode: 'insensitive' } }
        : {}),
    };
    const skip = (query.page - 1) * query.pageSize;

    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: query.pageSize,
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          images: {
            orderBy: { sortOrder: 'asc' },
            take: 1,
            select: { imageUrl: true },
          },
          // Wishlist and cart are current-state metrics, independent of date filter.
          wishlistItems: {
            select: { wishlist: { select: { customerId: true } } },
          },
          cartItems: {
            select: {
              quantity: true,
              cart: { select: { customerId: true } },
            },
          },
          // Orders are historical and follow the selected analytics period.
          orderItems: {
            where: {
              order: {
                createdAt: getCreatedAtFilter(startDate, endDate),
                status: { not: 'CANCELLED' },
              },
            },
            select: {
              quantity: true,
              subtotal: true,
              order: { select: { customerId: true } },
            },
          },
        },
      }),
    ]);

    return {
      total,
      page: query.page,
      pageSize: query.pageSize,
      items: products.map((product) => {
        const wishlistUsers = new Set(
          product.wishlistItems.map((item) => item.wishlist.customerId),
        );
        const cartUsers = new Set(
          product.cartItems.map((item) => item.cart.customerId),
        );
        const orderedUsers = new Set(
          product.orderItems.map((item) => item.order.customerId),
        );

        return {
          productId: product.id,
          productName: product.name,
          productImage: product.images[0]?.imageUrl ?? null,
          wishlistUsers: wishlistUsers.size,
          cartUsers: cartUsers.size,
          cartQuantity: product.cartItems.reduce(
            (sum, item) => sum + item.quantity,
            0,
          ),
          orderedUsers: orderedUsers.size,
          orderedQuantity: product.orderItems.reduce(
            (sum, item) => sum + item.quantity,
            0,
          ),
          orderAmount: product.orderItems
            .reduce((sum, item) => sum + Number(item.subtotal), 0)
            .toString(),
        };
      }),
    };
  }
}
