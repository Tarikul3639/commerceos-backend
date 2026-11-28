import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PaginatedResponse } from '../../../common/interfaces/paginated-response.interface.js';
import { OrderQueryDto } from '../dto/requests/order-query.dto.js';
import { OrderResponseDto } from '../dto/responses/order-response.dto.js';
import {
  mapOrderResponse,
  ORDER_RESPONSE_INCLUDE,
} from '../utils/order-response.mapper.js';

@Injectable()
export class GetOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    query: OrderQueryDto,
  ): Promise<PaginatedResponse<OrderResponseDto>> {
    const {
      page = '1',
      limit = '10',
      search,
      status,
      paymentStatus,
      customerId,
      userId,
    } = query;
    const currentPage = Math.max(Number(page), 1);
    const pageSize = Math.min(Math.max(Number(limit), 1), 100);

    const where: Prisma.OrderWhereInput = {
      ...(status && { status }),
      ...(paymentStatus && { paymentStatus }),
      ...(customerId && { customerId }),
      ...(userId && { userId }),
      ...(search && {
        OR: [
          { orderNumber: { contains: search.trim(), mode: 'insensitive' } },
          {
            customer: {
              name: { contains: search.trim(), mode: 'insensitive' },
            },
          },
        ],
      }),
    };

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: ORDER_RESPONSE_INCLUDE,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders.map(mapOrderResponse),
      meta: {
        total,
        page: currentPage,
        limit: pageSize,
        totalPages: Math.ceil(total / pageSize),
        hasNextPage: currentPage * pageSize < total,
        hasPreviousPage: currentPage > 1,
      },
    };
  }
}
