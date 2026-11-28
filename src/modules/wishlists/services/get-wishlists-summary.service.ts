import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetWishlistsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getWishlists() {
    const [total, customersWithWishlist, items] = await Promise.all([
      this.prisma.wishlist.count(),
      this.prisma.wishlist.count(),
      this.prisma.wishlistItem.count(),
    ]);
    return { total, customersWithWishlist, totalItems: items };
  }
}
