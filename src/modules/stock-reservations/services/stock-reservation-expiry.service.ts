import { Injectable } from '@nestjs/common';

import { StockReservationStatus } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { STOCK_RESERVATION_EXPIRY_BATCH_SIZE } from '../constants/stock-reservation.constants.js';
import { StockReservationReleaseService } from './stock-reservation-release.service.js';

@Injectable()
export class StockReservationExpiryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stockReservationReleaseService: StockReservationReleaseService,
  ) {}

  /**
   * Processes one bounded batch of expired reservations.
   * Safe to run from multiple application instances because each release
   * performs its own conditional ACTIVE -> EXPIRED transition.
   */
  async processExpiredReservations(now: Date = new Date()) {
    const expiredReservations = await this.prisma.stockReservation.findMany({
      where: {
        status: StockReservationStatus.ACTIVE,
        expiresAt: { lte: now },
        checkout: { is: null },
      },
      select: { id: true },
      orderBy: { expiresAt: 'asc' },
      take: STOCK_RESERVATION_EXPIRY_BATCH_SIZE,
    });

    let releasedCount = 0;

    for (const reservation of expiredReservations) {
      const released = await this.stockReservationReleaseService.expire(
        reservation.id,
        now,
      );

      if (released) {
        releasedCount += 1;
      }
    }

    return {
      scannedCount: expiredReservations.length,
      releasedCount,
    };
  }
}
