import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

import { CreateOrderDto } from '../dto/requests/create-order.dto.js';
import { OrderResponseDto } from '../dto/responses/order-response.dto.js';
import { getEffectiveProductPrice } from '../../catalog/products/utils/effective-product-price.util.js';
import { StockReservationStatus } from '../../../infrastructure/database/generated/prisma/enums.js';

@Injectable()
export class CreateOrderService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(
    dto: CreateOrderDto,
    userId: string | null,
  ): Promise<OrderResponseDto> {
    // Validate the customer before starting the transaction.
    const customer = await this.prisma.customer.findFirst({
      where: {
        id: dto.customerId,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    // Prevent duplicate product-variant combinations in the same order.
    const lineKeys = dto.items.map(
      ({ productId, variantId }) => `${productId}:${variantId ?? ''}`,
    );

    if (new Set(lineKeys).size !== lineKeys.length) {
      throw new BadRequestException(
        'Duplicate product variants are not allowed',
      );
    }

    // Create the order and decrement inventory atomically.
    const orderId = await this.prisma.$transaction(
      async (tx) => {
        const reservation = dto.reservationId
          ? await tx.stockReservation.findFirst({
              where: {
                id: dto.reservationId,
                customerId: dto.customerId,
                status: StockReservationStatus.ACTIVE,
                expiresAt: { gt: new Date() },
              },
              include: { items: true },
            })
          : null;

        if (dto.reservationId && !reservation) {
          throw new BadRequestException(
            'Stock reservation is missing, expired, or no longer active',
          );
        }

        if (reservation) {
          const requested = dto.items
            .map(
              (item) =>
                `${item.productId}:${item.variantId ?? ''}:${item.quantity}`,
            )
            .sort();
          const reserved = reservation.items
            .map(
              (item) =>
                `${item.productId}:${item.variantId ?? ''}:${item.quantity}`,
            )
            .sort();
          if (JSON.stringify(requested) !== JSON.stringify(reserved)) {
            throw new BadRequestException(
              'Stock reservation items do not match the order',
            );
          }
        }

        const reservationItemsByKey = new Map(
          (reservation?.items ?? []).map((item) => [
            `${item.productId}:${item.variantId ?? ''}`,
            item,
          ]),
        );

        const productIds = [
          ...new Set(dto.items.map(({ productId }) => productId)),
        ];

        const products = await tx.product.findMany({
          where: {
            id: {
              in: productIds,
            },
            deletedAt: null,
          },
          select: {
            id: true,
            name: true,
            sellingPrice: true,
            productDiscount: true,
            options: true,
            variants: {
              where: { isActive: true, deletedAt: null },
              select: { id: true },
              take: 1,
            },
          },
        });

        if (products.length !== productIds.length) {
          throw new BadRequestException(
            'One or more products not found or inactive',
          );
        }

        let subtotal = new Prisma.Decimal(0);

        const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];

        for (const item of dto.items) {
          const product = products.find(({ id }) => id === item.productId)!;

          const reservationItem = reservationItemsByKey.get(
            `${item.productId}:${item.variantId ?? ''}`,
          );
          const price =
            reservationItem?.unitPrice ??
            getEffectiveProductPrice(
              product.sellingPrice,
              product.productDiscount,
            );

          // Validate the variant against the selected product.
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
                  deletedAt: null,
                },
                select: {
                  id: true,
                  sku: true,
                  options: true,
                },
              })
            : null;

          if (item.variantId && !variant) {
            throw new NotFoundException(
              'Product variant not found or inactive',
            );
          }

          // Calculate line totals using Decimal to avoid floating-point errors.
          const amount = price.mul(item.quantity);
          subtotal = subtotal.plus(amount);

          const selectedOptions = (variant?.options ?? {}) as Record<
            string,
            string
          >;
          const selectedValues = variant
            ? product.options.flatMap((option) => {
                const value = (
                  option.values as Array<{ id: string; label: string }>
                ).find((item) => item.id === selectedOptions[option.id]);
                return value ? [{ type: option.type, label: value.label }] : [];
              })
            : [];
          const color = selectedValues.find((value) => value.type === 'COLOR');
          const size = selectedValues.find((value) => value.type === 'SIZE');

          orderItems.push({
            variantSku: variant?.sku ?? null,
            variantColor: color?.label ?? null,
            variantSize: size?.label ?? null,
            quantity: item.quantity,
            unitPrice: price,
            subtotal: amount,
            product: {
              connect: {
                id: item.productId,
              },
            },
            ...(variant && {
              variant: {
                connect: {
                  id: variant.id,
                },
              },
            }),
          });

          // Decrement stock only when enough inventory remains.
          if (variant && !reservation) {
            const result = await tx.productVariant.updateMany({
              where: {
                id: variant.id,
                stock: {
                  gte: item.quantity,
                },
                isActive: true,
                deletedAt: null,
              },
              data: {
                stock: {
                  decrement: item.quantity,
                },
              },
            });

            if (!result.count) {
              throw new BadRequestException(
                `Insufficient stock for variant ${variant.id}`,
              );
            }
          } else if (!variant && !reservation) {
            const result = await tx.product.updateMany({
              where: {
                id: item.productId,
                stock: { gte: item.quantity },
                deletedAt: null,
              },
              data: { stock: { decrement: item.quantity } },
            });

            if (!result.count) {
              throw new BadRequestException(
                `Insufficient stock for ${product.name}`,
              );
            }
          }
        }

        // Promo codes are recalculated from database prices inside the order transaction.
        let promoDiscount = new Prisma.Decimal(0);
        let discountId: string | null = null;
        let discountCode: string | null = null;

        if (dto.promoCode?.trim()) {
          const code = dto.promoCode.trim().toUpperCase();
          const promo = await tx.discount.findUnique({
            where: { code },
            include: { eligibleCustomers: { select: { customerId: true } } },
          });
          const now = new Date();

          if (!promo || !promo.isActive) {
            throw new BadRequestException('Promo code is invalid or inactive');
          }
          if (
            (promo.startsAt && promo.startsAt > now) ||
            (promo.endsAt && promo.endsAt < now)
          ) {
            throw new BadRequestException(
              'Promo code is outside its valid date range',
            );
          }
          if (
            promo.eligibleCustomers.length &&
            !promo.eligibleCustomers.some(
              (entry) => entry.customerId === dto.customerId,
            )
          ) {
            throw new BadRequestException(
              'Promo code is not available for this customer',
            );
          }

          const [usedCount, customerUsed] = await Promise.all([
            tx.discountUsage.count({ where: { discountId: promo.id } }),
            tx.discountUsage.count({
              where: { discountId: promo.id, customerId: dto.customerId },
            }),
          ]);
          if (promo.usageLimit !== null && usedCount >= promo.usageLimit) {
            throw new BadRequestException(
              'Promo code usage limit has been reached',
            );
          }
          if (customerUsed > 0) {
            throw new BadRequestException(
              'Customer has already used this promo code',
            );
          }
          if (subtotal.lessThan(promo.minOrderAmount)) {
            throw new BadRequestException(
              `Minimum order amount is ${promo.minOrderAmount.toFixed(2)}`,
            );
          }

          promoDiscount =
            promo.type === 'PERCENTAGE'
              ? subtotal.mul(promo.value).div(100)
              : promo.value;
          if (
            promo.maxDiscountAmount &&
            promoDiscount.greaterThan(promo.maxDiscountAmount)
          ) {
            promoDiscount = promo.maxDiscountAmount;
          }
          if (promoDiscount.greaterThan(subtotal)) promoDiscount = subtotal;
          discountId = promo.id;
          discountCode = promo.code;
        }

        const discount = promoDiscount;
        const tax = new Prisma.Decimal(dto.tax ?? '0');
        const total = subtotal.minus(discount).plus(tax);

        if (tax.lessThan(0)) {
          throw new BadRequestException('Tax cannot be negative');
        }
        if (total.lessThan(0)) {
          throw new BadRequestException('Order total cannot be negative');
        }

        const [{ value: sequence }] = await tx.$queryRaw<{ value: bigint }[]>`
        SELECT nextval('order_number_seq') AS value
      `;
        const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const orderNumber = `ORD-${date}-${String(sequence).padStart(6, '0')}`;

        const shippingAddress = dto.shippingAddressId
          ? await tx.customerAddress.findFirst({
              where: { id: dto.shippingAddressId, customerId: dto.customerId },
            })
          : null;

        if (dto.shippingAddressId && !shippingAddress) {
          throw new NotFoundException('Shipping address not found');
        }

        const order = await tx.order.create({
          data: {
            orderNumber,
            ...(shippingAddress && {
              shippingRecipientName: shippingAddress.recipientName,
              shippingPhone: shippingAddress.phone,
              shippingAddressLine: shippingAddress.addressLine,
              shippingArea: shippingAddress.area,
              shippingDistrictCity: shippingAddress.districtCity,
              shippingPostalCode: shippingAddress.postalCode,
              shippingCountry: shippingAddress.country,
            }),
            subtotal,
            discount,
            promoDiscount,
            discountCode,
            discountId,
            tax,
            total,
            customerId: dto.customerId,
            userId,
            ...(reservation && { stockReservationId: reservation.id }),
            orderItems: {
              create: orderItems,
            },
          },
          select: {
            id: true,
          },
        });

        if (discountId) {
          await tx.discountUsage.create({
            data: {
              discountId,
              customerId: dto.customerId,
              orderId: order.id,
              amount: promoDiscount,
            },
          });
        }

        return order.id;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    // Fetch the completed order with customer, user, and item details.
    const order = await this.prisma.order.findUniqueOrThrow({
      where: {
        id: orderId,
      },
      include: {
        customer: {
          include: {
            addresses: {
              orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
            },
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        payments: { orderBy: { createdAt: 'desc' } },
        orderItems: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    // Map Decimal values to strings for the API response.
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      subtotal: order.subtotal.toString(),
      discount: order.discount.toString(),
      promoDiscount: order.promoDiscount.toString(),
      discountCode: order.discountCode,
      tax: order.tax.toString(),
      total: order.total.toString(),
      paymentStatus: order.paymentStatus,
      status: order.status,
      shippingRecipientName: order.shippingRecipientName,
      shippingPhone: order.shippingPhone,
      shippingAddressLine: order.shippingAddressLine,
      shippingArea: order.shippingArea,
      shippingDistrictCity: order.shippingDistrictCity,
      shippingPostalCode: order.shippingPostalCode,
      shippingCountry: order.shippingCountry,
      customer: {
        id: order.customer.id,
        name: order.customer.name,
        email: order.customer.email,
        phone: order.customer.phone,
        addresses: order.customer.addresses.map((address) => ({
          label: address.label,
          recipientName: address.recipientName,
          phone: address.phone,
          addressLine: address.addressLine,
          area: address.area,
          districtCity: address.districtCity,
          postalCode: address.postalCode,
          country: address.country,
          isDefault: address.isDefault,
        })),
      },
      user: order.user,
      payments: order.payments.map((payment) => ({
        id: payment.id,
        amount: payment.amount.toString(),
        currency: payment.currency,
        method: payment.method,
        provider: payment.provider,
        status: payment.status,
        type: payment.type,
        transactionId: payment.transactionId,
        notes: payment.notes,
        createdAt: payment.createdAt,
      })),
      items: order.orderItems.map((item) => ({
        id: item.id,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toString(),
        subtotal: item.subtotal.toString(),
        productId: item.productId,
        product: item.product,
        variantId: item.variantId,
        variantSku: item.variantSku,
        variantColor: item.variantColor,
        variantSize: item.variantSize,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }
}
