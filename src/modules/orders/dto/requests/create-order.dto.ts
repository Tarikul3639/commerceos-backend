import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsPositive,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateOrderItemDto {
  @ApiProperty({ example: 'cmabc123product' })
  @IsString()
  @IsNotEmpty()
  productId!: string;

  @ApiPropertyOptional({ example: 'cmabc123variant', nullable: true })
  @IsOptional()
  @IsString()
  variantId?: string | null;

  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt()
  @IsPositive()
  quantity!: number;
}

export class CreateOrderDto {
  @ApiProperty({ example: 'cmabc123customer' })
  @IsString()
  @IsNotEmpty()
  customerId!: string;

  @ApiPropertyOptional({
    example: 'cmabc123reservation',
    description: 'Active stock reservation created for this checkout.',
  })
  @IsOptional()
  @IsString()
  reservationId?: string;

  @ApiPropertyOptional({
    example: 'WELCOME10',
    description:
      'Optional promo code. Discount amount is always calculated by the backend.',
  })
  @IsOptional()
  @IsString()
  promoCode?: string;

  @ApiPropertyOptional({ example: '50.00', default: '0' })
  @IsOptional()
  @IsString()
  tax?: string;

  @ApiPropertyOptional({ example: 'customer-address-uuid' })
  @IsOptional()
  @IsString()
  shippingAddressId?: string;

  @ApiProperty({ type: [CreateOrderItemDto], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];
}
