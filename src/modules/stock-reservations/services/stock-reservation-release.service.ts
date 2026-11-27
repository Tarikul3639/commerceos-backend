import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { StockReservationStatus } from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class StockReservationReleaseService {
  constructor(private readonly prisma: PrismaService) {}

  async release(reservationId: string): Promise<boolean> {
    return this.prisma.$transaction((tx) =>
      this.releaseInTransaction(tx, reservationId),
    );
  }

  async expire(
    reservationId: string,
    now: Date = new Date(),
  ): Promise<boolean> {
    return this.prisma.$transaction((tx) =>
      this.releaseInTransaction(tx, reservationId, now, true),
    );
  }

  /**
   * Consumes an active, unexpired reservation without restoring inventory.
   * Can be called inside a larger transaction (for example, a payment webhook).
   */
  async consumeInTransaction(
    tx: Prisma.TransactionClient,
    reservationId: string,
    now: Date = new Date(),
  ): Promise<boolean> {
    const reservation = await tx.stockReservation.findUnique({
      where: { id: reservationId },
      select: { id: true },
    });

    if (!reservation) {
      throw new NotFoundException('Stock reservation not found');
    }

    const consumed = await tx.stockReservation.updateMany({
      where: {
        id: reservationId,
        status: StockReservationStatus.ACTIVE,
        expiresAt: { gt: now },
      },
      data: {
        status: StockReservationStatus.CONSUMED,
        consumedAt: now,
      },
    });

    return consumed.count === 1;
  }

  /**
   * Cancels an order's reservation. Both ACTIVE and CONSUMED reservations
   * have already decremented inventory and must be restored; EXPIRED or
   * RELEASED reservations must not be restored a second time.
   */
  async cancelInTransaction(
    tx: Prisma.TransactionClient,
    reservationId: string,
    now: Date = new Date(),
  ): Promise<boolean> {
    const transitioned = await tx.stockReservation.updateMany({
      where: {
        id: reservationId,
        status: {
          in: [StockReservationStatus.ACTIVE, StockReservationStatus.CONSUMED],
        },
      },
      data: {
        status: StockReservationStatus.RELEASED,
        releasedAt: now,
      },
    });

    if (transitioned.count !== 1) {
      return false;
    }

    const items = await tx.stockReservationItem.findMany({
      where: { reservationId },
      select: { productId: true, variantId: true, quantity: true },
    });

    for (const item of items) {
      const restored = item.variantId
        ? await tx.productVariant.updateMany({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          })
        : await tx.product.updateMany({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });

      if (restored.count !== 1) {
        throw new ConflictException(
          'Unable to restore reserved inventory. Please retry.',
        );
      }
    }

    return true;
  }

  /**
   * Releases or expires an active reservation and restores stock exactly once.
   * The caller may include this operation in its own transaction.
   */
  async releaseInTransaction(
    tx: Prisma.TransactionClient,
    reservationId: string,
    now: Date = new Date(),
    onlyIfExpired = false,
  ): Promise<boolean> {
    const reservation = await tx.stockReservation.findUnique({
      where: { id: reservationId },
      select: { id: true },
    });

    if (!reservation) {
      throw new NotFoundException('Stock reservation not found');
    }

    const targetStatus = onlyIfExpired
      ? StockReservationStatus.EXPIRED
      : StockReservationStatus.RELEASED;

    const transitioned = await tx.stockReservation.updateMany({
      where: {
        id: reservationId,
        status: StockReservationStatus.ACTIVE,
        ...(onlyIfExpired ? { expiresAt: { lte: now } } : {}),
      },
      data: {
        status: targetStatus,
        releasedAt: now,
      },
    });

    if (transitioned.count !== 1) {
      return false;
    }

    const items = await tx.stockReservationItem.findMany({
      where: { reservationId },
      select: { productId: true, variantId: true, quantity: true },
    });

    const quantitiesByVariant = new Map<string, number>();
    const quantitiesByProduct = new Map<string, number>();

    for (const item of items) {
      if (item.variantId) {
        quantitiesByVariant.set(
          item.variantId,
          (quantitiesByVariant.get(item.variantId) ?? 0) + item.quantity,
        );
      } else {
        quantitiesByProduct.set(
          item.productId,
          (quantitiesByProduct.get(item.productId) ?? 0) + item.quantity,
        );
      }
    }

    for (const [variantId, quantity] of quantitiesByVariant) {
      const restored = await tx.productVariant.updateMany({
        where: { id: variantId },
        data: { stock: { increment: quantity } },
      });

      if (restored.count !== 1) {
        throw new ConflictException(
          'Unable to restore reserved inventory. Please retry.',
        );
      }
    }

    for (const [productId, quantity] of quantitiesByProduct) {
      const restored = await tx.product.updateMany({
        where: { id: productId },
        data: { stock: { increment: quantity } },
      });

      if (restored.count !== 1) {
        throw new ConflictException(
          'Unable to restore reserved inventory. Please retry.',
        );
      }
    }

    return true;
  }
}
