import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
  BannerMediaType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { CloudinaryService } from '../../../infrastructure/storage/cloudinary/services/cloudinary.service.js';

import { UpdateBannerDto } from '../dto/requests/update-banner.dto.js';
import { BannerResponseDto } from '../dto/responses/banner-response.dto.js';
import {
  bannerWithUsers,
  toBannerResponse,
} from '../dto/responses/banner-response.mapper.js';

@Injectable()
export class UpdateBannerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly createActivityLogService: CreateActivityLogService,
  ) {}

  async execute(
    bannerId: string,
    userId: string,
    updateBannerDto: UpdateBannerDto,
  ): Promise<BannerResponseDto> {
    const existingBanner = await this.prisma.banner.findUnique({
      where: { id: bannerId },
    });
    if (!existingBanner) {
      throw new NotFoundException('Banner not found');
    }

    const {
      title,
      mediaType,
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
    } = updateBannerDto;

    const nextMediaType = mediaType ?? existingBanner.mediaType;
    const nextMedia = {
      imageUrl: imageUrl === undefined ? existingBanner.imageUrl : imageUrl,
      imagePublicId:
        imagePublicId === undefined
          ? existingBanner.imagePublicId
          : imagePublicId,
      mobileImageUrl:
        mobileImageUrl === undefined
          ? existingBanner.mobileImageUrl
          : mobileImageUrl,
      mobileImagePublicId:
        mobileImagePublicId === undefined
          ? existingBanner.mobileImagePublicId
          : mobileImagePublicId,
      videoUrl: videoUrl === undefined ? existingBanner.videoUrl : videoUrl,
      videoPublicId:
        videoPublicId === undefined
          ? existingBanner.videoPublicId
          : videoPublicId,
    };
    this.validateMedia(nextMediaType, nextMedia);

    const nextStartAt =
      startAt === undefined ? existingBanner.startAt : startAt;
    const nextEndAt = endAt === undefined ? existingBanner.endAt : endAt;
    if (nextStartAt && nextEndAt && nextStartAt > nextEndAt) {
      throw new BadRequestException('End date must be after start date');
    }

    const retainedImageIds = new Set(
      nextMediaType === BannerMediaType.IMAGE
        ? [nextMedia.imagePublicId, nextMedia.mobileImagePublicId].filter(
            (id): id is string => Boolean(id),
          )
        : [],
    );
    const removedImageIds = [
      existingBanner.imagePublicId,
      existingBanner.mobileImagePublicId,
    ].filter((id): id is string => Boolean(id) && !retainedImageIds.has(id!));
    const keepVideo =
      nextMediaType === BannerMediaType.VIDEO &&
      nextMedia.videoPublicId === existingBanner.videoPublicId;
    const removeVideo = existingBanner.videoPublicId && !keepVideo;

    const banner = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.banner.update({
        where: { id: bannerId },
        data: {
          updatedById: userId,
          ...(title !== undefined && { title: title?.trim() || null }),
          mediaType: nextMediaType,
          imageUrl:
            nextMediaType === BannerMediaType.IMAGE ? nextMedia.imageUrl : null,
          imagePublicId:
            nextMediaType === BannerMediaType.IMAGE
              ? nextMedia.imagePublicId
              : null,
          mobileImageUrl:
            nextMediaType === BannerMediaType.IMAGE
              ? nextMedia.mobileImageUrl
              : null,
          mobileImagePublicId:
            nextMediaType === BannerMediaType.IMAGE
              ? nextMedia.mobileImagePublicId
              : null,
          videoUrl:
            nextMediaType === BannerMediaType.VIDEO ? nextMedia.videoUrl : null,
          videoPublicId:
            nextMediaType === BannerMediaType.VIDEO
              ? nextMedia.videoPublicId
              : null,
          ...(type !== undefined && { type }),
          ...(position !== undefined && { position }),
          ...(link !== undefined && { link: link?.trim() || null }),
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
          type: ActivityType.UPDATE,
          module: ActivityModule.OTHER,
          action: 'UPDATE_BANNER',
          entityType: 'Banner',
          entityId: updated.id,
          userId,
          oldValue: {
            title: existingBanner.title,
            mediaType: existingBanner.mediaType,
            imagePublicId: existingBanner.imagePublicId,
            mobileImagePublicId: existingBanner.mobileImagePublicId,
            videoPublicId: existingBanner.videoPublicId,
            type: existingBanner.type,
            position: existingBanner.position,
            link: existingBanner.link,
            isActive: existingBanner.isActive,
            sortOrder: existingBanner.sortOrder,
            startAt: existingBanner.startAt,
            endAt: existingBanner.endAt,
          },
          newValue: {
            title: updated.title,
            mediaType: updated.mediaType,
            imagePublicId: updated.imagePublicId,
            mobileImagePublicId: updated.mobileImagePublicId,
            videoPublicId: updated.videoPublicId,
            type: updated.type,
            position: updated.position,
            link: updated.link,
            isActive: updated.isActive,
            sortOrder: updated.sortOrder,
            startAt: updated.startAt,
            endAt: updated.endAt,
          },
        },
        tx,
      );
      return updated;
    });

    // Delete replaced media only after the database update has committed.
    await Promise.all([
      ...removedImageIds.map((id) => this.cloudinaryService.delete(id)),
      ...(removeVideo
        ? [
            this.cloudinaryService.delete(
              existingBanner.videoPublicId!,
              'video',
            ),
          ]
        : []),
    ]);

    return toBannerResponse(banner);
  }

  private validateMedia(
    mediaType: BannerMediaType,
    media: {
      imageUrl: string | null;
      imagePublicId: string | null;
      mobileImageUrl: string | null;
      mobileImagePublicId: string | null;
      videoUrl: string | null;
      videoPublicId: string | null;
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
