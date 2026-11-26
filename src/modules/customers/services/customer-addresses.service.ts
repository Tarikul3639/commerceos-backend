import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CustomerAddressDto } from '../dto/requests/customer-address.dto.js';

@Injectable()
export class CustomerAddressesService {
  constructor(private readonly prisma: PrismaService) {}

  list(customerId: string) {
    return this.prisma.customerAddress.findMany({
      where: { customerId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async create(customerId: string, dto: CustomerAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const shouldBeDefault = dto.isDefault ?? false;
      const hasAddress = await tx.customerAddress.count({
        where: { customerId },
      });
      if (shouldBeDefault || hasAddress === 0) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.create({
        data: {
          ...dto,
          area: dto.area?.trim() || null,
          postalCode: dto.postalCode?.trim() || null,
          country: dto.country?.trim() || 'Bangladesh',
          isDefault: shouldBeDefault || hasAddress === 0,
          customerId,
        },
      });
    });
  }

  async update(customerId: string, addressId: string, dto: CustomerAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.customerAddress.findFirst({
        where: { id: addressId, customerId },
        select: { id: true, isDefault: true },
      });
      if (!existing) throw new NotFoundException('Address not found');

      if (dto.isDefault) {
        await tx.customerAddress.updateMany({
          where: { customerId, isDefault: true, id: { not: addressId } },
          data: { isDefault: false },
        });
      }

      return tx.customerAddress.update({
        where: { id: addressId },
        data: {
          ...dto,
          area: dto.area?.trim() || null,
          postalCode: dto.postalCode?.trim() || null,
          country: dto.country?.trim() || 'Bangladesh',
          isDefault: dto.isDefault ?? existing.isDefault,
        },
      });
    });
  }

  async remove(customerId: string, addressId: string) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.customerAddress.findFirst({
        where: { id: addressId, customerId },
      });
      if (!existing) throw new NotFoundException('Address not found');

      await tx.customerAddress.delete({ where: { id: addressId } });

      if (existing.isDefault) {
        const nextAddress = await tx.customerAddress.findFirst({
          where: { customerId },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        });
        if (nextAddress) {
          await tx.customerAddress.update({
            where: { id: nextAddress.id },
            data: { isDefault: true },
          });
        }
      }

      return { id: addressId };
    });
  }

  async setDefault(customerId: string, addressId: string) {
    return this.prisma.$transaction(async (tx) => {
      const address = await tx.customerAddress.findFirst({
        where: { id: addressId, customerId },
        select: { id: true },
      });
      if (!address) throw new NotFoundException('Address not found');

      await tx.customerAddress.updateMany({
        where: { customerId, isDefault: true },
        data: { isDefault: false },
      });
      return tx.customerAddress.update({
        where: { id: addressId },
        data: { isDefault: true },
      });
    });
  }
}
