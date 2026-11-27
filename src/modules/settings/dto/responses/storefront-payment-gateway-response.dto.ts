import { ApiProperty } from '@nestjs/swagger';
import { PaymentProvider } from '../../../../infrastructure/database/generated/prisma/enums.js';

export class StorefrontPaymentGatewayResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: PaymentProvider })
  provider!: PaymentProvider;

  @ApiProperty()
  displayName!: string;
}
