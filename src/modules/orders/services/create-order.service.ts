import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { StockReservationStatus } from '../../../infrastructure/database/generated/prisma/enums.js';
import {
  ActivityModule,
  ActivityType,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { CreateActivityLogService } from '../../activity-logs/services/create-activity-log.service.js';
import { MessagingEventPublisher } from '../../messaging/events/messaging-event.publisher.js';
import { MESSAGE_CONTEXT_EVENT_NAMES } from '../../messaging/core/constants/message-context-event.constants.js';
import { RecipientType } from '../../messaging/core/enums/recipient-type.enum.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { getEffectiveProductPrice } from '../../catalog/products/utils/effective-product-price.util.js';
import { CreateOrderDto } from '../dto/requests/create-order.dto.js';
import { OrderResponseDto } from '../dto/responses/order-response.dto.js';
import { mapOrderItem } from '../utils/order-item.mapper.js';
import { allocateOrderDiscount } from '../utils/allocate-order-discount.util.js';
import {
  mapOrderResponse,
  ORDER_RESPONSE_INCLUDE,
} from '../utils/order-response.mapper.js';
import { generateOrderNumber } from '../utils/order-number.generator.js';

const ORDER_PRODUCT_SELECT = {
  id: true,
  name: true,
  stock: true,
  sellingPrice: true,
  productDiscount: true,
  options: true,
  variants: {
    where: { deletedAt: null },
    select: { id: true },
    take: 1,
  },
} satisfies Prisma.ProductSelect;

type OrderProduct = Prisma.ProductGetPayload<{
  select: typeof ORDER_PRODUCT_SELECT;
}>;

type ReservationItem = {
  productId: string;
  variantId: string | null;
  quantity: number;
  unitPrice: Prisma.Decimal;
};

type PromoDiscount = {
  discountId: string | null;
  discountCode: string | null;
  amount: Prisma.Decimal;
};

@Injectable()
export class CreateOrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly createActivityLog: CreateActivityLogService,
    private readonly configService: ConfigService,
    private readonly messagingEvents: MessagingEventPublisher,
  ) {}

  async execute(
    dto: CreateOrderDto,
    userId: string | null,
  ): Promise<OrderResponseDto> {
    await this.validateCustomer(dto.customerId);
    this.validateUniqueItems(dto.items);

    const creation = await this.prisma.$transaction(
      (tx) => this.createOrder(tx, dto, userId),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: creation.orderId },
      include: ORDER_RESPONSE_INCLUDE,
    });

    // Storefront order creation is audited here because it has no admin controller action.
    await this.createActivityLog.execute({
      type: ActivityType.CREATE,
      module: ActivityModule.ORDER,
      action: 'CREATE_ORDER',
      description: `Order ${order.orderNumber} was created`,
      entityType: 'Order',
      entityId: order.id,
      userId,
      newValue: {
        orderNumber: order.orderNumber,
        status: order.status,
        paymentStatus: order.paymentStatus,
        total: order.total.toString(),
      },
    });

    for (const item of creation.stockOutItems) {
      this.messagingEvents.stockOut({
        recipient: { type: RecipientType.USER },
        templateVariables: {
          appName: this.configService.getOrThrow<string>('app.name'),
          productName: item.productName,
          sku: item.sku ?? 'N/A',
          year: new Date().getFullYear(),
        },
        context: {
          entityType: item.entityType,
          entityId: item.id,
          triggeredById: userId ?? undefined,
        },
        idempotencyKey:
          'stock-out:order:' + order.id + ':' + item.entityType + ':' + item.id,
      });
    }

    this.messagingEvents.orderCreated({
      recipient: {
        type: RecipientType.CUSTOMER,
        id: order.customer.id,
        name: order.customer.name,
        email: order.customer.email,
        phone: order.customer.phone ?? undefined,
      },
      templateVariables: {
        appName: this.configService.getOrThrow<string>('app.name'),
        customerName: order.customer.name,
        orderNumber: order.orderNumber,
        orderDate: order.createdAt.toLocaleDateString('en-US'),
        paymentMethod: order.payments[0]?.method ?? 'N/A',
        paymentStatus: order.paymentStatus,
        total: order.total.toString(),
        orderUrl: `${this.configService.getOrThrow<string>('app.storefrontUrl')}/account/orders/${order.id}`,
        year: new Date().getFullYear(),
      },
      context: {
        eventName: MESSAGE_CONTEXT_EVENT_NAMES.ORDER_CREATED,
        entityType: 'Order',
        entityId: order.id,
        triggeredById: userId ?? undefined,
      },
      idempotencyKey: `order-created:${order.id}`,
    });

    return mapOrderResponse(order);
  }

  private async validateCustomer(customerId: string): Promise<void> {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, deletedAt: null },
      select: { id: true },
    });

    if (!customer) throw new NotFoundException('Customer not found');
  }

  private validateUniqueItems(items: CreateOrderDto['items']): void {
    const keys = items.map(({ productId, variantId }) =>
      this.getItemKey(productId, variantId),
    );

    if (new Set(keys).size !== keys.length) {
      throw new BadRequestException(
        'Duplicate product variants are not allowed',
      );
    }
  }

  private async createOrder(
    tx: Prisma.TransactionClient,
    dto: CreateOrderDto,
    userId: string | null,
  ): Promise<{
    orderId: string;
    stockOutItems: Array<{
      id: string;
      entityType: 'Product' | 'ProductVariant';
      productName: string;
      sku: string | null;
    }>;
  }> {
    const reservation = await this.getActiveReservation(tx, dto);
    if (reservation) {
      this.validateReservationItems(dto.items, reservation.items);
    }

    const productIds = [
      ...new Set(dto.items.map(({ productId }) => productId)),
    ];
    const products = await tx.product.findMany({
      where: { id: { in: productIds }, deletedAt: null },
      select: ORDER_PRODUCT_SELECT,
    });

    if (products.length !== productIds.length) {
      throw new BadRequestException(
        'One or more products not found or inactive',
      );
    }

    const productsById = new Map(
      products.map((product) => [product.id, product]),
    );
    const reservedItems = new Map(
      (reservation?.items ?? []).map((item) => [
        this.getItemKey(item.productId, item.variantId),
        item,
      ]),
    );

    const { subtotal, orderItems, stockOutItems } = await this.buildOrderItems(
      tx,
      dto.items,
      productsById,
      reservedItems,
      Boolean(reservation),
    );

    const promo = await this.calculatePromoDiscount(tx, dto, subtotal);
    const tax = new Prisma.Decimal(dto.tax ?? '0');
    const total = subtotal.minus(promo.amount).plus(tax);
    const discountAllocations = allocateOrderDiscount(
      orderItems.map((item) => ({
        quantity: item.quantity,
        unitPrice: item.unitPrice as Prisma.Decimal,
      })),
      promo.amount,
    );
    this.validateOrderTotals(tax, total);

    const [orderNumber, shippingAddress] = await Promise.all([
      generateOrderNumber(tx),
      this.getShippingAddress(tx, dto),
    ]);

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
        discount: promo.amount,
        promoDiscount: new Prisma.Decimal(0),
        discountCode: promo.discountCode,
        discountId: promo.discountId,
        tax,
        total,
        customerId: dto.customerId,
        userId,
        ...(reservation && { stockReservationId: reservation.id }),
        orderItems: {
          create: orderItems.map((item, index) => ({
            ...item,
            discountAllocated: discountAllocations[index],
          })),
        },
      },
      select: { id: true },
    });

    if (promo.discountId) {
      await tx.discountUsage.create({
        data: {
          discountId: promo.discountId,
          customerId: dto.customerId,
          orderId: order.id,
          amount: promo.amount,
          status: 'CONSUMED',
        },
      });
    }

    return { orderId: order.id, stockOutItems };
  }

  private async getActiveReservation(
    tx: Prisma.TransactionClient,
    dto: CreateOrderDto,
  ) {
    if (!dto.reservationId) return null;

    const reservation = await tx.stockReservation.findFirst({
      where: {
        id: dto.reservationId,
        customerId: dto.customerId,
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

    return reservation;
  }

  private validateReservationItems(
    requested: CreateOrderDto['items'],
    reserved: ReservationItem[],
  ): void {
    if (!reserved.length) return;

    const comparableKeys = (
      items: Array<{
        productId: string;
        variantId?: string | null;
        quantity: number;
      }>,
    ) =>
      items
        .map(
          ({ productId, variantId, quantity }) =>
            this.getItemKey(productId, variantId) + ':' + quantity,
        )
        .sort();

    const requestedKeys = comparableKeys(requested);
    const reservedKeys = comparableKeys(reserved);

    if (
      requestedKeys.length !== reservedKeys.length ||
      requestedKeys.some((key, index) => key !== reservedKeys[index])
    ) {
      throw new BadRequestException(
        'Stock reservation items do not match the order',
      );
    }
  }

  private async buildOrderItems(
    tx: Prisma.TransactionClient,
    items: CreateOrderDto['items'],
    products: Map<string, OrderProduct>,
    reservedItems: Map<string, ReservationItem>,
    hasReservation: boolean,
  ): Promise<{
    subtotal: Prisma.Decimal;
    orderItems: Prisma.OrderItemCreateWithoutOrderInput[];
    stockOutItems: Array<{
      id: string;
      entityType: 'Product' | 'ProductVariant';
      productName: string;
      sku: string | null;
    }>;
  }> {
    const variantIds = items
      .map(({ variantId }) => variantId)
      .filter((id): id is string => Boolean(id));

    // Fetch selected variants in one query rather than querying once per line item.
    const variants = variantIds.length
      ? await tx.productVariant.findMany({
          where: {
            id: { in: variantIds },
            productId: { in: [...products.keys()] },
            isActive: true,
            deletedAt: null,
          },
          select: {
            id: true,
            productId: true,
            sku: true,
            stock: true,
            options: true,
          },
        })
      : [];

    const variantsById = new Map(
      variants.map((variant) => [variant.id, variant]),
    );
    let subtotal = new Prisma.Decimal(0);
    const orderItems: Prisma.OrderItemCreateWithoutOrderInput[] = [];
    const stockOutItems: Array<{
      id: string;
      entityType: 'Product' | 'ProductVariant';
      productName: string;
      sku: string | null;
    }> = [];

    for (const item of items) {
      const product = products.get(item.productId);
      if (!product) {
        throw new BadRequestException('Product not found or inactive');
      }

      if (!item.variantId && product.variants.length) {
        throw new BadRequestException(
          'Please select an option for ' + product.name,
        );
      }

      const variant = item.variantId
        ? variantsById.get(item.variantId)
        : undefined;

      if (
        item.variantId &&
        (!variant || variant.productId !== item.productId)
      ) {
        throw new NotFoundException('Product variant not found or inactive');
      }

      const reservedItem = reservedItems.get(
        this.getItemKey(item.productId, item.variantId),
      );
      const price =
        reservedItem?.unitPrice ??
        getEffectiveProductPrice(product.sellingPrice, product.productDiscount);

      const orderItem = mapOrderItem(
        item,
        product.options,
        variant,
        price,
        product.name,
      );
      subtotal = subtotal.plus(orderItem.subtotal as Prisma.Decimal);
      orderItems.push(orderItem);

      if (!hasReservation) {
        const depleted = await this.decrementStock(
          tx,
          item,
          product.name,
          variant,
          product.stock,
        );
        if (depleted) {
          stockOutItems.push({
            id: variant?.id ?? product.id,
            entityType: variant ? 'ProductVariant' : 'Product',
            productName: product.name,
            sku: variant?.sku ?? null,
          });
        }
      }
    }

    return { subtotal, orderItems, stockOutItems };
  }

  private async decrementStock(
    tx: Prisma.TransactionClient,
    item: CreateOrderDto['items'][number],
    productName: string,
    variant: { id: string; stock: number; sku: string } | undefined,
    productStock: number,
  ): Promise<boolean> {
    const result = variant
      ? await tx.productVariant.updateMany({
          where: {
            id: variant.id,
            stock: { gte: item.quantity },
            isActive: true,
            deletedAt: null,
          },
          data: { stock: { decrement: item.quantity } },
        })
      : await tx.product.updateMany({
          where: {
            id: item.productId,
            stock: { gte: item.quantity },
            deletedAt: null,
            variants: { none: { deletedAt: null } },
          },
          data: { stock: { decrement: item.quantity } },
        });

    if (result.count) {
      return (variant?.stock ?? productStock) === item.quantity;
    }

    throw new BadRequestException(
      variant
        ? 'Insufficient stock for variant ' + variant.id
        : 'Insufficient stock for ' + productName,
    );
  }

  private async calculatePromoDiscount(
    tx: Prisma.TransactionClient,
    dto: CreateOrderDto,
    subtotal: Prisma.Decimal,
  ): Promise<PromoDiscount> {
    if (!dto.promoCode?.trim()) {
      return {
        discountId: null,
        discountCode: null,
        amount: new Prisma.Decimal(0),
      };
    }

    const promo = await tx.discount.findUnique({
      where: { code: dto.promoCode.trim().toUpperCase() },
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
        ({ customerId }) => customerId === dto.customerId,
      )
    ) {
      throw new BadRequestException(
        'Promo code is not available for this customer',
      );
    }

    const customerUsage = await tx.discountUsage.findUnique({
      where: {
        discountId_customerId: {
          discountId: promo.id,
          customerId: dto.customerId,
        },
      },
      select: { id: true },
    });
    if (customerUsage) {
      throw new BadRequestException(
        'Customer has already used this promo code',
      );
    }

    // Reserve the usage slot atomically; the surrounding order transaction
    // rolls this counter back if order creation or usage recording fails.
    const reserved = await tx.$queryRaw<Array<{ id: string }>>`
      UPDATE "discounts"
      SET "usedCount" = "usedCount" + 1, "updatedAt" = NOW()
      WHERE "id" = ${promo.id}
        AND "isActive" = TRUE
        AND ("usageLimit" IS NULL OR "usedCount" < "usageLimit")
      RETURNING "id"
    `;
    if (!reserved.length) {
      throw new BadRequestException('Promo code usage limit has been reached');
    }

    if (subtotal.lessThan(promo.minOrderAmount)) {
      throw new BadRequestException(
        'Minimum order amount is ' + promo.minOrderAmount.toFixed(2),
      );
    }

    let amount =
      promo.type === 'PERCENTAGE'
        ? subtotal.mul(promo.value).div(100)
        : promo.value;

    if (
      promo.maxDiscountAmount &&
      amount.greaterThan(promo.maxDiscountAmount)
    ) {
      amount = promo.maxDiscountAmount;
    }
    if (amount.greaterThan(subtotal)) amount = subtotal;
    amount = amount.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

    return {
      discountId: promo.id,
      discountCode: promo.code,
      amount,
    };
  }

  private validateOrderTotals(
    tax: Prisma.Decimal,
    total: Prisma.Decimal,
  ): void {
    if (tax.lessThan(0)) {
      throw new BadRequestException('Tax cannot be negative');
    }
    if (total.lessThan(0)) {
      throw new BadRequestException('Order total cannot be negative');
    }
  }

  private async getShippingAddress(
    tx: Prisma.TransactionClient,
    dto: CreateOrderDto,
  ) {
    if (!dto.shippingAddressId) return null;

    const address = await tx.customerAddress.findFirst({
      where: {
        id: dto.shippingAddressId,
        customerId: dto.customerId,
      },
    });

    if (!address) throw new NotFoundException('Shipping address not found');
    return address;
  }

  private getItemKey(productId: string, variantId?: string | null): string {
    return productId + ':' + (variantId ?? '');
  }
}
