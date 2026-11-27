import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';
import {
  PaymentMethod,
  PaymentProvider,
} from '../../../../infrastructure/database/generated/prisma/enums.js';

export class CreatePaymentDto {
  @ApiProperty({ example: '2f0a2d50-ef62-4d63-b5bd-4e3c8b7a8dd0' })
  @IsUUID()
  orderId!: string;

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @ApiPropertyOptional({
    enum: PaymentProvider,
    description: 'Selected enabled gateway. Omit for cash on delivery.',
  })
  @IsOptional()
  @IsEnum(PaymentProvider)
  provider?: PaymentProvider;

  @ApiProperty({ example: '1500.00' })
  @IsNumberString()
  amount!: string;

  @ApiPropertyOptional({
    example: '2f0a2d50-ef62-4d63-b5bd-4e3c8b7a8dd0',
    description: 'Active stock reservation associated with this checkout.',
  })
  @IsOptional()
  @IsString()
  reservationId?: string;

  @ApiPropertyOptional({ example: 'checkout-2f0a2d50' })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  idempotencyKey?: string;
}
