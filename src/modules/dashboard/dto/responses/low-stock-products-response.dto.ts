import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LowStockProductItemDto {
  @ApiPropertyOptional({ nullable: true }) variantId!: string | null;
  @ApiPropertyOptional({ nullable: true }) sku!: string | null;
  @ApiProperty() productId!: string;
  @ApiProperty() productName!: string;
  @ApiPropertyOptional({ nullable: true }) productImage?: string | null;
  @ApiProperty() quantity!: number;
}
