import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import {
  BannerMediaType,
  BannerPosition,
  BannerType,
} from '../../../../infrastructure/database/generated/prisma/client.js';

/** Public media and destination fields required by storefront placements. */
export class StorefrontBannerItemResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: BannerMediaType })
  mediaType!: BannerMediaType;

  @ApiPropertyOptional({ nullable: true })
  imageUrl!: string | null;

  @ApiPropertyOptional({ nullable: true })
  mobileImageUrl!: string | null;

  @ApiPropertyOptional({ nullable: true })
  videoUrl!: string | null;

  @ApiProperty({ enum: BannerType })
  type!: BannerType;

  @ApiProperty({ enum: BannerPosition })
  position!: BannerPosition;

  @ApiPropertyOptional({ nullable: true })
  link!: string | null;

  @ApiProperty()
  openInNewTab!: boolean;

  @ApiProperty()
  sortOrder!: number;
}

/** One storefront placement with its ordered banner items. */
export class StorefrontBannerResponseDto {
  @ApiProperty({ enum: BannerPosition })
  position!: BannerPosition;

  @ApiProperty({ type: [StorefrontBannerItemResponseDto] })
  banners!: StorefrontBannerItemResponseDto[];
}
