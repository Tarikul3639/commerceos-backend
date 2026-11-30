import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { ProductImageResponseDto } from '../dto/responses/product-image-response.dto.js';

@Injectable()
export class GetProductImagesService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(productId: string): Promise<ProductImageResponseDto[]> {
    const product = await this.prisma.product.findFirst({
      where: {
        id: productId,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const media = await this.prisma.productImage.findMany({
      where: { productId: product.id },
      orderBy: { sortOrder: 'asc' },
    });

    return media;
  }
}
