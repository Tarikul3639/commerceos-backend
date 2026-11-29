import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PaymentGatewayMode,
  PaymentProvider,
} from '../../../../infrastructure/database/generated/prisma/enums.js';

export type GatewayBalanceStatus =
  'CONNECTED' | 'DISABLED' | 'UNSUPPORTED' | 'ERROR';

export class GatewayBalanceCurrencyDto {
  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({ example: '125.50' })
  availableAmount!: string;

  @ApiProperty({ example: '25.00' })
  pendingAmount!: string;
}

export class GatewayBalanceResponseDto {
  @ApiProperty()
  gatewayId!: string;

  @ApiProperty({ enum: PaymentProvider })
  provider!: PaymentProvider;

  @ApiProperty()
  displayName!: string;

  @ApiProperty()
  isEnabled!: boolean;

  @ApiProperty({ enum: PaymentGatewayMode })
  mode!: PaymentGatewayMode;

  @ApiProperty({ enum: ['CONNECTED', 'DISABLED', 'UNSUPPORTED', 'ERROR'] })
  status!: GatewayBalanceStatus;

  @ApiProperty({ type: [GatewayBalanceCurrencyDto] })
  currencies!: GatewayBalanceCurrencyDto[];

  @ApiPropertyOptional({ nullable: true })
  lastSyncedAt!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  livemode?: boolean;

  @ApiPropertyOptional({ nullable: true })
  message?: string;
}

export class GatewayBalanceHistoryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'USD' })
  currency!: string;

  @ApiProperty({ example: '125.50' })
  availableAmount!: string;

  @ApiProperty({ example: '25.00' })
  pendingAmount!: string;

  @ApiProperty()
  fetchedAt!: Date;
}

export class GatewayBalanceDetailsResponseDto extends GatewayBalanceResponseDto {
  @ApiProperty({ type: [GatewayBalanceHistoryDto] })
  history!: GatewayBalanceHistoryDto[];
}
