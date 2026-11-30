import { BadRequestException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
  BannerMediaType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { CloudinaryService } from '../../../infrastructure/storage/cloudinary/services/cloudinary.service.js';

import { CreateBannerDto } from '../dto/requests/create-banner.dto.js';
import { BannerResponseDto } from '../dto/responses/banner-response.dto.js';
import {
  bannerWithUsers,
  toBannerResponse,
} from '../dto/responses/banner-response.mapper.js';

@Injectable()
export class CreateBannerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly createActivityLogService: CreateActivityLogService,
  ) {}

  async execute(
    userId: string,
    createBannerDto: CreateBannerDto,
  ): Promise<BannerResponseDto> {
    const {
      title,
      imageUrl,
      imagePublicId,
      mobileImageUrl,
      mobileImagePublicId,
      videoUrl,
      videoPublicId,
      type,
      position,
      link,
      openInNewTab,
      sortOrder,
      isActive,
      startAt,
      endAt,
    } = createBannerDto;
    const mediaType = createBannerDto.mediaType ?? BannerMediaType.IMAGE;

    this.validateMedia(mediaType, {
      imageUrl,
      imagePublicId,
      mobileImageUrl,
      mobileImagePublicId,
      videoUrl,
      videoPublicId,
    });
    if (startAt && endAt && startAt > endAt) {
      throw new BadRequestException('End date must be after start date');
    }

    try {
      const banner = await this.prisma.$transaction(async (tx) => {
        const created = await tx.banner.create({
          data: {
            mediaType,
            imageUrl: mediaType === BannerMediaType.IMAGE ? imageUrl : null,
            imagePublicId:
              mediaType === BannerMediaType.IMAGE ? imagePublicId : null,
            mobileImageUrl:
              mediaType === BannerMediaType.IMAGE
                ? (mobileImageUrl ?? null)
                : null,
            mobileImagePublicId:
              mediaType === BannerMediaType.IMAGE
                ? (mobileImagePublicId ?? null)
                : null,
            videoUrl: mediaType === BannerMediaType.VIDEO ? videoUrl : null,
            videoPublicId:
              mediaType === BannerMediaType.VIDEO
                ? (videoPublicId ?? null)
                : null,
            type,
            position,
            createdById: userId,
            updatedById: userId,
            ...(title !== undefined && { title: title.trim() || null }),
            ...(link !== undefined && { link: link.trim() || null }),
            ...(openInNewTab !== undefined && { openInNewTab }),
            ...(sortOrder !== undefined && { sortOrder }),
            ...(isActive !== undefined && { isActive }),
            ...(startAt !== undefined && { startAt }),
            ...(endAt !== undefined && { endAt }),
          },
          include: bannerWithUsers,
        });

        await this.createActivityLogService.execute(
          {
            type: ActivityType.CREATE,
            module: ActivityModule.OTHER,
            action: 'CREATE_BANNER',
            entityType: 'Banner',
            entityId: created.id,
            userId,
            newValue: {
              title: created.title,
              mediaType: created.mediaType,
              imagePublicId: created.imagePublicId,
              mobileImagePublicId: created.mobileImagePublicId,
              videoPublicId: created.videoPublicId,
              type: created.type,
              position: created.position,
              isActive: created.isActive,
              sortOrder: created.sortOrder,
              startAt: created.startAt,
              endAt: created.endAt,
            },
          },
          tx,
        );
        return created;
      });

      return toBannerResponse(banner);
    } catch (error) {
      // Remove the uploaded asset if persisting the banner fails.
      if (mediaType === BannerMediaType.VIDEO && videoPublicId) {
        await Promise.allSettled([
          this.cloudinaryService.delete(videoPublicId, 'video'),
        ]);
      } else {
        const publicIds = [imagePublicId, mobileImagePublicId].filter(
          (publicId): publicId is string => Boolean(publicId),
        );
        await Promise.allSettled(
          publicIds.map((publicId) => this.cloudinaryService.delete(publicId)),
        );
      }
      throw error;
    }
  }

  private validateMedia(
    mediaType: BannerMediaType,
    media: {
      imageUrl?: string | null;
      imagePublicId?: string | null;
      mobileImageUrl?: string | null;
      mobileImagePublicId?: string | null;
      videoUrl?: string | null;
      videoPublicId?: string | null;
    },
  ): void {
    if (mediaType === BannerMediaType.IMAGE) {
      if (!media.imageUrl || !media.imagePublicId) {
        throw new BadRequestException(
          'A desktop image and its Cloudinary ID are required',
        );
      }
      if (
        Boolean(media.mobileImageUrl) !== Boolean(media.mobileImagePublicId)
      ) {
        throw new BadRequestException(
          'Mobile image URL and public ID must be provided together',
        );
      }
      if (media.videoUrl || media.videoPublicId) {
        throw new BadRequestException(
          'Video fields are not allowed for image banners',
        );
      }
      return;
    }

    if (!media.videoUrl) {
      throw new BadRequestException(
        'A video URL is required for video banners',
      );
    }
    if (
      media.imageUrl ||
      media.imagePublicId ||
      media.mobileImageUrl ||
      media.mobileImagePublicId
    ) {
      throw new BadRequestException(
        'Image fields are not allowed for video banners',
      );
    }
  }
}
