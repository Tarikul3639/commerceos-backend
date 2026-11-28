import { ConflictException, Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import {
  ActivityModule,
  ActivityType,
  CheckoutStatus,
  DiscountUsageStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  PaymentType,
  Prisma,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import { StripeStrategy } from '../../../infrastructure/payment-gateways/stripe/stripe.strategy.js';
import { toStripeMinorUnits } from '../../../infrastructure/payment-gateways/stripe/stripe.mapper.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';
import { generateOrderNumber } from '../../orders/utils/order-number.generator.js';
import { mapOrderItem } from '../../orders/utils/order-item.mapper.js';
import { allocateOrderDiscount } from '../../orders/utils/allocate-order-discount.util.js';

class LatePaymentSettlementUnavailableError extends Error {}

@Injectable()
export class HandleStripeCheckoutWebhookService {
  private readonly logger = new Logger(HandleStripeCheckoutWebhookService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeStrategy: StripeStrategy,
    private readonly createActivityLog: CreateActivityLogService,
    private readonly reservationRelease: StockReservationReleaseService,
  ) {}

  /**
   * Reuses the exact webhook completion path when Stripe reconciliation finds
   * a paid/expired session whose original webhook was not delivered.
   */
  async reconcileSession(session: Stripe.Checkout.Session): Promise<void> {
    const eventType =
      session.payment_status === 'paid'
        ? 'checkout.session.async_payment_succeeded'
        : 'checkout.session.expired';
    const event = {
      id: `reconcile_${session.id}_${session.payment_status ?? session.status}`,
      type: eventType,
      data: { object: session },
    } as Stripe.Event;
    await this.execute(event);
  }

  async execute(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await this.handlePaidSession(event);
        return;
      case 'checkout.session.async_payment_failed':
      case 'checkout.session.expired':
        await this.handleUnsuccessfulSession(event);
        return;
      default:
        this.logger.debug(`Ignoring unsupported Stripe event: ${event.type}`);
    }
  }

  private async handlePaidSession(event: Stripe.Event): Promise<void> {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutId = session.metadata?.checkoutId;
    const paymentIntentId =
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id;

    if (
      !checkoutId ||
      session.mode !== 'payment' ||
      session.payment_status !== 'paid' ||
      session.amount_total === null ||
      !session.currency
    ) {
      return;
    }

    const checkout = await this.prisma.checkout.findUnique({
      where: { id: checkoutId },
      select: {
        id: true,
        sessionId: true,
        total: true,
        currency: true,
        status: true,
        discountId: true,
        reservationId: true,
      },
    });
    if (
      !checkout ||
      (checkout.sessionId && checkout.sessionId !== session.id) ||
      session.client_reference_id !== checkout.id
    ) {
      this.logger.warn(
        `Stripe event ${event.id} did not match a stored Checkout`,
      );
      return;
    }

    if (checkout.status === CheckoutStatus.COMPLETED) {
      await this.recordDuplicateSafeEvent(event);
      return;
    }

    if (
      session.amount_total !== toStripeMinorUnits(checkout.total.toString()) ||
      session.currency.toLowerCase() !== checkout.currency.toLowerCase()
    ) {
      this.logger.error(
        `Stripe amount/currency mismatch for Checkout ${checkout.id}; refunding captured payment`,
      );
      await this.refundInvalidPaidSession(
        event,
        checkout.id,
        checkout.discountId,
        paymentIntentId,
        session.id,
      );
      return;
    }

    try {
      await this.prisma.$transaction(
        async (tx) => {
          const inserted = await tx.webhookEvent.createMany({
            data: [
              {
                provider: PaymentProvider.STRIPE,
                eventId: event.id,
                type: event.type,
                processedAt: new Date(),
              },
            ],
            skipDuplicates: true,
          });
          if (!inserted.count) return;

          const current = await tx.checkout.findUnique({
            where: { id: checkout.id },
            include: { reservation: { include: { items: true } } },
          });
          if (!current || current.status === CheckoutStatus.COMPLETED) return;
          if (current.sessionId && current.sessionId !== session.id) return;
          if (!current.sessionId) {
            await tx.checkout.update({
              where: { id: current.id },
              data: { sessionId: session.id },
            });
          }

          // A released coupon slot may have been reserved by a newer checkout.
          // Never move that usage row between checkouts after money is captured.
          const discountRecord = current.discountId
            ? await tx.discount.findUnique({
                where: { id: current.discountId },
                select: { id: true, usageLimit: true, usedCount: true },
              })
            : null;
          const existingUsage = discountRecord
            ? await tx.discountUsage.findUnique({
                where: {
                  discountId_customerId: {
                    discountId: discountRecord.id,
                    customerId: current.customerId,
                  },
                },
              })
            : null;
          if (existingUsage && existingUsage.checkoutId !== current.id) {
            throw new LatePaymentSettlementUnavailableError(
              'Coupon usage is reserved or consumed by another checkout',
            );
          }
          if (
            discountRecord &&
            !existingUsage &&
            discountRecord.usageLimit !== null &&
            discountRecord.usedCount >= discountRecord.usageLimit
          ) {
            throw new LatePaymentSettlementUnavailableError(
              'Coupon usage limit has been reached',
            );
          }

          // Late success is allowed only after inventory can be safely re-acquired.
          let reacquired: boolean;
          try {
            reacquired = await this.reservationRelease.reacquireInTransaction(
              tx,
              current.reservationId,
              new Date(Date.now() + 5 * 60 * 1000),
            );
          } catch (error) {
            // Conditional stock updates throw ConflictException when another
            // checkout consumed the released units; this is a refundable case.
            if (error instanceof ConflictException) {
              throw new LatePaymentSettlementUnavailableError(
                'Inventory is unavailable',
              );
            }
            throw error;
          }
          if (!reacquired) {
            throw new LatePaymentSettlementUnavailableError(
              'Inventory is unavailable',
            );
          }

          const consumed = await this.reservationRelease.consumeInTransaction(
            tx,
            current.reservationId,
          );
          if (!consumed) {
            throw new LatePaymentSettlementUnavailableError(
              'Inventory is unavailable',
            );
          }

          const productIds = [
            ...new Set(current.reservation.items.map((item) => item.productId)),
          ];
          const products = await tx.product.findMany({
            where: { id: { in: productIds } },
            select: { id: true, options: true },
          });
          const variants = await tx.productVariant.findMany({
            where: {
              id: {
                in: current.reservation.items
                  .map((item) => item.variantId)
                  .filter((id): id is string => Boolean(id)),
              },
            },
            select: { id: true, sku: true, options: true },
          });
          const productsById = new Map(
            products.map((product) => [product.id, product]),
          );
          const variantsById = new Map(
            variants.map((variant) => [variant.id, variant]),
          );

          const discountAllocations = allocateOrderDiscount(
            current.reservation.items,
            current.discount,
          );
          const orderItems = current.reservation.items.map((item, index) => {
            const product = productsById.get(item.productId);
            if (!product) {
              throw new LatePaymentSettlementUnavailableError(
                'A reserved product no longer exists',
              );
            }
            const variant = item.variantId
              ? variantsById.get(item.variantId)
              : undefined;
            return mapOrderItem(
              { productId: item.productId, quantity: item.quantity },
              product.options,
              variant,
              item.unitPrice,
              item.productName,
              discountAllocations[index],
            );
          });

          const orderNumber = await generateOrderNumber(tx);
          const order = await tx.order.create({
            data: {
              orderNumber,
              subtotal: current.subtotal,
              discount: current.discount,
              promoDiscount: current.promoDiscount,
              shippingFee: current.shippingFee,
              discountCode: current.discountCode,
              discountId: discountRecord?.id ?? null,
              tax: current.tax,
              total: current.total,
              paymentStatus: PaymentStatus.PAID,
              status: 'PENDING',
              customerId: current.customerId,
              userId: null,
              shippingRecipientName: current.shippingRecipientName,
              shippingPhone: current.shippingPhone,
              shippingAddressLine: current.shippingAddressLine,
              shippingArea: current.shippingArea,
              shippingDistrictCity: current.shippingDistrictCity,
              shippingPostalCode: current.shippingPostalCode,
              shippingCountry: current.shippingCountry,
              checkoutId: current.id,
              stockReservationId: current.reservationId,
              orderItems: { create: orderItems },
            },
            select: { id: true },
          });

          await tx.payment.create({
            data: {
              orderId: order.id,
              amount: current.total,
              currency: current.currency,
              method: PaymentMethod.CARD,
              provider: PaymentProvider.STRIPE,
              status: PaymentStatus.PAID,
              type: PaymentType.PAYMENT,
              ...(paymentIntentId ? { transactionId: paymentIntentId } : {}),
              sessionId: session.id,
            },
          });

          if (discountRecord) {
            if (existingUsage) {
              await tx.discountUsage.update({
                where: { id: existingUsage.id },
                data: {
                  status: DiscountUsageStatus.CONSUMED,
                  checkoutId: current.id,
                  orderId: order.id,
                },
              });
            } else {
              // A late paid session consumed its coupon after the abandoned hold was released.
              const incremented = await tx.$queryRaw<Array<{ id: string }>>`
                UPDATE "discounts"
                SET "usedCount" = "usedCount" + 1, "updatedAt" = NOW()
                WHERE "id" = ${discountRecord.id}
                  AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
                RETURNING "id"
              `;
              if (!incremented.length) {
                throw new LatePaymentSettlementUnavailableError(
                  'Coupon usage limit has been reached',
                );
              }
              await tx.discountUsage.create({
                data: {
                  discountId: discountRecord.id,
                  customerId: current.customerId,
                  checkoutId: current.id,
                  orderId: order.id,
                  status: DiscountUsageStatus.CONSUMED,
                  amount: current.discount,
                },
              });
            }
          }

          await tx.checkout.update({
            where: { id: current.id },
            data: { status: CheckoutStatus.COMPLETED, completedAt: new Date() },
          });
          await tx.cartItem.deleteMany({
            where: { cart: { customerId: current.customerId } },
          });

          // The audit entry is atomic with Order/Payment creation and webhook handling.
          await this.createActivityLog.execute(
            {
              type: ActivityType.CREATE,
              module: ActivityModule.ORDER,
              action: 'CREATE_PAID_ORDER',
              description: `Paid order ${orderNumber} was created from checkout`,
              entityType: 'Order',
              entityId: order.id,
              userId: null,
              newValue: {
                orderNumber,
                status: 'PENDING',
                paymentStatus: PaymentStatus.PAID,
                total: current.total.toString(),
              },
            },
            tx,
          );
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (!(error instanceof LatePaymentSettlementUnavailableError))
        throw error;

      // Never create an Order when inventory or a one-use coupon cannot be honored.
      // Stripe's idempotency key makes refund retries safe after webhook redelivery.
      if (!paymentIntentId) {
        throw new Error('Late paid Checkout has no PaymentIntent to refund');
      }
      const refundId = await this.stripeStrategy.refundPaymentIntent(
        paymentIntentId,
        checkout.id,
      );
      await this.prisma.$transaction(async (tx) => {
        const inserted = await tx.webhookEvent.createMany({
          data: [
            {
              provider: PaymentProvider.STRIPE,
              eventId: event.id,
              type: event.type,
              processedAt: new Date(),
            },
          ],
          skipDuplicates: true,
        });
        if (!inserted.count) return;

        await this.reservationRelease.releaseInTransaction(
          tx,
          checkout.reservationId,
        );
        await tx.checkout.updateMany({
          where: {
            id: checkout.id,
            status: {
              in: [
                CheckoutStatus.PAYMENT_PENDING,
                CheckoutStatus.EXPIRED,
                CheckoutStatus.CANCELLED,
              ],
            },
          },
          data: {
            status: CheckoutStatus.CANCELLED,
            sessionId: session.id,
            expiredAt: new Date(),
            refundId,
            refundedAt: new Date(),
          },
        });
        await this.releaseCouponHold(
          tx,
          checkout.id,
          checkout.discountId ?? null,
        );
      });
      this.logger.warn(
        `Refunded late paid Checkout ${checkout.id}: ${error.message}`,
      );
    }
  }

  private async refundInvalidPaidSession(
    event: Stripe.Event,
    checkoutId: string,
    discountId: string | null,
    paymentIntentId: string | undefined,
    sessionId: string,
  ): Promise<void> {
    if (!paymentIntentId) {
      throw new Error(
        'Mismatched paid Checkout has no PaymentIntent to refund',
      );
    }

    const refundId = await this.stripeStrategy.refundPaymentIntent(
      paymentIntentId,
      checkoutId,
    );

    await this.prisma.$transaction(async (tx) => {
      const inserted = await tx.webhookEvent.createMany({
        data: [
          {
            provider: PaymentProvider.STRIPE,
            eventId: event.id,
            type: event.type,
            processedAt: new Date(),
          },
        ],
        skipDuplicates: true,
      });
      if (!inserted.count) return;

      const current = await tx.checkout.findUnique({
        where: { id: checkoutId },
        select: { reservationId: true },
      });
      if (!current) return;

      await tx.checkout.updateMany({
        where: {
          id: checkoutId,
          status: {
            in: [
              CheckoutStatus.PAYMENT_PENDING,
              CheckoutStatus.EXPIRED,
              CheckoutStatus.CANCELLED,
            ],
          },
        },
        data: {
          status: CheckoutStatus.CANCELLED,
          sessionId,
          expiredAt: new Date(),
          refundId,
          refundedAt: new Date(),
        },
      });

      await this.reservationRelease.releaseInTransaction(
        tx,
        current.reservationId,
      );
      await this.releaseCouponHold(tx, checkoutId, discountId);
    });

    this.logger.warn(
      `Refunded mismatched paid Checkout ${checkoutId}; Stripe refund ${refundId}`,
    );
  }

  private async handleUnsuccessfulSession(event: Stripe.Event): Promise<void> {
    const session = event.data.object as Stripe.Checkout.Session;
    const checkoutId = session.metadata?.checkoutId;
    if (!checkoutId) return;

    const checkout = await this.prisma.checkout.findUnique({
      where: { id: checkoutId },
      select: {
        id: true,
        sessionId: true,
        status: true,
        discountId: true,
        reservationId: true,
      },
    });
    if (!checkout || (checkout.sessionId && checkout.sessionId !== session.id))
      return;

    await this.prisma.$transaction(async (tx) => {
      const inserted = await tx.webhookEvent.createMany({
        data: [
          {
            provider: PaymentProvider.STRIPE,
            eventId: event.id,
            type: event.type,
            processedAt: new Date(),
          },
        ],
        skipDuplicates: true,
      });
      if (!inserted.count || checkout.status !== CheckoutStatus.PAYMENT_PENDING)
        return;

      const transition = await tx.checkout.updateMany({
        where: { id: checkout.id, status: CheckoutStatus.PAYMENT_PENDING },
        data: {
          status: CheckoutStatus.EXPIRED,
          sessionId: session.id,
          expiredAt: new Date(),
        },
      });
      if (!transition.count) return;

      await this.reservationRelease.releaseInTransaction(
        tx,
        checkout.reservationId,
        new Date(),
      );
      await this.releaseCouponHold(tx, checkout.id, checkout.discountId);
    });
  }

  private async releaseCouponHold(
    tx: Prisma.TransactionClient,
    checkoutId: string,
    discountId: string | null,
  ): Promise<void> {
    if (!discountId) return;
    const deleted = await tx.discountUsage.deleteMany({
      where: {
        checkoutId,
        status: DiscountUsageStatus.RESERVED,
      },
    });
    if (deleted.count) {
      await tx.discount.updateMany({
        where: { id: discountId, usedCount: { gte: deleted.count } },
        data: { usedCount: { decrement: deleted.count } },
      });
    }
  }

  private async recordDuplicateSafeEvent(event: Stripe.Event): Promise<void> {
    await this.prisma.webhookEvent.createMany({
      data: [
        {
          provider: PaymentProvider.STRIPE,
          eventId: event.id,
          type: event.type,
          processedAt: new Date(),
        },
      ],
      skipDuplicates: true,
    });
  }
}
