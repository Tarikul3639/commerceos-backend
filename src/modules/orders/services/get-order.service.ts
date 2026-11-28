import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { OrderResponseDto } from '../dto/responses/order-response.dto.js';
import {
  mapOrderResponse,
  ORDER_RESPONSE_INCLUDE,
} from '../utils/order-response.mapper.js';

@Injectable()
export class GetOrderService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(orderId: string): Promise<OrderResponseDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: ORDER_RESPONSE_INCLUDE,
    });

    if (!order) throw new NotFoundException('Order not found');
    return mapOrderResponse(order);
  }
}
