import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PaginatedResponse } from '../../../common/interfaces/paginated-response.interface.js';
import { CustomerOrderQueryDto } from '../dto/requests/customer-order-query.dto.js';
import { CustomerOrderResponseDto } from '../dto/responses/customer-order-response.dto.js';

const orderInclude = {
  orderItems: {
    include: {
      product: {
        select: {
          id: true,
          name: true,
          images: {
            select: { imageUrl: true },
            orderBy: { sortOrder: 'asc' },
            take: 1,
          },
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithItems = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

@Injectable()
export class GetCustomerOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    customerId: string,
    query: CustomerOrderQueryDto,
  ): Promise<PaginatedResponse<CustomerOrderResponseDto>> {
    const currentPage = Math.max(Number(query.page ?? 1) || 1, 1);
    const pageSize = Math.min(Math.max(Number(query.limit ?? 10) || 10, 1), 50);
    const search = query.search?.trim();

    const where: Prisma.OrderWhereInput = {
      customerId,
      ...(query.status && { status: query.status }),
      ...(query.paymentStatus && { paymentStatus: query.paymentStatus }),
      ...(search && {
        orderNumber: { contains: search, mode: 'insensitive' },
      }),
    };

    const [orders, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: orderInclude,
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders.map((order) => this.toResponse(order)),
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

  async findOne(
    customerId: string,
    orderId: string,
  ): Promise<CustomerOrderResponseDto> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return this.toResponse(order);
  }

  private toResponse(order: OrderWithItems): CustomerOrderResponseDto {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      subtotal: order.subtotal.toString(),
      discount: order.discount.toString(),
      promoDiscount: order.promoDiscount.toString(),
      shippingFee: order.shippingFee.toString(),
      tax: order.tax.toString(),
      total: order.total.toString(),
      paymentStatus: order.paymentStatus,
      status: order.status,
      cancellationReason: order.cancellationReason,
      items: order.orderItems.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        productName: item.productName,
        discountAllocated: item.discountAllocated.toString(),
        unitPrice: item.unitPrice.toString(),
        subtotal: item.subtotal.toString(),
        productId: item.productId,
        product: {
          id: item.product.id,
          name: item.productName,
          imageUrl: item.product.images[0]?.imageUrl ?? null,
        },
        variantId: item.variantId,
        variantSku: item.variantSku,
        variantColor: item.variantColor,
        variantSize: item.variantSize,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}
