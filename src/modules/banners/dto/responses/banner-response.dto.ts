import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import {
  BannerMediaType,
  BannerPosition,
  BannerType,
} from '../../../../infrastructure/database/generated/prisma/client.js';

export class BannerResponseDto {
  @ApiProperty()
  id!: string;

  @ApiPropertyOptional({ example: 'Summer Sale' })
  title!: string | null;

  @ApiProperty({ enum: BannerMediaType })
  mediaType!: BannerMediaType;

  @ApiPropertyOptional({ nullable: true })
  imageUrl!: string | null;

  @ApiPropertyOptional({ nullable: true })
  imagePublicId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  mobileImageUrl!: string | null;

  @ApiPropertyOptional({ nullable: true })
  mobileImagePublicId!: string | null;

  @ApiPropertyOptional({ nullable: true })
  videoUrl!: string | null;

  @ApiPropertyOptional({ nullable: true })
  videoPublicId!: string | null;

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

  @ApiProperty()
  isActive!: boolean;

  @ApiPropertyOptional()
  startAt!: Date | null;

  @ApiPropertyOptional()
  endAt!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  createdById!: string | null;

  @ApiPropertyOptional({ nullable: true })
  updatedById!: string | null;

  @ApiPropertyOptional({ type: () => BannerActorResponseDto, nullable: true })
  createdBy!: BannerActorResponseDto | null;

  @ApiPropertyOptional({ type: () => BannerActorResponseDto, nullable: true })
  updatedBy!: BannerActorResponseDto | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class BannerActorResponseDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;
}
