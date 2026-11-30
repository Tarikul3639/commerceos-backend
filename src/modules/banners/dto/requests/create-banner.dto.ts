import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import {
  BannerMediaType,
  BannerPosition,
  BannerType,
} from '../../../../infrastructure/database/generated/prisma/client.js';

export class CreateBannerDto {
  @ApiPropertyOptional({ example: 'Summer Sale' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional({
    enum: BannerMediaType,
    default: BannerMediaType.IMAGE,
  })
  @IsOptional()
  @IsEnum(BannerMediaType)
  mediaType?: BannerMediaType;

  @ApiPropertyOptional({ example: 'https://example.com/banner-desktop.jpg' })
  @IsOptional()
  @IsString()
  @IsUrl()
  imageUrl?: string | null;

  @ApiPropertyOptional({ example: 'banners/summer-sale-desktop' })
  @IsOptional()
  @IsString()
  imagePublicId?: string | null;

  @ApiPropertyOptional({ example: 'https://example.com/banner-mobile.jpg' })
  @IsOptional()
  @IsString()
  @IsUrl()
  mobileImageUrl?: string | null;

  @ApiPropertyOptional({ example: 'banners/summer-sale-mobile' })
  @IsOptional()
  @IsString()
  mobileImagePublicId?: string | null;

  @ApiPropertyOptional({ example: 'https://www.youtube.com/watch?v=VIDEO_ID' })
  @IsOptional()
  @IsString()
  @IsUrl()
  videoUrl?: string | null;

  @ApiPropertyOptional({ example: 'banners/campaign-video' })
  @IsOptional()
  @IsString()
  videoPublicId?: string | null;

  @ApiProperty({ enum: BannerType })
  @IsEnum(BannerType)
  type!: BannerType;

  @ApiProperty({ enum: BannerPosition })
  @IsEnum(BannerPosition)
  position!: BannerPosition;

  @ApiPropertyOptional({ example: '/collections/summer' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  link?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  openInNewTab?: boolean;

  @ApiPropertyOptional({ example: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: '2026-09-15T00:00:00.000Z' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startAt?: Date;

  @ApiPropertyOptional({ example: '2026-09-30T23:59:59.000Z' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endAt?: Date;
}
