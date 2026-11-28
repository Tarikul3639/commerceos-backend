import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { OrderReturnResponseDto } from '../dto/responses/order-return-response.dto.js';

const orderReturnInclude = {
  order: {
    include: {
      customer: { select: { id: true, name: true, email: true, phone: true } },
      payments: { orderBy: { createdAt: 'desc' } },
      orderItems: true,
    },
  },
  items: {
    include: {
      orderItem: {
        select: {
          id: true,
          quantity: true,
          unitPrice: true,
          subtotal: true,
          productName: true,
          variantId: true,
          variantSku: true,
          variantColor: true,
          variantSize: true,
          product: { select: { id: true, name: true } },
        },
      },
    },
  },
  createdBy: { select: { id: true, name: true, email: true } },
  approvedBy: { select: { id: true, name: true, email: true } },
  rejectedBy: { select: { id: true, name: true, email: true } },
  completedBy: { select: { id: true, name: true, email: true } },
} satisfies Prisma.OrderReturnInclude;

@Injectable()
export class GetOrderReturnService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(returnId: string): Promise<OrderReturnResponseDto> {
    const orderReturn = await this.prisma.orderReturn.findUnique({
      where: { id: returnId },
      include: orderReturnInclude,
    });

    if (!orderReturn) throw new NotFoundException('Order return not found');

    const order = orderReturn.order;
    return {
      id: orderReturn.id,
      returnNo: orderReturn.returnNo,
      status: orderReturn.status,
      reason: orderReturn.reason,
      rejectionReason: orderReturn.rejectionReason,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        subtotal: order.subtotal.toString(),
        discount: order.discount.toString(),
        promoDiscount: order.promoDiscount.toString(),
        shippingFee: order.shippingFee.toString(),
        discountCode: order.discountCode,
        tax: order.tax.toString(),
        total: order.total.toString(),
        shippingRecipientName: order.shippingRecipientName,
        shippingPhone: order.shippingPhone,
        shippingAddressLine: order.shippingAddressLine,
        shippingArea: order.shippingArea,
        shippingDistrictCity: order.shippingDistrictCity,
        shippingPostalCode: order.shippingPostalCode,
        shippingCountry: order.shippingCountry,
        customer: order.customer,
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
          originalPaymentId: payment.originalPaymentId,
          createdAt: payment.createdAt,
        })),
        items: order.orderItems.map((item) => ({
          id: item.id,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toString(),
          subtotal: item.subtotal.toString(),
          productName: item.productName,
          variantSku: item.variantSku,
          variantColor: item.variantColor,
          variantSize: item.variantSize,
        })),
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      },
      items: orderReturn.items.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        reason: item.reason,
        orderItemId: item.orderItemId,
        orderItem: {
          ...item.orderItem,
          unitPrice: item.orderItem.unitPrice.toString(),
          subtotal: item.orderItem.subtotal.toString(),
        },
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      })),
      createdBy: orderReturn.createdBy,
      approvedBy: orderReturn.approvedBy,
      approvedAt: orderReturn.approvedAt,
      rejectedBy: orderReturn.rejectedBy,
      rejectedAt: orderReturn.rejectedAt,
      completedBy: orderReturn.completedBy,
      completedAt: orderReturn.completedAt,
      createdAt: orderReturn.createdAt,
      updatedAt: orderReturn.updatedAt,
    };
  }
}
