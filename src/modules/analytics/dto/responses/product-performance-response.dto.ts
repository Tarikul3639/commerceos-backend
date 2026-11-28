import { ApiProperty } from '@nestjs/swagger';

export class ProductPerformanceItemDto {
  @ApiProperty() productId!: string;
  @ApiProperty() productName!: string;
  @ApiProperty({ nullable: true }) productImage!: string | null;
  @ApiProperty() wishlistUsers!: number;
  @ApiProperty() cartUsers!: number;
  @ApiProperty() cartQuantity!: number;
  @ApiProperty() orderedUsers!: number;
  @ApiProperty() orderedQuantity!: number;
  @ApiProperty() orderAmount!: string;
}

export class ProductPerformanceResponseDto {
  @ApiProperty({ type: [ProductPerformanceItemDto] })
  items!: ProductPerformanceItemDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
}
