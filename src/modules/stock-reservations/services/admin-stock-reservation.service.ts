import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { StockReservationQueryDto } from '../dto/requests/stock-reservation-query.dto.js';
import { StockReservationReleaseService } from './stock-reservation-release.service.js';

@Injectable()
export class AdminStockReservationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly releaseService: StockReservationReleaseService,
  ) {}

  async getAll(query: StockReservationQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { id: { contains: search, mode: 'insensitive' as const } },
              { customer: { name: { contains: search, mode: 'insensitive' as const } } },
              { customer: { email: { contains: search, mode: 'insensitive' as const } } },
              { items: { some: { productName: { contains: search, mode: 'insensitive' as const } } } },
              { items: { some: { variantSku: { contains: search, mode: 'insensitive' as const } } } },
              { order: { is: { orderNumber: { contains: search, mode: 'insensitive' as const } } } },
            ],
          }
        : {}),
    };

    const [reservations, total] = await this.prisma.$transaction([
      this.prisma.stockReservation.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { id: true, name: true, email: true } },
          order: { select: { id: true, orderNumber: true } },
          items: true,
        },
      }),
      this.prisma.stockReservation.count({ where }),
    ]);

    const totalPages = Math.ceil(total / limit);
    return {
      data: reservations,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async release(reservationId: string): Promise<boolean> {
    const reservation = await this.prisma.stockReservation.findUnique({
      where: { id: reservationId },
      select: { id: true },
    });
    if (!reservation) {
      throw new NotFoundException('Stock reservation not found');
    }
    return this.releaseService.release(reservationId);
  }
}
