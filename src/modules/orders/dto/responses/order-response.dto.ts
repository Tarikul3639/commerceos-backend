import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrderItemResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() quantity!: number;
  @ApiProperty() productName!: string;
  @ApiProperty() discountAllocated!: string;
  @ApiProperty() unitPrice!: string;
  @ApiProperty() subtotal!: string;
  @ApiProperty() productId!: string;
  @ApiProperty({
    type: 'object',
    properties: { id: { type: 'string' }, name: { type: 'string' } },
  })
  product!: { id: string; name: string };
  @ApiPropertyOptional({ nullable: true }) variantId!: string | null;
  @ApiPropertyOptional({ nullable: true }) variantSku!: string | null;
  @ApiPropertyOptional({ nullable: true }) variantColor!: string | null;
  @ApiPropertyOptional({ nullable: true }) variantSize!: string | null;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}

export class OrderCustomerAddressResponseDto {
  @ApiProperty() label!: string;
  @ApiProperty() recipientName!: string;
  @ApiProperty() phone!: string;
  @ApiProperty() addressLine!: string;
  @ApiPropertyOptional({ nullable: true }) area!: string | null;
  @ApiProperty() districtCity!: string;
  @ApiPropertyOptional({ nullable: true }) postalCode!: string | null;
  @ApiProperty() country!: string;
  @ApiProperty() isDefault!: boolean;
}

export class OrderCustomerResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() email!: string;
  @ApiPropertyOptional({ nullable: true }) phone!: string | null;
  @ApiProperty({ type: [OrderCustomerAddressResponseDto] })
  addresses!: OrderCustomerAddressResponseDto[];
}

export class OrderUserResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() email!: string;
}

export class OrderPaymentResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() amount!: string;
  @ApiProperty() currency!: string;
  @ApiProperty() method!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() status!: string;
  @ApiProperty() type!: string;
  @ApiPropertyOptional({ nullable: true }) transactionId!: string | null;
  @ApiPropertyOptional({ nullable: true }) notes!: string | null;
  @ApiPropertyOptional({ nullable: true }) originalPaymentId!: string | null;
  @ApiProperty() createdAt!: Date;
}

export class OrderResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 'ORD-20261127-000001' }) orderNumber!: string;
  @ApiProperty() subtotal!: string;
  @ApiProperty() discount!: string;
  @ApiProperty() shippingFee!: string;
  @ApiProperty() promoDiscount!: string;
  @ApiPropertyOptional({ nullable: true }) discountCode!: string | null;
  @ApiProperty() tax!: string;
  @ApiProperty() total!: string;
  @ApiProperty() paymentStatus!: string;
  @ApiProperty() status!: string;
  @ApiPropertyOptional({ nullable: true })
  cancellationReason!: string | null;
  @ApiPropertyOptional({ nullable: true }) shippingRecipientName!:
    string | null;
  @ApiPropertyOptional({ nullable: true }) shippingPhone!: string | null;
  @ApiPropertyOptional({ nullable: true }) shippingAddressLine!: string | null;
  @ApiPropertyOptional({ nullable: true }) shippingArea!: string | null;
  @ApiPropertyOptional({ nullable: true }) shippingDistrictCity!: string | null;
  @ApiPropertyOptional({ nullable: true }) shippingPostalCode!: string | null;
  @ApiPropertyOptional({ nullable: true }) shippingCountry!: string | null;
  @ApiProperty({ type: OrderCustomerResponseDto })
  customer!: OrderCustomerResponseDto;
  @ApiPropertyOptional({ type: OrderUserResponseDto, nullable: true })
  user!: OrderUserResponseDto | null;
  @ApiProperty({ type: [OrderItemResponseDto] }) items!: OrderItemResponseDto[];
  @ApiProperty({ type: [OrderPaymentResponseDto] })
  payments!: OrderPaymentResponseDto[];
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}
