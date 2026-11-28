/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { vi } from 'vitest';
import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import {
  CheckoutStatus,
  PaymentMethod,
  PaymentProvider,
  PaymentStatus,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { PaymentStrategyFactory } from '../../payments/strategies/payment-strategy.factory.js';
import { StockReservationService } from '../../stock-reservations/services/stock-reservation.service.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';
import { CheckoutService } from './checkout.service.js';

vi.mock('../../../infrastructure/database/prisma.service.js', () => ({
  PrismaService: class PrismaService {},
}));

describe('CheckoutService', () => {
  const createFixture = () => {
    const reservation = {
      id: 'reservation-1',
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      items: [
        {
          productId: 'product-1',
          variantId: null,
          productName: 'Test Product',
          quantity: 2,
          unitPrice: new Prisma.Decimal('50.00'),
          variantSku: null,
        },
      ],
    };
    const checkoutRecord = {
      id: 'checkout-1',
      status: CheckoutStatus.PAYMENT_PENDING,
      customerId: 'customer-1',
      reservationId: reservation.id,
      paymentMethod: PaymentMethod.CARD,
      paymentProvider: PaymentProvider.STRIPE,
      subtotal: new Prisma.Decimal('100.00'),
      promoDiscount: new Prisma.Decimal(0),
      discount: new Prisma.Decimal(0),
      discountCode: null,
      discountId: null,
      shippingFee: new Prisma.Decimal('10.00'),
      tax: new Prisma.Decimal(0),
      total: new Prisma.Decimal('110.00'),
      currency: 'BDT',
      shippingRecipientName: 'Test Customer',
      shippingPhone: '01700000000',
      shippingAddressLine: '1 Test Street',
      shippingArea: null,
      shippingDistrictCity: 'Dhaka',
      shippingPostalCode: null,
      shippingCountry: 'Bangladesh',
      expiresAt: reservation.expiresAt,
      sessionId: null,
      order: null,
      customer: { email: 'customer@example.com' },
      reservation: {
        ...reservation,
        items: reservation.items.map((item) => ({
          ...item,
          product: {
            images: [{ imageUrl: 'https://cdn.example.com/product-1.jpg' }],
          },
        })),
      },
    };

    const tx = {
      customerAddress: {
        findFirst: vi.fn().mockResolvedValue({
          recipientName: 'Test Customer',
          phone: '01700000000',
          addressLine: '1 Test Street',
          area: null,
          districtCity: 'Dhaka',
          postalCode: null,
          country: 'Bangladesh',
        }),
      },
      shippingZone: {
        findUnique: vi.fn().mockResolvedValue({
          rate: new Prisma.Decimal('10.00'),
          isActive: true,
        }),
      },
      shippingSettings: {
        findUnique: vi.fn().mockResolvedValue({ freeShippingThreshold: null }),
      },
      checkout: {
        create: vi.fn().mockResolvedValue({ id: 'checkout-1' }),
        findUniqueOrThrow: vi.fn().mockResolvedValue(checkoutRecord),
        update: vi.fn().mockImplementation(({ data }) => {
          Object.assign(checkoutRecord, data);
          return checkoutRecord;
        }),
      },
      product: {
        findMany: vi.fn().mockResolvedValue([{ id: 'product-1', options: [] }]),
      },
      productVariant: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      order: {
        create: vi.fn().mockResolvedValue({ id: 'order-1' }),
      },
      payment: {
        create: vi.fn().mockResolvedValue({ id: 'payment-1' }),
      },
      discountUsage: {
        create: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      cartItem: {
        deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      // Order number generation still uses the database sequence query.
      $queryRaw: vi.fn().mockResolvedValue([{ value: 42n }]),
    };

    const prisma = {
      cart: {
        findUnique: vi.fn().mockResolvedValue({
          items: [{ productId: 'product-1', variantId: null, quantity: 2 }],
        }),
      },
      customerAddress: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'address-1',
          recipientName: 'Test Customer',
          phone: '01700000000',
          addressLine: '1 Test Street',
          area: null,
          districtCity: 'Dhaka',
          postalCode: null,
          country: 'Bangladesh',
        }),
      },
      paymentGateway: {
        findUnique: vi.fn().mockResolvedValue({ isEnabled: true }),
      },
      checkout: {
        findFirst: vi.fn().mockResolvedValue(null),
        findUnique: vi.fn().mockResolvedValue(null),
        update: vi.fn().mockResolvedValue({}),
      },
      $transaction: vi.fn((callback: (transaction: never) => unknown) =>
        callback(tx as never),
      ),
    };

    const stockReservationService = {
      create: vi.fn().mockResolvedValue(reservation),
    };
    const stockReservationReleaseService = {
      release: vi.fn().mockResolvedValue(true),
      consumeInTransaction: vi.fn().mockResolvedValue(true),
    };
    const stripeStrategy = {
      assertConfigured: vi.fn(),
      getCheckoutSessionState: vi.fn().mockResolvedValue({
        status: 'open',
        paymentStatus: 'unpaid',
      }),
      retrieveCheckoutSession: vi
        .fn()
        .mockResolvedValue('https://checkout.stripe.test/session'),
      createStorefrontCheckoutSession: vi.fn().mockResolvedValue({
        sessionId: 'cs_test_123',
        checkoutUrl: 'https://checkout.stripe.test/session',
      }),
      expireCheckoutSession: vi.fn().mockResolvedValue(undefined),
    };
    const paymentStrategyFactory = {
      get: vi.fn().mockReturnValue(stripeStrategy),
    };
    const configService = {
      get: vi.fn().mockReturnValue('https://store.example'),
    };
    const createActivityLog = {
      execute: vi.fn().mockResolvedValue({}),
    };

    const service = new CheckoutService(
      prisma as unknown as PrismaService,
      configService as never,
      createActivityLog as never,
      paymentStrategyFactory as unknown as PaymentStrategyFactory,
      stockReservationService as unknown as StockReservationService,
      stockReservationReleaseService as unknown as StockReservationReleaseService,
    );

    return {
      service,
      prisma,
      stockReservationService,
      tx,
      stripeStrategy,
      stockReservationReleaseService,
    };
  };

  it('starts online payment with a Checkout and no Order or Payment', async () => {
    const { service, tx, prisma, stripeStrategy } = createFixture();

    const result = await service.create(
      {
        shippingAddressId: '00000000-0000-4000-8000-000000000001',
        paymentMethod: 'CARD',
      },
      'customer-1',
    );

    expect(result.id).toBe('checkout-1');
    expect(result.status).toBe(CheckoutStatus.PAYMENT_PENDING);
    expect(result.checkoutUrl).toBe('https://checkout.stripe.test/session');
    expect(tx.checkout.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: CheckoutStatus.PAYMENT_PENDING,
          paymentProvider: PaymentProvider.STRIPE,
          total: new Prisma.Decimal('110.00'),
        }),
      }),
    );
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
    expect(stripeStrategy.createStorefrontCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        customerEmail: 'customer@example.com',
        lineItems: [
          expect.objectContaining({
            imageUrl: 'https://cdn.example.com/product-1.jpg',
          }),
        ],
      }),
    );
    expect(prisma.checkout.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { sessionId: 'cs_test_123' },
      }),
    );
  });

  it('reuses an existing active Checkout for an unchanged cart and shipping address', async () => {
    const { service, prisma, stockReservationService, stripeStrategy } =
      createFixture();
    prisma.checkout.findFirst.mockResolvedValue({
      id: 'checkout-1',
      status: CheckoutStatus.PAYMENT_PENDING,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      paymentMethod: PaymentMethod.CARD,
      paymentProvider: PaymentProvider.STRIPE,
      total: new Prisma.Decimal('110.00'),
      currency: 'BDT',
      discountCode: null,
      shippingRecipientName: 'Test Customer',
      shippingPhone: '01700000000',
      shippingAddressLine: '1 Test Street',
      shippingArea: null,
      shippingDistrictCity: 'Dhaka',
      shippingPostalCode: null,
      shippingCountry: 'Bangladesh',
      sessionId: 'cs_test_123',
      reservation: {
        items: [{ productId: 'product-1', variantId: null, quantity: 2 }],
      },
    });

    const result = await service.create(
      {
        shippingAddressId: '00000000-0000-4000-8000-000000000001',
        paymentMethod: 'CARD',
      },
      'customer-1',
    );

    expect(result.id).toBe('checkout-1');
    expect(result.checkoutUrl).toBe('https://checkout.stripe.test/session');
    expect(stockReservationService.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(
      stripeStrategy.createStorefrontCheckoutSession,
    ).not.toHaveBeenCalled();
  });

  it('creates a real pending Order and COD Payment immediately for cash checkout', async () => {
    const { service, tx, stripeStrategy, stockReservationReleaseService } =
      createFixture();

    const result = await service.create(
      {
        shippingAddressId: '00000000-0000-4000-8000-000000000001',
        paymentMethod: 'CASH',
      },
      'customer-1',
    );

    expect(result.status).toBe(CheckoutStatus.COMPLETED);
    expect(
      stockReservationReleaseService.consumeInTransaction,
    ).toHaveBeenCalled();
    expect(tx.order.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'PENDING',
          paymentStatus: PaymentStatus.PENDING,
          checkoutId: 'checkout-1',
        }),
      }),
    );
    expect(tx.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          orderId: 'order-1',
          method: PaymentMethod.CASH,
          provider: PaymentProvider.MANUAL,
          status: PaymentStatus.PENDING,
        }),
      }),
    );
    expect(
      stripeStrategy.createStorefrontCheckoutSession,
    ).not.toHaveBeenCalled();
    expect(tx.cartItem.deleteMany).toHaveBeenCalled();
  });
});
