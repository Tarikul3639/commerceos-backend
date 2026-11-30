import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductMediaType } from '../../../../../infrastructure/database/generated/prisma/enums.js';

export class ProductImageResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ['IMAGE', 'VIDEO'] }) mediaType!: ProductMediaType;
  @ApiPropertyOptional({ nullable: true }) imageUrl!: string | null;
  @ApiPropertyOptional({ nullable: true }) publicId!: string | null;
  @ApiPropertyOptional({ nullable: true }) videoUrl!: string | null;
  @ApiPropertyOptional({ nullable: true }) videoPublicId!: string | null;
  @ApiProperty() sortOrder!: number;
  @ApiProperty() productId!: string;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}
