import type {
  OrderStatus,
  PaymentStatus,
} from '../../../../infrastructure/database/generated/prisma/client.js';

export class CustomerOrderItemResponseDto {
  id!: string;
  quantity!: number;
  productName!: string;
  discountAllocated!: string;
  unitPrice!: string;
  subtotal!: string;
  productId!: string;
  product!: { id: string; name: string; imageUrl: string | null };
  variantId!: string | null;
  variantSku!: string | null;
  variantColor!: string | null;
  variantSize!: string | null;
  createdAt!: Date;
  updatedAt!: Date;
}

export class CustomerOrderResponseDto {
  id!: string;
  orderNumber!: string;
  subtotal!: string;
  discount!: string;
  promoDiscount!: string;
  shippingFee!: string;
  tax!: string;
  total!: string;
  paymentStatus!: PaymentStatus;
  status!: OrderStatus;
  cancellationReason!: string | null;
  items!: CustomerOrderItemResponseDto[];
  createdAt!: Date;
  updatedAt!: Date;
}
