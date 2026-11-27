import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  Prisma,
  PaymentStatus,
  PaymentType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import {
  PaymentProvider,
  StockReservationStatus,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { StripeStrategy } from '../../../infrastructure/payment-gateways/stripe/stripe.strategy.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';

import { CreatePaymentDto } from '../dto/requests/create-payment.dto.js';
import { PaymentResponseDto } from '../dto/responses/payment-response.dto.js';

@Injectable()
export class CreatePaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeStrategy: StripeStrategy,
    private readonly configService: ConfigService,
    private readonly stockReservationReleaseService: StockReservationReleaseService,
  ) { }

  /**
   * Creates a payment record and, when applicable, initiates a hosted checkout session
   * for a customer-owned order while enforcing idempotency and inventory reservation rules.
   */
  async execute(
    dto: CreatePaymentDto,
    customerId: string,
  ): Promise<PaymentResponseDto> {
    // 1. Verify order ownership before checking idempotency keys to avoid leaking payment state
    const ownedOrder = await this.prisma.order.findFirst({
      where: { id: dto.orderId, customerId },
      select: { id: true },
    });

    if (!ownedOrder) {
      throw new NotFoundException('Order not found');
    }

    // 2. Return an existing payment on retry when the same idempotency key is supplied
    if (dto.idempotencyKey) {
      const existing = await this.prisma.payment.findUnique({
        where: { idempotencyKey: dto.idempotencyKey },
      });

      if (existing) {
        if (existing.orderId !== dto.orderId) {
          throw new BadRequestException(
            'Idempotency key has already been used for another order',
          );
        }

        // Rehydrate the Stripe Checkout URL if a session was already created
        const response = this.toResponseDto(existing);
        if (
          existing.provider === PaymentProvider.STRIPE &&
          existing.sessionId
        ) {
          response.checkoutUrl =
            (await this.stripeStrategy.retrieveCheckoutSession(
              existing.sessionId,
            )) ?? undefined;
        }
        return response;
      }
    }

    // 3. Resolve and validate the payment method/provider pairing
    const providerByMethod: Partial<Record<string, PaymentProvider>> = {
      CASH: PaymentProvider.MANUAL,
      CARD: PaymentProvider.STRIPE,
      BKASH: PaymentProvider.BKASH,
      NAGAD: PaymentProvider.NAGAD,
      ROCKET: PaymentProvider.ROCKET,
    };

    const methodByProvider: Partial<Record<PaymentProvider, string>> = {
      [PaymentProvider.MANUAL]: 'CASH',
      [PaymentProvider.STRIPE]: 'CARD',
      [PaymentProvider.SSL_COMMERZ]: 'CARD',
      [PaymentProvider.BKASH]: 'BKASH',
      [PaymentProvider.NAGAD]: 'NAGAD',
      [PaymentProvider.ROCKET]: 'ROCKET',
    };

    const provider = dto.provider ?? providerByMethod[dto.method];
    if (!provider || methodByProvider[provider] !== dto.method) {
      throw new BadRequestException(
        'The selected payment method does not match the payment provider.',
      );
    }

    // Reject unimplemented online gateways before touching database state
    if (
      provider !== PaymentProvider.MANUAL &&
      provider !== PaymentProvider.STRIPE
    ) {
      throw new BadRequestException(
        `Payment provider "${provider}" is not available yet.`,
      );
    }

    // 4. Validate order state, reservation, and gateway config inside a transaction
    const payment = await this.prisma.$transaction(async (tx) => {
      // Reload full order details and product display metadata for checkout
      const order = await tx.order.findFirst({
        where: { id: dto.orderId, customerId },
        include: {
          orderItems: {
            include: {
              product: {
                select: {
                  name: true,
                  images: {
                    orderBy: { sortOrder: 'asc' },
                    take: 1,
                    select: { imageUrl: true },
                  },
                },
              },
            },
          },
        },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }
      if (order.paymentStatus === PaymentStatus.PAID) {
        throw new BadRequestException('Order is already paid');
      }
      if (order.status === 'CANCELLED') {
        throw new BadRequestException('Cancelled orders cannot be paid');
      }
      if (!new Prisma.Decimal(dto.amount).equals(order.total)) {
        throw new BadRequestException(
          'Payment amount does not match order total',
        );
      }

      // Verify that any supplied stock reservation is active, unexpired, and matches order lines
      if (dto.reservationId) {
        const reservation = await tx.stockReservation.findFirst({
          where: {
            id: dto.reservationId,
            customerId,
            status: StockReservationStatus.ACTIVE,
            expiresAt: { gt: new Date() },
          },
          include: { items: true },
        });

        if (!reservation) {
          throw new BadRequestException(
            'Stock reservation is missing, expired, or no longer active',
          );
        }

        const orderLines = order.orderItems
          .map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          }))
          .sort((a, b) =>
            `${a.productId}:${a.variantId ?? ''}`.localeCompare(
              `${b.productId}:${b.variantId ?? ''}`,
            ),
          );

        const reservationLines = reservation.items
          .map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
          }))
          .sort((a, b) =>
            `${a.productId}:${a.variantId ?? ''}`.localeCompare(
              `${b.productId}:${b.variantId ?? ''}`,
            ),
          );

        if (JSON.stringify(orderLines) !== JSON.stringify(reservationLines)) {
          throw new BadRequestException(
            'Stock reservation items do not match the order',
          );
        }
      }

      // Confirm the selected payment gateway is enabled in admin configuration
      const config = await tx.paymentGateway.findUnique({
        where: { provider },
      });
      if (!config?.isEnabled) {
        throw new BadRequestException('Payment method is not enabled');
      }

      if (
        provider === PaymentProvider.STRIPE &&
        order.total.lessThanOrEqualTo(0)
      ) {
        throw new BadRequestException('Order total must be greater than zero');
      }

      // Create the initial PENDING payment; webhooks transition online payments to PAID
      const createdPayment = await tx.payment.create({
        data: {
          orderId: order.id,
          amount: order.total,
          method: dto.method,
          provider,
          type: PaymentType.PAYMENT,
          status: PaymentStatus.PENDING,
          ...(dto.idempotencyKey ? { idempotencyKey: dto.idempotencyKey } : {}),
        },
      });

      // Consume reserved stock immediately for manual/COD orders
      if (provider === PaymentProvider.MANUAL && dto.reservationId) {
        const consumed =
          await this.stockReservationReleaseService.consumeInTransaction(
            tx,
            dto.reservationId,
          );
        if (!consumed) {
          throw new BadRequestException(
            'Stock reservation expired before the order could be confirmed',
          );
        }
      }

      return {
        payment: createdPayment,
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          reservationId: dto.reservationId,
          total: order.total.toString(),
          currency: createdPayment.currency,
          lineItems: order.orderItems.map((item) => ({
            name: [
              item.product.name,
              item.variantColor,
              item.variantSize,
              item.variantSku ? `SKU: ${item.variantSku}` : null,
            ]
              .filter(Boolean)
              .join(' · '),
            quantity: item.quantity,
            unitPrice: item.unitPrice.toString(),
            ...(item.product.images[0]?.imageUrl
              ? { imageUrl: item.product.images[0].imageUrl }
              : {}),
          })),
          discountAmount: order.promoDiscount.toString(),
          taxAmount: order.tax.toString(),
        },
      };
    });

    const response = this.toResponseDto(payment.payment);

    // 5. Create Stripe Checkout Session outside the DB transaction to avoid holding locks during network I/O
    if (provider === PaymentProvider.STRIPE) {
      const storefrontUrl = this.configService.get<string>('app.storefrontUrl');
      if (!storefrontUrl) {
        throw new BadRequestException(
          'STOREFRONT_URL must be configured to start Stripe Checkout.',
        );
      }

      const successUrl = new URL('/checkout/success', storefrontUrl);
      successUrl.searchParams.set('payment_id', payment.payment.id);
      successUrl.searchParams.set('order', payment.order.orderNumber);
      successUrl.searchParams.set('total', payment.order.total);
      successUrl.searchParams.set('session_id', '{CHECKOUT_SESSION_ID}');

      const cancelUrl = new URL('/checkout/cancel', storefrontUrl);
      cancelUrl.searchParams.set('payment_id', payment.payment.id);

      const session = await this.stripeStrategy.createCheckoutSession({
        paymentId: payment.payment.id,
        orderId: payment.order.id,
        orderNumber: payment.order.orderNumber,
        reservationId: payment.order.reservationId,
        currency: payment.order.currency,
        lineItems: payment.order.lineItems,
        discountAmount: payment.order.discountAmount,
        taxAmount: payment.order.taxAmount,
        successUrl: successUrl.toString(),
        cancelUrl: cancelUrl.toString(),
        idempotencyKey:
          dto.idempotencyKey ?? `commerceos-payment-${payment.payment.id}`,
      });

      // Persist the Stripe session ID so retries can recover the existing checkout URL
      await this.prisma.payment.update({
        where: { id: payment.payment.id },
        data: { sessionId: session.sessionId },
      });

      response.checkoutUrl = session.checkoutUrl;
    }

    return response;
  }

  /**
   * Maps a Prisma Payment entity to the public PaymentResponseDto shape.
   */
  private toResponseDto(
    payment: Prisma.PaymentGetPayload<object>,
  ): PaymentResponseDto {
    return {
      id: payment.id,
      orderId: payment.orderId,
      amount: payment.amount.toString(),
      currency: payment.currency,
      method: payment.method,
      status: payment.status,
      type: payment.type,
      transactionId: payment.transactionId,
      notes: payment.notes,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }
}