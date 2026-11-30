import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
  ProductMediaType,
} from '../../../../infrastructure/database/generated/prisma/client.js';

import { AddProductImageDto } from '../dto/requests/add-product-image.dto.js';
import { ProductImageResponseDto } from '../dto/responses/product-image-response.dto.js';
import { assertSupportedProductVideoUrl } from '../utils/product-video-url.util.js';

@Injectable()
export class AddProductImageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLogService: CreateActivityLogService,
  ) {}

  async execute(
    productId: string,
    dto: AddProductImageDto,
    userId: string,
  ): Promise<ProductImageResponseDto[]> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true, name: true },
    });

    if (!product) throw new NotFoundException('Product not found');

    for (const media of dto.images) {
      if (media.mediaType === ProductMediaType.IMAGE) {
        if (
          !media.imageUrl ||
          !media.publicId ||
          media.videoUrl ||
          media.videoPublicId
        ) {
          throw new BadRequestException(
            'Image media requires imageUrl and publicId only',
          );
        }
      } else {
        if (!media.videoUrl || media.imageUrl || media.publicId) {
          throw new BadRequestException(
            'Video media requires videoUrl and cannot contain image fields',
          );
        }
        assertSupportedProductVideoUrl(media.videoUrl);
        if (
          media.videoPublicId &&
          !media.videoUrl.includes('res.cloudinary.com')
        ) {
          throw new BadRequestException(
            'Only uploaded Cloudinary videos can include a video public ID',
          );
        }
      }
    }

    const mediaItems = await this.prisma.$transaction(
      dto.images.map((media) =>
        this.prisma.productImage.create({
          data: {
            productId: product.id,
            mediaType: media.mediaType ?? ProductMediaType.IMAGE,
            imageUrl:
              media.mediaType !== ProductMediaType.IMAGE
                ? null
                : media.imageUrl,
            publicId:
              media.mediaType !== ProductMediaType.IMAGE
                ? null
                : media.publicId,
            videoUrl:
              media.mediaType !== ProductMediaType.IMAGE
                ? media.videoUrl
                : null,
            videoPublicId:
              media.mediaType !== ProductMediaType.IMAGE
                ? media.videoPublicId
                : null,
            sortOrder: media.sortOrder,
          },
        }),
      ),
    );

    await this.createActivityLogService.execute({
      type: ActivityType.CREATE,
      module: ActivityModule.PRODUCT,
      action: 'ADD_PRODUCT_MEDIA',
      description: `${mediaItems.length} media items were added to product "${product.name}"`,
      entityType: 'Product',
      entityId: product.id,
      userId,
      newValue: mediaItems,
    });

    return mediaItems;
  }
}
