import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PaginatedResponse } from '../../../common/interfaces/paginated-response.interface.js';
import { OrderQueryDto } from '../dto/requests/order-query.dto.js';
import { OrderResponseDto } from '../dto/responses/order-response.dto.js';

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
        include: {
          customer: {
            include: {
              addresses: {
                orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
              },
            },
          },
          user: { select: { id: true, name: true, email: true } },
          payments: { orderBy: { createdAt: 'desc' } },
          orderItems: {
            include: { product: { select: { id: true, name: true } } },
          },
        },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      data: orders.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        subtotal: order.subtotal.toString(),
        discount: order.discount.toString(),
        promoDiscount: order.promoDiscount.toString(),
        discountCode: order.discountCode,
        tax: order.tax.toString(),
        total: order.total.toString(),
        paymentStatus: order.paymentStatus,
        status: order.status,
        shippingRecipientName: order.shippingRecipientName,
        shippingPhone: order.shippingPhone,
        shippingAddressLine: order.shippingAddressLine,
        shippingArea: order.shippingArea,
        shippingDistrictCity: order.shippingDistrictCity,
        shippingPostalCode: order.shippingPostalCode,
        shippingCountry: order.shippingCountry,
        customer: {
          id: order.customer.id,
          name: order.customer.name,
          email: order.customer.email,
          phone: order.customer.phone,
          addresses: order.customer.addresses.map((address) => ({
            label: address.label,
            recipientName: address.recipientName,
            phone: address.phone,
            addressLine: address.addressLine,
            area: address.area,
            districtCity: address.districtCity,
            postalCode: address.postalCode,
            country: address.country,
            isDefault: address.isDefault,
          })),
        },
        user: order.user,
        payments: order.payments.map((payment) => ({
          id: payment.id,
          amount: payment.amount.toString(),
          currency: payment.currency,
          method: payment.method,
          provider: payment.provider,
          status: payment.status,
          type: payment.type,
          transactionId: payment.transactionId,
          notes: payment.notes,
          createdAt: payment.createdAt,
        })),
        items: order.orderItems.map((item) => ({
          id: item.id,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toString(),
          subtotal: item.subtotal.toString(),
          productId: item.productId,
          product: item.product,
          variantId: item.variantId,
          variantSku: item.variantSku,
          variantColor: item.variantColor,
          variantSize: item.variantSize,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        })),
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      })),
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
