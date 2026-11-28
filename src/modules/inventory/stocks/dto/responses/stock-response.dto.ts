import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationMetaDto } from '../../../../../common/dto/responses/pagination-meta.dto.js';

export class StockResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() productId!: string;
  @ApiPropertyOptional({ nullable: true }) variantId!: string | null;
  @ApiProperty() quantity!: number;
  @ApiPropertyOptional({ nullable: true }) sku!: string | null;
  @ApiPropertyOptional({ type: 'array', items: { type: 'object' } })
  variantOptions?: { name: string; value: string }[];
  @ApiProperty() productName!: string;
  @ApiPropertyOptional({ nullable: true }) productImage!: string | null;
  @ApiProperty() updatedAt!: Date;
}

export class StockListResponseDto {
  @ApiProperty({ type: [StockResponseDto] }) data!: StockResponseDto[];
  @ApiProperty({ type: PaginationMetaDto }) meta!: PaginationMetaDto;
}
