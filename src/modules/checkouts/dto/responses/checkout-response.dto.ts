import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CheckoutStatus,
  PaymentMethod,
  PaymentProvider,
} from '../../../../infrastructure/database/generated/prisma/enums.js';

export class CheckoutResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: CheckoutStatus })
  status!: CheckoutStatus;

  @ApiProperty({ enum: PaymentMethod })
  paymentMethod!: PaymentMethod;

  @ApiProperty({ enum: PaymentProvider })
  paymentProvider!: PaymentProvider;

  @ApiProperty()
  total!: string;

  @ApiProperty()
  currency!: string;

  @ApiPropertyOptional()
  checkoutUrl?: string;

  @ApiPropertyOptional()
  orderId?: string;

  @ApiProperty()
  expiresAt!: Date;
}
