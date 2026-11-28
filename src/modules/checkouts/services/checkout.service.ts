import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CheckoutStatus,
  DiscountUsageStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
  PaymentType,
  ActivityModule,
  ActivityType,
  Prisma,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import { PaymentStrategyFactory } from '../../payments/strategies/payment-strategy.factory.js';
import { StockReservationService } from '../../stock-reservations/services/stock-reservation.service.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';
import { generateOrderNumber } from '../../orders/utils/order-number.generator.js';
import { mapOrderItem } from '../../orders/utils/order-item.mapper.js';
import { allocateOrderDiscount } from '../../orders/utils/allocate-order-discount.util.js';
import { CreateCheckoutDto } from '../dto/requests/create-checkout.dto.js';
import { CheckoutResponseDto } from '../dto/responses/checkout-response.dto.js';

const CHECKOUT_EXPIRATION_MINUTES = 15;
const CHECKOUT_CURRENCY = 'BDT';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly createActivityLog: CreateActivityLogService,
    private readonly paymentStrategyFactory: PaymentStrategyFactory,
    private readonly stockReservationService: StockReservationService,
    private readonly stockReservationReleaseService: StockReservationReleaseService,
  ) {}

  /**
   * Creates a Checkout snapshot first. Only COD creates an Order immediately;
   * online Checkout creates neither Order nor Payment before provider success.
   */
  async create(
    dto: CreateCheckoutDto,
    customerId: string,
  ): Promise<CheckoutResponseDto> {
    const paymentProvider =
      dto.paymentMethod === 'CASH'
        ? PaymentProvider.MANUAL
        : PaymentProvider.STRIPE;
    const paymentMethod =
      dto.paymentMethod === 'CASH' ? PaymentMethod.CASH : PaymentMethod.CARD;

    const [cart, address, gateway] = await Promise.all([
      this.prisma.cart.findUnique({
        where: { customerId },
        include: { items: true },
      }),
      this.prisma.customerAddress.findFirst({
        where: { id: dto.shippingAddressId, customerId },
      }),
      this.prisma.paymentGateway.findUnique({
        where: { provider: paymentProvider },
        select: { isEnabled: true },
      }),
    ]);

    if (!cart?.items.length) {
      throw new BadRequestException('Your cart is empty');
    }
    if (!address) {
      throw new NotFoundException('Shipping address not found');
    }
    if (!gateway?.isEnabled) {
      throw new BadRequestException('Selected payment method is not enabled');
    }
    if (paymentProvider !== PaymentProvider.MANUAL) {
      if (!this.configService.get<string>('app.storefrontUrl')) {
        throw new BadRequestException(
          'STOREFRONT_URL must be configured to start online checkout.',
        );
      }
      this.paymentStrategyFactory.get(paymentProvider).assertConfigured();
    }

    const activeCheckout = await this.prisma.checkout.findFirst({
      where: {
        customerId,
        status: CheckoutStatus.PAYMENT_PENDING,
      },
      include: { reservation: { include: { items: true } } },
      orderBy: { createdAt: 'desc' },
    });

    if (activeCheckout) {
      if (activeCheckout.expiresAt <= new Date()) {
        throw new ConflictException(
          'Your previous checkout is expiring. Please retry in a moment.',
        );
      }

      const cartKeys = cart.items
        .map(
          (item) =>
            `${item.productId}:${item.variantId ?? ''}:${item.quantity}`,
        )
        .sort();
      const reservationKeys = activeCheckout.reservation.items
        .map(
          (item) =>
            `${item.productId}:${item.variantId ?? ''}:${item.quantity}`,
        )
        .sort();
      const sameCart =
        cartKeys.length === reservationKeys.length &&
        cartKeys.every((key, index) => key === reservationKeys[index]);
      const sameShippingAddress =
        activeCheckout.shippingRecipientName === address.recipientName &&
        activeCheckout.shippingPhone === address.phone &&
        activeCheckout.shippingAddressLine === address.addressLine &&
        activeCheckout.shippingArea === address.area &&
        activeCheckout.shippingDistrictCity === address.districtCity &&
        activeCheckout.shippingPostalCode === address.postalCode &&
        activeCheckout.shippingCountry === address.country;
      const sameCheckoutOptions =
        activeCheckout.paymentMethod === paymentMethod &&
        activeCheckout.discountCode ===
          (dto.discountCode?.trim().toUpperCase() ?? null);

      if (sameCart && sameShippingAddress && sameCheckoutOptions) {
        return this.resumeOrCreatePaymentSession(activeCheckout);
      }

      // A changed cart/address/payment choice must close the old provider
      // session before its stock and coupon holds can be reused.
      await this.cancelOwned(activeCheckout.id, customerId);
    }

    const reservation = await this.stockReservationService.create({
      customerId,
      items: cart.items.map(({ productId, variantId, quantity }) => ({
        productId,
        variantId,
        quantity,
      })),
      expiresInMinutes: CHECKOUT_EXPIRATION_MINUTES,
    });

    // Reuse an orphaned reservation only if a previous Checkout write never completed.
    const existing = await this.prisma.checkout.findUnique({
      where: { reservationId: reservation.id },
      include: { reservation: { include: { items: true } }, order: true },
    });
    if (existing?.status === CheckoutStatus.PAYMENT_PENDING) {
      if (existing.expiresAt <= new Date()) {
        throw new ConflictException(
          'Your previous checkout is expiring. Please retry in a moment.',
        );
      }
      if (
        existing.paymentMethod !== paymentMethod ||
        existing.discountCode !== (dto.discountCode ?? null)
      ) {
        throw new ConflictException(
          'A checkout is already in progress. Cancel it before changing payment or discount options.',
        );
      }
      return this.resumeOrCreatePaymentSession(existing);
    }

    let checkoutId: string | undefined;
    try {
      const checkout = await this.prisma.$transaction(
        async (tx) => {
          const currentAddress = await tx.customerAddress.findFirst({
            where: { id: dto.shippingAddressId, customerId },
          });
          if (!currentAddress) {
            throw new NotFoundException('Shipping address not found');
          }

          const subtotal = reservation.items.reduce(
            (sum, item) =>
              sum.plus(new Prisma.Decimal(item.unitPrice).mul(item.quantity)),
            new Prisma.Decimal(0),
          );
          const discount = dto.discountCode
            ? await this.reserveDiscount(
                tx,
                customerId,
                dto.discountCode,
                subtotal,
              )
            : null;
          const shipping = await this.calculateShipping(
            tx,
            currentAddress.districtCity,
            subtotal,
          );
          const tax = new Prisma.Decimal(0);
          const couponDiscount = discount?.amount ?? new Prisma.Decimal(0);
          const total = subtotal
            .minus(couponDiscount)
            .plus(shipping.fee)
            .plus(tax);

          if (total.lessThan(0)) {
            throw new BadRequestException('Checkout total cannot be negative');
          }
          if (
            paymentProvider !== PaymentProvider.MANUAL &&
            total.lessThanOrEqualTo(0)
          ) {
            throw new BadRequestException(
              'Online payment requires a total greater than zero',
            );
          }

          const checkout = await tx.checkout.create({
            data: {
              status: CheckoutStatus.PAYMENT_PENDING,
              paymentMethod,
              paymentProvider,
              subtotal,
              promoDiscount: new Prisma.Decimal(0),
              discount: couponDiscount,
              discountCode: discount?.code ?? null,
              discountId: discount?.id ?? null,
              shippingFee: shipping.fee,
              tax,
              total,
              currency: CHECKOUT_CURRENCY,
              shippingRecipientName: currentAddress.recipientName,
              shippingPhone: currentAddress.phone,
              shippingAddressLine: currentAddress.addressLine,
              shippingArea: currentAddress.area,
              shippingDistrictCity: currentAddress.districtCity,
              shippingPostalCode: currentAddress.postalCode,
              shippingCountry: currentAddress.country,
              expiresAt: reservation.expiresAt,
              customerId,
              reservationId: reservation.id,
            },
          });

          if (discount) {
            await tx.discountUsage.create({
              data: {
                discountId: discount.id,
                customerId,
                checkoutId: checkout.id,
                amount: couponDiscount,
                status: DiscountUsageStatus.RESERVED,
              },
            });
          }

          if (paymentProvider === PaymentProvider.MANUAL) {
            await this.completeCodCheckout(tx, checkout, reservation);
          }

          return tx.checkout.findUniqueOrThrow({
            where: { id: checkout.id },
            include: { reservation: { include: { items: true } }, order: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      checkoutId = checkout.id;
      if (paymentProvider === PaymentProvider.MANUAL) {
        return this.toResponse(checkout);
      }

      return this.createPaymentSession(checkout);
    } catch (error) {
      // A transaction failure has no Checkout to resume, so release its hold.
      // Provider/network failures keep the Checkout pending for an idempotent retry.
      if (!checkoutId) {
        await this.stockReservationReleaseService
          .release(reservation.id)
          .catch(() => undefined);
      }
      throw error;
    }
  }

  async getOwned(
    checkoutId: string,
    customerId: string,
  ): Promise<CheckoutResponseDto> {
    const checkout = await this.prisma.checkout.findFirst({
      where: { id: checkoutId, customerId },
      include: { order: true, reservation: { include: { items: true } } },
    });
    if (!checkout) throw new NotFoundException('Checkout not found');

    if (checkout.status === CheckoutStatus.PAYMENT_PENDING) {
      if (checkout.expiresAt <= new Date()) {
        throw new ConflictException(
          'This checkout has expired. Please start a new checkout.',
        );
      }
      return this.resumeOrCreatePaymentSession(checkout);
    }
    return this.toResponse(checkout);
  }

  async cancelOwned(checkoutId: string, customerId: string) {
    const checkout = await this.prisma.checkout.findFirst({
      where: { id: checkoutId, customerId },
      select: {
        id: true,
        sessionId: true,
        paymentProvider: true,
        status: true,
      },
    });
    if (!checkout) throw new NotFoundException('Checkout not found');
    if (checkout.status !== CheckoutStatus.PAYMENT_PENDING) {
      return { cancelled: false };
    }

    const paymentStrategy = this.paymentStrategyFactory.get(
      checkout.paymentProvider,
    );
    if (checkout.sessionId) {
      try {
        await paymentStrategy.expireCheckoutSession(checkout.sessionId);
      } catch (error) {
        const state = await paymentStrategy.getCheckoutSessionState(
          checkout.sessionId,
        );
        if (state.status !== 'expired') {
          if (state.status === 'complete' && state.paymentStatus === 'paid') {
            throw new ConflictException('This checkout has already been paid');
          }
          throw error;
        }
      }
    }

    const cancelled = await this.prisma.$transaction(async (tx) => {
      const transition = await tx.checkout.updateMany({
        where: { id: checkoutId, status: CheckoutStatus.PAYMENT_PENDING },
        data: {
          status: CheckoutStatus.CANCELLED,
          expiredAt: new Date(),
        },
      });
      if (transition.count !== 1) return false;

      const reservation = await tx.checkout.findUniqueOrThrow({
        where: { id: checkoutId },
        select: { reservationId: true },
      });
      await this.stockReservationReleaseService.releaseInTransaction(
        tx,
        reservation.reservationId,
      );
      await this.releaseReservedDiscount(tx, checkoutId);
      return true;
    });

    return { cancelled };
  }

  private async resumeOrCreatePaymentSession(checkout: {
    id: string;
    status: CheckoutStatus;
    paymentProvider: PaymentProvider;
    paymentMethod: PaymentMethod;
    total: Prisma.Decimal;
    currency: string;
    discount: Prisma.Decimal;
    shippingFee: Prisma.Decimal;
    tax: Prisma.Decimal;
    expiresAt: Date;
    sessionId: string | null;
    order?: { id: string } | null;
    reservation: {
      items: Array<{
        productName: string;
        quantity: number;
        unitPrice: Prisma.Decimal;
        variantSku: string | null;
      }>;
    };
  }): Promise<CheckoutResponseDto> {
    const paymentStrategy = this.paymentStrategyFactory.get(
      checkout.paymentProvider,
    );
    if (checkout.sessionId) {
      const state = await paymentStrategy.getCheckoutSessionState(
        checkout.sessionId,
      );
      if (state.status === 'expired') {
        await this.cancelById(checkout.id);
        throw new ConflictException(
          'The payment session has expired. Please start a new checkout.',
        );
      }

      const checkoutUrl =
        state.status === 'complete'
          ? null
          : await paymentStrategy.retrieveCheckoutSession(checkout.sessionId);
      return {
        id: checkout.id,
        status: checkout.status,
        paymentMethod: checkout.paymentMethod,
        paymentProvider: checkout.paymentProvider,
        total: checkout.total.toString(),
        currency: checkout.currency,
        checkoutUrl: checkoutUrl ?? undefined,
        orderId: checkout.order?.id,
        expiresAt: checkout.expiresAt,
      };
    }

    return this.createPaymentSession(checkout);
  }

  private async createPaymentSession(checkout: {
    id: string;
    status: CheckoutStatus;
    paymentMethod: PaymentMethod;
    paymentProvider: PaymentProvider;
    total: Prisma.Decimal;
    currency: string;
    discount: Prisma.Decimal;
    shippingFee: Prisma.Decimal;
    tax: Prisma.Decimal;
    expiresAt: Date;
    sessionId?: string | null;
    order?: { id: string } | null;
    reservation: {
      items: Array<{
        productName: string;
        quantity: number;
        unitPrice: Prisma.Decimal;
        variantSku: string | null;
      }>;
    };
  }): Promise<CheckoutResponseDto> {
    const paymentStrategy = this.paymentStrategyFactory.get(
      checkout.paymentProvider,
    );
    let createdSessionId: string | undefined;
    try {
      const storefrontUrl = this.configService.get<string>('app.storefrontUrl');
      if (!storefrontUrl) {
        throw new BadRequestException(
          'STOREFRONT_URL must be configured to start online checkout.',
        );
      }

      const successUrl = new URL('/checkout/success', storefrontUrl);
      successUrl.searchParams.set('checkout_id', checkout.id);
      successUrl.searchParams.set('session_id', '{CHECKOUT_SESSION_ID}');

      const cancelUrl = new URL('/checkout/cancel', storefrontUrl);
      cancelUrl.searchParams.set('checkout_id', checkout.id);

      const session = await paymentStrategy.createStorefrontCheckoutSession({
        checkoutId: checkout.id,
        checkoutNumber: checkout.id,
        lineItems: checkout.reservation.items.map((item) => ({
          name: item.variantSku
            ? `${item.productName} · SKU: ${item.variantSku}`
            : item.productName,
          quantity: item.quantity,
          unitPrice: item.unitPrice.toString(),
        })),
        discountAmount: checkout.discount.toString(),
        shippingFee: checkout.shippingFee.toString(),
        taxAmount: checkout.tax.toString(),
        currency: checkout.currency,
        successUrl: successUrl.toString(),
        cancelUrl: cancelUrl.toString(),
        idempotencyKey: `commerceos-checkout-${checkout.id}`,
      });

      createdSessionId = session.sessionId;
      await this.prisma.checkout.update({
        where: { id: checkout.id },
        data: { sessionId: session.sessionId },
      });

      return {
        id: checkout.id,
        status: checkout.status,
        paymentMethod: checkout.paymentMethod,
        paymentProvider: checkout.paymentProvider,
        total: checkout.total.toString(),
        currency: checkout.currency,
        checkoutUrl: session.checkoutUrl,
        expiresAt: checkout.expiresAt,
      };
    } catch (error) {
      if (createdSessionId) {
        let sessionExpired = false;
        try {
          await paymentStrategy.expireCheckoutSession(createdSessionId);
          sessionExpired = true;
        } catch {
          try {
            const state =
              await paymentStrategy.getCheckoutSessionState(createdSessionId);
            sessionExpired = state.status === 'expired';
            if (state.status === 'complete') {
              // The provider may have accepted payment before the local session ID
              // write failed. Keep the Checkout recoverable for its webhook.
              await this.prisma.checkout
                .update({
                  where: { id: checkout.id },
                  data: { sessionId: createdSessionId },
                })
                .catch(() => undefined);
            }
          } catch {
            // Keep the pending Checkout; a retry uses the same provider idempotency key.
          }
        }

        if (sessionExpired) {
          await this.cancelById(checkout.id).catch(() => undefined);
        }
      }
      throw error;
    }
  }

  private async cancelById(checkoutId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const transition = await tx.checkout.updateMany({
        where: { id: checkoutId, status: CheckoutStatus.PAYMENT_PENDING },
        data: { status: CheckoutStatus.CANCELLED, expiredAt: new Date() },
      });
      if (!transition.count) return;
      const checkout = await tx.checkout.findUniqueOrThrow({
        where: { id: checkoutId },
        select: { reservationId: true },
      });
      await this.stockReservationReleaseService.releaseInTransaction(
        tx,
        checkout.reservationId,
      );
      await this.releaseReservedDiscount(tx, checkoutId);
    });
  }

  private async completeCodCheckout(
    tx: Prisma.TransactionClient,
    checkout: { id: string; customerId: string; reservationId: string },
    reservation: {
      id: string;
      items: Array<{
        productId: string;
        variantId: string | null;
        productName: string;
        quantity: number;
        unitPrice: Prisma.Decimal;
      }>;
    },
  ): Promise<void> {
    const consumed =
      await this.stockReservationReleaseService.consumeInTransaction(
        tx,
        reservation.id,
      );
    if (!consumed) {
      throw new ConflictException('Stock reservation expired before checkout');
    }

    const productIds = [
      ...new Set(reservation.items.map((item) => item.productId)),
    ];
    const products = await tx.product.findMany({
      where: { id: { in: productIds } },
      select: {
        id: true,
        options: true,
      },
    });
    const variants = await tx.productVariant.findMany({
      where: {
        id: {
          in: reservation.items
            .map((item) => item.variantId)
            .filter((id): id is string => Boolean(id)),
        },
      },
      select: { id: true, sku: true, options: true },
    });
    const productById = new Map(
      products.map((product) => [product.id, product]),
    );
    const variantById = new Map(
      variants.map((variant) => [variant.id, variant]),
    );

    const checkoutRecord = await tx.checkout.findUniqueOrThrow({
      where: { id: checkout.id },
    });
    const discountAllocations = allocateOrderDiscount(
      reservation.items,
      checkoutRecord.discount,
    );
    const orderItems = reservation.items.map((item, index) => {
      const product = productById.get(item.productId);
      if (!product) throw new NotFoundException('Reserved product not found');
      const variant = item.variantId
        ? variantById.get(item.variantId)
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
        subtotal: checkoutRecord.subtotal,
        discount: checkoutRecord.discount,
        promoDiscount: checkoutRecord.promoDiscount,
        shippingFee: checkoutRecord.shippingFee,
        discountCode: checkoutRecord.discountCode,
        discountId: checkoutRecord.discountId,
        tax: checkoutRecord.tax,
        total: checkoutRecord.total,
        paymentStatus: PaymentStatus.PENDING,
        status: 'PENDING',
        customerId: checkoutRecord.customerId,
        userId: null,
        shippingRecipientName: checkoutRecord.shippingRecipientName,
        shippingPhone: checkoutRecord.shippingPhone,
        shippingAddressLine: checkoutRecord.shippingAddressLine,
        shippingArea: checkoutRecord.shippingArea,
        shippingDistrictCity: checkoutRecord.shippingDistrictCity,
        shippingPostalCode: checkoutRecord.shippingPostalCode,
        shippingCountry: checkoutRecord.shippingCountry,
        checkoutId: checkoutRecord.id,
        stockReservationId: reservation.id,
        orderItems: { create: orderItems },
      },
      select: { id: true },
    });

    await tx.payment.create({
      data: {
        orderId: order.id,
        amount: checkoutRecord.total,
        currency: checkoutRecord.currency,
        method: PaymentMethod.CASH,
        provider: PaymentProvider.MANUAL,
        status: PaymentStatus.PENDING,
        type: PaymentType.PAYMENT,
      },
    });

    await tx.discountUsage.updateMany({
      where: {
        checkoutId: checkoutRecord.id,
        status: DiscountUsageStatus.RESERVED,
      },
      data: {
        status: DiscountUsageStatus.CONSUMED,
        orderId: order.id,
      },
    });

    await tx.checkout.update({
      where: { id: checkoutRecord.id },
      data: { status: CheckoutStatus.COMPLETED, completedAt: new Date() },
    });

    await tx.cartItem.deleteMany({
      where: { cart: { customerId: checkoutRecord.customerId } },
    });

    // Persist the Order audit record in the same transaction as COD completion.
    await this.createActivityLog.execute(
      {
        type: ActivityType.CREATE,
        module: ActivityModule.ORDER,
        action: 'CREATE_COD_ORDER',
        description: `COD order ${orderNumber} was created from checkout`,
        entityType: 'Order',
        entityId: order.id,
        userId: null,
        newValue: {
          orderNumber,
          status: 'PENDING',
          paymentStatus: PaymentStatus.PENDING,
          total: checkoutRecord.total.toString(),
        },
      },
      tx,
    );
  }

  private async reserveDiscount(
    tx: Prisma.TransactionClient,
    customerId: string,
    rawCode: string,
    subtotal: Prisma.Decimal,
  ) {
    const code = rawCode.trim().toUpperCase();
    const discount = await tx.discount.findUnique({
      where: { code },
      include: { eligibleCustomers: { select: { customerId: true } } },
    });
    const now = new Date();

    if (!discount || !discount.isActive) {
      throw new BadRequestException('Discount code is invalid or inactive');
    }
    if (
      (discount.startsAt && discount.startsAt > now) ||
      (discount.endsAt && discount.endsAt < now)
    ) {
      throw new BadRequestException(
        'Discount code is outside its valid period',
      );
    }
    if (
      discount.eligibleCustomers.length > 0 &&
      !discount.eligibleCustomers.some(
        (entry) => entry.customerId === customerId,
      )
    ) {
      throw new BadRequestException(
        'Discount code is not available for this customer',
      );
    }
    if (subtotal.lessThan(discount.minOrderAmount)) {
      throw new BadRequestException(
        `Minimum order amount is ${discount.minOrderAmount.toFixed(2)}`,
      );
    }

    const existingUsage = await tx.discountUsage.findUnique({
      where: {
        discountId_customerId: {
          discountId: discount.id,
          customerId,
        },
      },
      select: { id: true },
    });
    if (existingUsage) {
      throw new BadRequestException(
        'Customer has already used this discount code',
      );
    }

    // Field-to-field usageLimit comparison must be atomic to avoid oversubscription.
    const reserved = await tx.$queryRaw<Array<{ id: string }>>`
      UPDATE "discounts"
      SET "usedCount" = "usedCount" + 1, "updatedAt" = NOW()
      WHERE "id" = ${discount.id}
        AND "isActive" = TRUE
        AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
      RETURNING "id"
    `;
    if (!reserved.length) {
      throw new BadRequestException(
        'Discount code usage limit has been reached',
      );
    }

    let amount =
      discount.type === 'PERCENTAGE'
        ? subtotal.mul(discount.value).div(100)
        : discount.value;
    if (
      discount.maxDiscountAmount &&
      amount.greaterThan(discount.maxDiscountAmount)
    ) {
      amount = discount.maxDiscountAmount;
    }
    if (amount.greaterThan(subtotal)) amount = subtotal;
    amount = amount.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    return { id: discount.id, code: discount.code, amount };
  }

  private async calculateShipping(
    tx: Prisma.TransactionClient,
    districtCity: string,
    subtotal: Prisma.Decimal,
  ) {
    const normalized = districtCity
      .trim()
      .replace(/\s+/g, ' ')
      .toLocaleLowerCase('en');
    const [zone, settings] = await Promise.all([
      tx.shippingZone.findUnique({ where: { districtCityKey: normalized } }),
      tx.shippingSettings.findUnique({ where: { id: 'default' } }),
    ]);
    if (!zone?.isActive) {
      throw new BadRequestException('Shipping is not available for this area');
    }
    const isFree =
      settings?.freeShippingThreshold !== null &&
      settings?.freeShippingThreshold !== undefined &&
      subtotal.greaterThanOrEqualTo(settings.freeShippingThreshold);
    return { fee: isFree ? new Prisma.Decimal(0) : zone.rate };
  }

  private async releaseReservedDiscount(
    tx: Prisma.TransactionClient,
    checkoutId: string,
  ): Promise<void> {
    const checkout = await tx.checkout.findUnique({
      where: { id: checkoutId },
      select: { discountId: true },
    });
    if (!checkout?.discountId) return;

    const deleted = await tx.discountUsage.deleteMany({
      where: {
        checkoutId,
        status: DiscountUsageStatus.RESERVED,
      },
    });
    if (deleted.count) {
      await tx.discount.updateMany({
        where: { id: checkout.discountId, usedCount: { gte: deleted.count } },
        data: { usedCount: { decrement: deleted.count } },
      });
    }
  }

  private toResponse(checkout: {
    id: string;
    status: CheckoutStatus;
    paymentMethod: PaymentMethod;
    paymentProvider: PaymentProvider;
    total: Prisma.Decimal;
    currency: string;
    expiresAt: Date;
    order?: { id: string } | null;
  }): CheckoutResponseDto {
    return {
      id: checkout.id,
      status: checkout.status,
      paymentMethod: checkout.paymentMethod,
      paymentProvider: checkout.paymentProvider,
      total: checkout.total.toString(),
      currency: checkout.currency,
      orderId: checkout.order?.id,
      expiresAt: checkout.expiresAt,
    };
  }
}
