import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { OrderResponseDto } from '../dto/responses/order-response.dto.js';

export const ORDER_RESPONSE_INCLUDE = {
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
    include: {
      product: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{
  include: typeof ORDER_RESPONSE_INCLUDE;
}>;

export function mapOrderResponse(order: OrderWithRelations): OrderResponseDto {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    subtotal: order.subtotal.toString(),
    discount: order.discount.toString(),
    promoDiscount: order.promoDiscount.toString(),
    shippingFee: order.shippingFee.toString(),
    discountCode: order.discountCode,
    tax: order.tax.toString(),
    total: order.total.toString(),
    paymentStatus: order.paymentStatus,
    status: order.status,
    cancellationReason: order.cancellationReason,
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
      originalPaymentId: payment.originalPaymentId,
      createdAt: payment.createdAt,
    })),
    items: order.orderItems.map((item) => ({
      id: item.id,
      quantity: item.quantity,
      productName: item.productName,
      discountAllocated: item.discountAllocated.toString(),
      unitPrice: item.unitPrice.toString(),
      subtotal: item.subtotal.toString(),
      productId: item.productId,
      product: { id: item.product.id, name: item.productName },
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
