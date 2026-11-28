import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Customer-selected checkout options; all prices and totals are server-owned. */
export class CreateCheckoutDto {
  @ApiProperty({ example: 'uuid-of-customer-address' })
  @IsUUID()
  shippingAddressId!: string;

  @ApiProperty({ enum: ['CASH', 'CARD'], example: 'CARD' })
  @IsString()
  @Matches(/^(CASH|CARD)$/)
  paymentMethod!: 'CASH' | 'CARD';

  @ApiPropertyOptional({ example: 'WELCOME10' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z0-9_-]{3,50}$/)
  discountCode?: string;
}
