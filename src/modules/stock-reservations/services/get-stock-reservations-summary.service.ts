import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetStockReservationsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getStockReservations() {
    const [total, active, consumed, expired, released] = await Promise.all([
      this.prisma.stockReservation.count(),
      this.prisma.stockReservation.count({ where: { status: 'ACTIVE' } }),
      this.prisma.stockReservation.count({ where: { status: 'CONSUMED' } }),
      this.prisma.stockReservation.count({ where: { status: 'EXPIRED' } }),
      this.prisma.stockReservation.count({ where: { status: 'RELEASED' } }),
    ]);
    return { total, active, consumed, expired, released };
  }
}
