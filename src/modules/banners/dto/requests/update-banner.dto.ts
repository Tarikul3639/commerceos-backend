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
import { ApiPropertyOptional } from '@nestjs/swagger';

import {
  BannerMediaType,
  BannerPosition,
  BannerType,
} from '../../../../infrastructure/database/generated/prisma/client.js';

export class UpdateBannerDto {
  @ApiPropertyOptional({ example: 'Summer Sale' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string | null;

  @ApiPropertyOptional({ enum: BannerMediaType })
  @IsOptional()
  @IsEnum(BannerMediaType)
  mediaType?: BannerMediaType;

  @ApiPropertyOptional({
    example: 'https://example.com/banner-desktop.jpg',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsUrl()
  imageUrl?: string | null;

  @ApiPropertyOptional({
    example: 'banners/summer-sale-desktop',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  imagePublicId?: string | null;

  @ApiPropertyOptional({
    example: 'https://example.com/banner-mobile.jpg',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsUrl()
  mobileImageUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  mobileImagePublicId?: string | null;

  @ApiPropertyOptional({
    example: 'https://www.youtube.com/watch?v=VIDEO_ID',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @IsUrl()
  videoUrl?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  videoPublicId?: string | null;

  @ApiPropertyOptional({ enum: BannerType })
  @IsOptional()
  @IsEnum(BannerType)
  type?: BannerType;

  @ApiPropertyOptional({ enum: BannerPosition })
  @IsOptional()
  @IsEnum(BannerPosition)
  position?: BannerPosition;

  @ApiPropertyOptional({ example: '/collections/summer' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  link?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  openInNewTab?: boolean;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: '2026-09-15T00:00:00.000Z', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  startAt?: Date | null;

  @ApiPropertyOptional({ example: '2026-09-30T23:59:59.000Z', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endAt?: Date | null;
}
