import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { getEffectiveProductPrice } from '../../catalog/products/utils/effective-product-price.util.js';
import { CreateStockReservationInput } from '../interfaces/create-stock-reservation.interface.js';
import { STOCK_RESERVATION_DEFAULT_EXPIRATION_MINUTES } from '../constants/stock-reservation.constants.js';
import { StockReservationReleaseService } from './stock-reservation-release.service.js';

@Injectable()
export class StockReservationService {
  private readonly maxTransactionRetries = 3;

  constructor(
    private readonly prisma: PrismaService,
    private readonly releaseService: StockReservationReleaseService,
  ) {}

  async getActiveForCustomer(customerId: string) {
    return this.prisma.stockReservation.findFirst({
      where: {
        customerId,
        status: 'ACTIVE',
        expiresAt: { gt: new Date() },
      },
      include: { items: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async releaseOwned(
    reservationId: string,
    customerId: string,
  ): Promise<boolean> {
    const reservation = await this.prisma.stockReservation.findFirst({
      where: { id: reservationId, customerId },
      select: { id: true },
    });

    if (!reservation) {
      throw new NotFoundException('Stock reservation not found');
    }

    return this.releaseService.release(reservationId);
  }

  /**
   * Atomically reserves inventory for a checkout.
   *
   * Stock is decremented with a conditional UPDATE (stock >= requested
   * quantity), so concurrent requests cannot reserve the same final units.
   * Reservation rows and inventory changes are committed in one transaction.
   */
  async create(input: CreateStockReservationInput) {
    const { customerId, items } = input;
    const expiresInMinutes =
      input.expiresInMinutes ?? STOCK_RESERVATION_DEFAULT_EXPIRATION_MINUTES;

    if (!items.length) {
      throw new BadRequestException('At least one item is required');
    }

    if (!Number.isInteger(expiresInMinutes) || expiresInMinutes <= 0) {
      throw new BadRequestException(
        'Reservation expiration must be a positive number of minutes',
      );
    }

    for (const item of items) {
      if (
        !item.productId ||
        !Number.isInteger(item.quantity) ||
        item.quantity <= 0
      ) {
        throw new BadRequestException('Invalid stock reservation item');
      }
    }

    const lineKeys = items.map(
      ({ productId, variantId }) => `${productId}:${variantId ?? ''}`,
    );

    if (new Set(lineKeys).size !== lineKeys.length) {
      throw new BadRequestException(
        'Duplicate product variants are not allowed',
      );
    }

    // Retry PostgreSQL serialization conflicts; the conditional stock update
    // remains the final guard against overselling.
    for (let attempt = 1; attempt <= this.maxTransactionRetries; attempt += 1) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const customer = await tx.customer.findFirst({
              where: { id: customerId, deletedAt: null },
              select: { id: true },
            });

            if (!customer) {
              throw new NotFoundException('Customer not found');
            }

            // Serialize reservation changes per customer so parallel tabs
            // reuse one active hold instead of decrementing inventory twice.
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${customerId}))`;
            const activeReservation = await tx.stockReservation.findFirst({
              where: {
                customerId,
                status: 'ACTIVE',
              },
              include: { items: true },
              orderBy: { createdAt: 'desc' },
            });

            if (activeReservation) {
              const now = new Date();
              if (activeReservation.expiresAt <= now) {
                await this.releaseService.releaseInTransaction(
                  tx,
                  activeReservation.id,
                  now,
                  true,
                );
              } else {
                const existing = activeReservation.items
                  .map(
                    (line) =>
                      `${line.productId}:${line.variantId ?? ''}:${line.quantity}`,
                  )
                  .sort();
                const requested = items
                  .map(
                    (line) =>
                      `${line.productId}:${line.variantId ?? ''}:${line.quantity}`,
                  )
                  .sort();

                if (
                  existing.length === requested.length &&
                  existing.every((line, index) => line === requested[index])
                ) {
                  return activeReservation;
                }

                await this.releaseService.releaseInTransaction(
                  tx,
                  activeReservation.id,
                );
              }
            }

            const productIds = [
              ...new Set(items.map((item) => item.productId)),
            ];
            const products = await tx.product.findMany({
              where: {
                id: { in: productIds },
                deletedAt: null,
                status: 'PUBLISHED',
              },
              select: {
                id: true,
                name: true,
                sellingPrice: true,
                productDiscount: true,
                stock: true,
                variants: {
                  where: { isActive: true, deletedAt: null },
                  select: { id: true },
                  take: 1,
                },
              },
            });

            if (products.length !== productIds.length) {
              throw new BadRequestException(
                'One or more products are unavailable',
              );
            }

            const reservationItems: Prisma.StockReservationItemCreateWithoutReservationInput[] =
              [];

            for (const item of items) {
              const product = products.find(({ id }) => id === item.productId);

              if (!product) {
                throw new NotFoundException('Product not found');
              }

              if (!item.variantId && product.variants.length > 0) {
                throw new BadRequestException(
                  `Please select an option for ${product.name}`,
                );
              }

              const variant = item.variantId
                ? await tx.productVariant.findFirst({
                    where: {
                      id: item.variantId,
                      productId: item.productId,
                      isActive: true,
                      deletedAt: null,
                    },
                    select: { id: true, sku: true, options: true },
                  })
                : null;

              if (item.variantId && !variant) {
                throw new NotFoundException(
                  'Product variant not found or inactive',
                );
              }

              // Variant products use variant stock; standalone products use
              // the product-level stock field. Both updates are atomic.
              const stockUpdate = variant
                ? await tx.productVariant.updateMany({
                    where: {
                      id: variant.id,
                      productId: item.productId,
                      isActive: true,
                      deletedAt: null,
                      stock: { gte: item.quantity },
                    },
                    data: { stock: { decrement: item.quantity } },
                  })
                : await tx.product.updateMany({
                    where: {
                      id: product.id,
                      deletedAt: null,
                      status: 'PUBLISHED',
                      stock: { gte: item.quantity },
                    },
                    data: { stock: { decrement: item.quantity } },
                  });

              if (stockUpdate.count !== 1) {
                throw new BadRequestException(
                  variant
                    ? `Insufficient stock for ${product.name} (${variant.sku})`
                    : `Insufficient stock for ${product.name}`,
                );
              }

              reservationItems.push({
                quantity: item.quantity,
                productName: product.name,
                unitPrice: getEffectiveProductPrice(
                  product.sellingPrice,
                  product.productDiscount,
                ),
                variantSku: variant?.sku,
                variantOptions: variant
                  ? (variant.options as Prisma.InputJsonValue)
                  : undefined,
                product: { connect: { id: product.id } },
                ...(variant
                  ? { variant: { connect: { id: variant.id } } }
                  : {}),
              });
            }

            const expiresAt = new Date(
              Date.now() + expiresInMinutes * 60 * 1000,
            );

            return tx.stockReservation.create({
              data: {
                customer: { connect: { id: customerId } },
                expiresAt,
                items: { create: reservationItems },
              },
              include: {
                items: true,
              },
            });
          },
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error) {
        const code =
          typeof error === 'object' && error !== null && 'code' in error
            ? (error as { code?: string }).code
            : undefined;

        if (code === 'P2034' && attempt < this.maxTransactionRetries) {
          continue;
        }

        if (code === 'P2034') {
          throw new BadRequestException(
            'Inventory is being updated. Please try again.',
          );
        }

        throw error;
      }
    }

    throw new BadRequestException(
      'Unable to reserve inventory. Please try again.',
    );
  }
}
