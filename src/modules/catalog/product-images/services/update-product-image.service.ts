import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { CloudinaryService } from '../../../../infrastructure/storage/cloudinary/services/cloudinary.service.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
  ProductMediaType,
} from '../../../../infrastructure/database/generated/prisma/client.js';

import { UpdateProductImageDto } from '../dto/requests/update-product-image.dto.js';
import { ProductImageResponseDto } from '../dto/responses/product-image-response.dto.js';
import { assertSupportedProductVideoUrl } from '../utils/product-video-url.util.js';

@Injectable()
export class UpdateProductImageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly createActivityLogService: CreateActivityLogService,
  ) {}

  async execute(
    imageId: string,
    dto: UpdateProductImageDto,
    userId: string,
  ): Promise<ProductImageResponseDto> {
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, product: { deletedAt: null } },
    });

    if (!image) throw new NotFoundException('Product media not found');

    const { imageUrl, publicId, videoUrl, videoPublicId, sortOrder } = dto;

    if ((imageUrl !== undefined) !== (publicId !== undefined)) {
      throw new BadRequestException(
        'Image URL and Cloudinary public ID must be updated together',
      );
    }
    if (videoUrl !== undefined) assertSupportedProductVideoUrl(videoUrl);
    if (videoPublicId !== undefined && videoUrl === undefined) {
      throw new BadRequestException(
        'Video URL and Cloudinary public ID must be updated together',
      );
    }
    if (videoPublicId && videoUrl && !videoUrl.includes('res.cloudinary.com')) {
      throw new BadRequestException(
        'Only uploaded Cloudinary videos can include a video public ID',
      );
    }

    const data = {
      ...(dto.mediaType !== undefined && { mediaType: dto.mediaType }),
      ...(imageUrl !== undefined && {
        mediaType: ProductMediaType.IMAGE,
        imageUrl,
        publicId,
        videoUrl: null,
        videoPublicId: null,
      }),
      ...(videoUrl !== undefined && {
        mediaType: ProductMediaType.VIDEO,
        videoUrl,
        videoPublicId: videoPublicId ?? null,
        imageUrl: null,
        publicId: null,
      }),
      ...(sortOrder !== undefined && { sortOrder }),
    };

    const updatedMedia = await this.prisma.productImage.update({
      where: { id: imageId },
      data,
    });

    await this.createActivityLogService.execute({
      type: ActivityType.UPDATE,
      module: ActivityModule.PRODUCT,
      action: 'UPDATE_PRODUCT_MEDIA',
      description: 'A product media item was updated',
      entityType: 'ProductImage',
      entityId: image.id,
      userId,
      oldValue: image,
      newValue: updatedMedia,
    });

    if (
      image.mediaType !== ProductMediaType.IMAGE &&
      image.videoPublicId &&
      videoUrl !== undefined
    ) {
      await this.cloudinaryService.delete(image.videoPublicId, 'video');
    } else if (
      image.mediaType === ProductMediaType.IMAGE &&
      image.publicId &&
      imageUrl !== undefined
    ) {
      await this.cloudinaryService.delete(image.publicId, 'image');
    }

    return updatedMedia;
  }
}
