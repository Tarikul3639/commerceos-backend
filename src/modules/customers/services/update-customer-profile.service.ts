import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CloudinaryService } from '../../../infrastructure/storage/cloudinary/services/cloudinary.service.js';
import { UpdateCustomerProfileDto } from '../dto/requests/update-customer-profile.dto.js';

@Injectable()
export class UpdateCustomerProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async execute(customerId: string, dto: UpdateCustomerProfileDto) {
    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('At least one profile field is required.');
    }

    if ((dto.avatarUrl === undefined) !== (dto.publicId === undefined)) {
      throw new BadRequestException(
        'Avatar URL and Cloudinary public ID must be updated together.',
      );
    }

    if (
      dto.avatarUrl !== undefined &&
      ((dto.avatarUrl === null) !== (dto.publicId === null))
    ) {
      throw new BadRequestException(
        'Avatar URL and Cloudinary public ID must both be removed together.',
      );
    }

    if (
      dto.publicId &&
      !this.cloudinaryService.isCustomerAssetOwnedBy(customerId, dto.publicId)
    ) {
      throw new BadRequestException(
        'Profile avatars must be uploaded to your own customer folder.',
      );
    }

    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, deletedAt: null },
      select: { id: true, phone: true, publicId: true },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found.');
    }

    if (
      dto.phone !== undefined &&
      dto.phone !== null &&
      dto.phone !== customer.phone
    ) {
      const existingCustomer = await this.prisma.customer.findFirst({
        where: {
          phone: dto.phone,
          id: { not: customerId },
        },
        select: { id: true },
      });

      if (existingCustomer) {
        throw new ConflictException('Phone number already exists.');
      }
    }

    const updatedCustomer = await this.prisma.customer.update({
      where: { id: customerId },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
        ...(dto.publicId !== undefined && { publicId: dto.publicId }),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        publicId: true,
        isVerified: true,
        createdAt: true,
      },
    });

    if (
      dto.publicId !== undefined &&
      dto.publicId !== customer.publicId &&
      customer.publicId
    ) {
      await this.cloudinaryService.delete(customer.publicId, 'image');
    }

    return updatedCustomer;
  }
}
