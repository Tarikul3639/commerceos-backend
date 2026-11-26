import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PublicOrderTrackingResponseDto } from '../dto/responses/public-order-tracking-response.dto.js';

@Injectable()
export class GetPublicOrderTrackingService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(orderNumber: string): Promise<PublicOrderTrackingResponseDto> {
    const order = await this.prisma.order.findUnique({
      where: { orderNumber },
      select: {
        orderNumber: true,
        status: true,
        paymentStatus: true,
        total: true,
        createdAt: true,
        updatedAt: true,
        orderItems: {
          select: {
            quantity: true,
            variantColor: true,
            variantSize: true,
            product: { select: { name: true } },
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      total: order.total.toString(),
      items: order.orderItems.map((item) => ({
        productName: item.product.name,
        quantity: item.quantity,
        variantColor: item.variantColor,
        variantSize: item.variantSize,
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}
