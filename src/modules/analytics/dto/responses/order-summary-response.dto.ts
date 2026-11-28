import { ApiProperty } from '@nestjs/swagger';

export class OrderSummaryResponseDto {
  @ApiProperty({ example: 125 })
  totalOrders!: number;

  @ApiProperty({ example: '850000' })
  totalOrderValue!: string;

  @ApiProperty({ example: '6800' })
  averageOrderValue!: string;

  @ApiProperty({ example: 84 })
  deliveredOrders!: number;

  @ApiProperty({ example: 6 })
  cancelledOrders!: number;

  @ApiProperty({ example: 12.5 })
  orderGrowth!: number;
}
