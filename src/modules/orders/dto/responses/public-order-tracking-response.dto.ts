import type {
  OrderStatus,
  PaymentStatus,
} from '../../../../infrastructure/database/generated/prisma/client.js';

export class PublicOrderTrackingItemDto {
  productName!: string;
  quantity!: number;
  variantColor!: string | null;
  variantSize!: string | null;
}

export class PublicOrderTrackingResponseDto {
  orderNumber!: string;
  status!: OrderStatus;
  paymentStatus!: PaymentStatus;
  total!: string;
  items!: PublicOrderTrackingItemDto[];
  createdAt!: Date;
  updatedAt!: Date;
}
