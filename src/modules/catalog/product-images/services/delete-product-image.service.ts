import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { CloudinaryService } from '../../../../infrastructure/storage/cloudinary/services/cloudinary.service.js';
import { CreateActivityLogService } from '../../../activity-logs/services/create-activity-log.service.js';
import {
  ActivityModule,
  ActivityType,
  ProductMediaType,
} from '../../../../infrastructure/database/generated/prisma/client.js';

import { ProductImageResponseDto } from '../dto/responses/product-image-response.dto.js';

@Injectable()
export class DeleteProductImageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly createActivityLogService: CreateActivityLogService,
  ) {}

  async execute(
    imageId: string,
    userId: string,
  ): Promise<ProductImageResponseDto> {
    const image = await this.prisma.productImage.findFirst({
      where: { id: imageId, product: { deletedAt: null } },
    });

    if (!image) throw new NotFoundException('Product media not found');

    const deletedImage = await this.prisma.productImage.delete({
      where: { id: imageId },
    });

    await this.createActivityLogService.execute({
      type: ActivityType.DELETE,
      module: ActivityModule.PRODUCT,
      action: 'DELETE_PRODUCT_MEDIA',
      description: 'A product media item was deleted',
      entityType: 'ProductImage',
      entityId: image.id,
      userId,
      oldValue: image,
      newValue: 'Product media deleted',
    });

    const isVideo = image.mediaType !== ProductMediaType.IMAGE;
    const publicId = isVideo ? image.videoPublicId : image.publicId;

    if (publicId) {
      await this.cloudinaryService.delete(
        publicId,
        isVideo ? 'video' : 'image',
      );
    }

    return deletedImage;
  }
}
