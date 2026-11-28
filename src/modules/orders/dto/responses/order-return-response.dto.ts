import { ApiProperty } from '@nestjs/swagger';

export class OrderReturnItemResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() quantity!: number;
  @ApiProperty({ nullable: true }) reason!: string | null;
  @ApiProperty() orderItemId!: string;
  @ApiProperty()
  orderItem!: {
    id: string;
    quantity: number;
    unitPrice?: unknown;
    subtotal?: unknown;
    productName?: string;
    variantId: string | null;
    variantSku?: string | null;
    variantColor?: string | null;
    variantSize?: string | null;
    product: { id: string; name: string };
  };
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

export class OrderReturnUserResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() email!: string;
}

export class OrderReturnPaymentResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() amount!: string;
  @ApiProperty() currency!: string;
  @ApiProperty() method!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() status!: string;
  @ApiProperty() type!: string;
  @ApiProperty({ nullable: true }) transactionId!: string | null;
  @ApiProperty({ nullable: true }) notes!: string | null;
  @ApiProperty({ nullable: true }) originalPaymentId!: string | null;
  @ApiProperty() createdAt!: Date;
}

export class OrderReturnOriginalOrderItemResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() quantity!: number;
  @ApiProperty() unitPrice!: string;
  @ApiProperty() subtotal!: string;
  @ApiProperty() productName!: string;
  @ApiProperty({ nullable: true }) variantSku!: string | null;
  @ApiProperty({ nullable: true }) variantColor!: string | null;
  @ApiProperty({ nullable: true }) variantSize!: string | null;
}

export class OrderReturnOrderResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() orderNumber!: string;
  @ApiProperty({ required: false }) status?: string;
  @ApiProperty({ required: false }) paymentStatus?: string;
  @ApiProperty({ required: false }) subtotal?: string;
  @ApiProperty({ required: false }) discount?: string;
  @ApiProperty({ required: false }) promoDiscount?: string;
  @ApiProperty({ required: false }) shippingFee?: string;
  @ApiProperty({ nullable: true, required: false }) discountCode?:
    string | null;
  @ApiProperty({ required: false }) tax?: string;
  @ApiProperty({ required: false }) total?: string;
  @ApiProperty({ nullable: true, required: false }) shippingRecipientName?:
    string | null;
  @ApiProperty({ nullable: true, required: false }) shippingPhone?:
    string | null;
  @ApiProperty({ nullable: true, required: false }) shippingAddressLine?:
    string | null;
  @ApiProperty({ nullable: true, required: false }) shippingArea?:
    string | null;
  @ApiProperty({ nullable: true, required: false }) shippingDistrictCity?:
    string | null;
  @ApiProperty({ nullable: true, required: false }) shippingPostalCode?:
    string | null;
  @ApiProperty({ nullable: true, required: false }) shippingCountry?:
    string | null;
  @ApiProperty()
  customer!: {
    id: string;
    name: string;
    email?: string;
    phone?: string | null;
  };
  @ApiProperty({ type: [OrderReturnPaymentResponseDto], required: false })
  payments?: OrderReturnPaymentResponseDto[];
  @ApiProperty({
    type: [OrderReturnOriginalOrderItemResponseDto],
    required: false,
  })
  items?: OrderReturnOriginalOrderItemResponseDto[];
  @ApiProperty({ required: false }) createdAt?: Date;
  @ApiProperty({ required: false }) updatedAt?: Date;
}

export class OrderReturnResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'RET-20260914-0001' }) returnNo!: string;
  @ApiProperty({ example: 'PENDING' }) status!: string;
  @ApiProperty({ nullable: true }) reason!: string | null;
  @ApiProperty({ nullable: true }) rejectionReason!: string | null;
  @ApiProperty() order!: OrderReturnOrderResponseDto;
  @ApiProperty({ type: [OrderReturnItemResponseDto] })
  items!: OrderReturnItemResponseDto[];
  @ApiProperty() createdBy!: OrderReturnUserResponseDto;
  @ApiProperty({ nullable: true })
  approvedBy!: OrderReturnUserResponseDto | null;
  @ApiProperty({ nullable: true }) approvedAt!: Date | null;
  @ApiProperty({ nullable: true })
  rejectedBy!: OrderReturnUserResponseDto | null;
  @ApiProperty({ nullable: true }) rejectedAt!: Date | null;
  @ApiProperty({ nullable: true })
  completedBy!: OrderReturnUserResponseDto | null;
  @ApiProperty({ nullable: true }) completedAt!: Date | null;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}
