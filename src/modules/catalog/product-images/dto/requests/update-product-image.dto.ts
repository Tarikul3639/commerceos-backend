import { ApiPropertyOptional } from '@nestjs/swagger';
import { ProductMediaType } from '../../../../../infrastructure/database/generated/prisma/enums.js';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Min,
} from 'class-validator';

export class UpdateProductImageDto {
  @ApiPropertyOptional({
    enum: [ProductMediaType.IMAGE, ProductMediaType.VIDEO],
  })
  @IsOptional()
  @IsIn([ProductMediaType.IMAGE, ProductMediaType.VIDEO])
  mediaType?: ProductMediaType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  imageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  publicId?: string;

  @ApiPropertyOptional({
    description:
      'Direct MP4/WebM URL or public YouTube, Facebook, or TikTok video URL',
  })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  videoUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  videoPublicId?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
