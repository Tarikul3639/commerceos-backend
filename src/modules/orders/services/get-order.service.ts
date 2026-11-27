import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { OrderResponseDto } from '../dto/responses/order-response.dto.js';

@Injectable()
export class GetOrderService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(orderId: string): Promise<OrderResponseDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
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
    });

    if (!order) throw new NotFoundException('Order not found');

    return {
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
    };
  }
}
