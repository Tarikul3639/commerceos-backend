import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProductMediaType } from '../../../../../infrastructure/database/generated/prisma/enums.js';

class ProductImageItemDto {
  @ApiPropertyOptional({
    enum: [ProductMediaType.IMAGE, ProductMediaType.VIDEO],
    default: ProductMediaType.IMAGE,
  })
  @IsIn([ProductMediaType.IMAGE, ProductMediaType.VIDEO])
  mediaType: ProductMediaType = ProductMediaType.IMAGE;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  })
  @ValidateIf(
    (item: ProductImageItemDto) => item.mediaType === ProductMediaType.IMAGE,
  )
  @IsString()
  @IsNotEmpty()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  imageUrl?: string;

  @ApiPropertyOptional({ example: 'products/sample-image' })
  @ValidateIf(
    (item: ProductImageItemDto) => item.mediaType === ProductMediaType.IMAGE,
  )
  @IsString()
  @IsNotEmpty()
  publicId?: string;

  @ApiPropertyOptional({
    example: 'https://www.youtube.com/watch?v=VIDEO_ID',
    description:
      'Direct MP4/WebM URL or public YouTube, Facebook, or TikTok video URL',
  })
  @ValidateIf(
    (item: ProductImageItemDto) => item.mediaType === ProductMediaType.VIDEO,
  )
  @IsString()
  @IsNotEmpty()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  videoUrl?: string;

  @ApiPropertyOptional({ example: 'products/sample-video' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  videoPublicId?: string;

  @ApiProperty({ example: 0, minimum: 0, description: 'Media display order' })
  @IsInt()
  @Min(0)
  sortOrder!: number;
}

export class AddProductImageDto {
  @ApiProperty({ type: [ProductImageItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ProductImageItemDto)
  images!: ProductImageItemDto[];
}
