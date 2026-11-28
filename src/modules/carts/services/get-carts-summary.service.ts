import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetCartsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getCarts() {
    const [total, active, empty, items] = await Promise.all([
      this.prisma.cart.count(),
      this.prisma.cart.count({ where: { items: { some: {} } } }),
      this.prisma.cart.count({ where: { items: { none: {} } } }),
      this.prisma.cartItem.count(),
    ]);
    return { total, active, empty, totalItems: items };
  }
}
