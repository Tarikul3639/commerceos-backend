import { config } from 'dotenv';
import Stripe from 'stripe';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';
import { CheckoutService } from '../src/modules/checkouts/services/checkout.service.js';
import { HandleStripeCheckoutWebhookService } from '../src/modules/checkouts/services/handle-stripe-checkout-webhook.service.js';
import { CheckoutExpiryService } from '../src/modules/checkouts/services/checkout-expiry.service.js';
import { AdminCheckoutService } from '../src/modules/checkouts/services/admin-checkout.service.js';
import { StockReservationService } from '../src/modules/stock-reservations/services/stock-reservation.service.js';
import { StockReservationReleaseService } from '../src/modules/stock-reservations/services/stock-reservation-release.service.js';
import { toStripeMinorUnits } from '../src/infrastructure/payment-gateways/stripe/stripe.mapper.js';
import type { StripeStrategy } from '../src/infrastructure/payment-gateways/stripe/stripe.strategy.js';
import type { CreateActivityLogService } from '../src/modules/activity-logs/services/create-activity-log.service.js';

config({ path: ['.env.local', '.env.prod', '.env'] });
config();

const prisma = new PrismaService();
const createdCheckoutIds: string[] = [];
const webhookEventIds: string[] = [];
let originalCartItems: Array<{
  productId: string;
  variantId: string | null;
  quantity: number;
}> = [];
let cartId = '';
let customerId = '';
let manualGatewayWasEnabled = false;
let stripeGatewayWasEnabled = false;
let lateStockRestore: {
  variantId?: string;
  productId?: string;
  stock: number;
} | null = null;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function restoreCartIfEmpty() {
  const count = await prisma.cartItem.count({ where: { cartId } });
  if (count === 0 && originalCartItems.length) {
    await prisma.cartItem.createMany({
      data: originalCartItems.map((item) => ({ ...item, cartId })),
    });
  }
}

async function main() {
  await prisma.$connect();

  const fixture = await prisma.customer.findFirst({
    where: {
      deletedAt: null,
      cart: { is: { items: { some: {} } } },
      addresses: { some: {} },
    },
    include: { cart: { include: { items: true } }, addresses: { take: 1 } },
  });
  assert(
    fixture?.cart && fixture.cart.items.length,
    'No seeded customer cart fixture found.',
  );
  assert(fixture.addresses.length, 'No seeded customer address fixture found.');

  customerId = fixture.id;
  cartId = fixture.cart.id;
  originalCartItems = fixture.cart.items.map(
    ({ productId, variantId, quantity }) => ({
      productId,
      variantId,
      quantity,
    }),
  );

  const [manualGateway, stripeGateway] = await Promise.all([
    prisma.paymentGateway.findUniqueOrThrow({ where: { provider: 'MANUAL' } }),
    prisma.paymentGateway.findUniqueOrThrow({ where: { provider: 'STRIPE' } }),
  ]);
  manualGatewayWasEnabled = manualGateway.isEnabled;
  stripeGatewayWasEnabled = stripeGateway.isEnabled;
  await prisma.paymentGateway.update({
    where: { provider: 'MANUAL' },
    data: { isEnabled: true },
  });
  await prisma.paymentGateway.update({
    where: { provider: 'STRIPE' },
    data: { isEnabled: true },
  });

  const release = new StockReservationReleaseService(prisma);
  const reservations = new StockReservationService(prisma, release);
  const activityLog = {
    execute: () => Promise.resolve(undefined),
  } as unknown as CreateActivityLogService;
  const sessionIds = new Map<string, string>();
  const fakeStripe = {
    assertConfigured() {},
    createStorefrontCheckoutSession(input: { checkoutId: string }) {
      const sessionId = `cs_smoke_${input.checkoutId}`;
      sessionIds.set(input.checkoutId, sessionId);
      return Promise.resolve({
        sessionId,
        checkoutUrl: `https://stripe.test/${sessionId}`,
      });
    },
    async expireCheckoutSession() {},
    getCheckoutSessionState() {
      return Promise.resolve({
        status: 'open' as const,
        paymentStatus: 'unpaid' as const,
      });
    },
    retrieveCheckoutSession(sessionId: string) {
      return Promise.resolve(`https://stripe.test/${sessionId}`);
    },
    refundPaymentIntent() {
      return Promise.resolve('re_smoke_refund');
    },
  } as unknown as StripeStrategy;

  const checkoutService = new CheckoutService(
    prisma,
    new ConfigService({ app: { storefrontUrl: 'https://storefront.test' } }),
    activityLog,
    fakeStripe,
    reservations,
    release,
  );
  const webhookService = new HandleStripeCheckoutWebhookService(
    prisma,
    fakeStripe,
    activityLog,
    release,
  );
  const expiryService = new CheckoutExpiryService(prisma, fakeStripe, release);
  const adminCheckoutService = new AdminCheckoutService(
    prisma,
    { sendMail: () => Promise.resolve(undefined) } as never,
    new ConfigService({ app: { storefrontUrl: 'https://storefront.test' } }),
  );

  // COD: the real DB transaction must create one Order + pending Payment and consume stock.
  const cod = await checkoutService.create(
    { shippingAddressId: fixture.addresses[0].id, paymentMethod: 'CASH' },
    customerId,
  );
  createdCheckoutIds.push(cod.id);
  const codRecord = await prisma.checkout.findUniqueOrThrow({
    where: { id: cod.id },
    include: { order: true, reservation: true },
  });
  assert(codRecord.status === 'COMPLETED', 'COD Checkout was not completed.');
  assert(Boolean(codRecord.order), 'COD Checkout did not create its Order.');
  assert(
    codRecord.reservation.status === 'CONSUMED',
    'COD reservation was not consumed.',
  );
  const codPayment = await prisma.payment.findFirstOrThrow({
    where: { orderId: codRecord.order!.id },
  });
  assert(
    codPayment.status === 'PENDING' && codPayment.method === 'CASH',
    'COD Payment state is incorrect.',
  );
  assert(
    (await prisma.cartItem.count({ where: { cartId } })) === 0,
    'COD did not clear the server cart.',
  );
  console.log('PASS: DB-backed COD order/payment/reservation/cart lifecycle.');

  // Restore the same cart snapshot for the online scenarios.
  await restoreCartIfEmpty();

  // Stripe paid webhook: settle once, then replay the exact event and assert idempotency.
  const online = await checkoutService.create(
    { shippingAddressId: fixture.addresses[0].id, paymentMethod: 'CARD' },
    customerId,
  );
  createdCheckoutIds.push(online.id);
  assert(Boolean(online.checkoutUrl), 'Stripe Checkout URL was not created.');
  const onlineRecord = await prisma.checkout.findUniqueOrThrow({
    where: { id: online.id },
  });
  const sessionId = sessionIds.get(online.id)!;
  const eventId = `evt_smoke_paid_${online.id}`;
  webhookEventIds.push(eventId);
  const paidSession = {
    id: sessionId,
    object: 'checkout.session',
    mode: 'payment',
    payment_status: 'paid',
    amount_total: toStripeMinorUnits(onlineRecord.total.toString()),
    currency: onlineRecord.currency.toLowerCase(),
    client_reference_id: online.id,
    metadata: { checkoutId: online.id },
    payment_intent: `pi_smoke_${online.id}`,
  } as unknown as Stripe.Checkout.Session;
  const paidEvent = {
    id: eventId,
    object: 'event',
    type: 'checkout.session.completed',
    data: { object: paidSession },
  } as Stripe.Event;
  await webhookService.execute(paidEvent);
  await webhookService.execute(paidEvent);
  const settled = await prisma.checkout.findUniqueOrThrow({
    where: { id: online.id },
    include: { order: true, reservation: true },
  });
  assert(
    settled.status === 'COMPLETED' && Boolean(settled.order),
    'Stripe paid webhook did not create the Order.',
  );
  assert(
    settled.reservation.status === 'CONSUMED',
    'Stripe paid webhook did not consume inventory.',
  );
  assert(
    (await prisma.order.count({ where: { checkoutId: online.id } })) === 1,
    'Duplicate webhook created more than one Order.',
  );
  assert(
    (await prisma.payment.count({
      where: { orderId: settled.order!.id, status: 'PAID' },
    })) === 1,
    'Paid Payment record is missing or duplicated.',
  );
  assert(
    (await prisma.cartItem.count({ where: { cartId } })) === 0,
    'Stripe settlement did not clear the server cart.',
  );
  console.log(
    'PASS: DB-backed Stripe paid webhook, Order creation and duplicate-event idempotency.',
  );

  await restoreCartIfEmpty();

  // Async failure: close the Checkout and release its reservation without creating an Order.
  const failed = await checkoutService.create(
    { shippingAddressId: fixture.addresses[0].id, paymentMethod: 'CARD' },
    customerId,
  );
  createdCheckoutIds.push(failed.id);
  const failedSessionId = sessionIds.get(failed.id)!;
  const failedEventId = `evt_smoke_failed_${failed.id}`;
  webhookEventIds.push(failedEventId);
  await webhookService.execute({
    id: failedEventId,
    object: 'event',
    type: 'checkout.session.async_payment_failed',
    data: {
      object: {
        id: failedSessionId,
        object: 'checkout.session',
        metadata: { checkoutId: failed.id },
      } as unknown as Stripe.Checkout.Session,
    },
  } as Stripe.Event);
  const failedRecord = await prisma.checkout.findUniqueOrThrow({
    where: { id: failed.id },
    include: { reservation: true },
  });
  assert(
    failedRecord.status === 'EXPIRED',
    'Async failure did not expire Checkout.',
  );
  assert(
    failedRecord.reservation.status === 'RELEASED',
    'Async failure did not release stock.',
  );
  assert(
    !(await prisma.order.findFirst({ where: { checkoutId: failed.id } })),
    'Async failure created an Order.',
  );
  console.log('PASS: DB-backed async payment failure and reservation release.');

  const recovery = await adminCheckoutService.sendRecoveryEmail(failed.id);
  assert(recovery.sent, 'Admin recovery email action did not report success.');
  const recovered = await prisma.checkout.findUniqueOrThrow({
    where: { id: failed.id },
  });
  assert(
    Boolean(recovered.recoveryEmailSentAt),
    'Recovery email timestamp was not persisted.',
  );
  let duplicateRecoveryBlocked = false;
  try {
    await adminCheckoutService.sendRecoveryEmail(failed.id);
  } catch {
    duplicateRecoveryBlocked = true;
  }
  assert(duplicateRecoveryBlocked, 'A second recovery email was not blocked.');
  console.log(
    'PASS: DB-backed one-time abandoned-checkout recovery email claim.',
  );

  await restoreCartIfEmpty();

  // Expiry worker: force a pending checkout past its deadline and verify atomic release.
  const expiring = await checkoutService.create(
    { shippingAddressId: fixture.addresses[0].id, paymentMethod: 'CARD' },
    customerId,
  );
  createdCheckoutIds.push(expiring.id);
  const expiringRecord = await prisma.checkout.findUniqueOrThrow({
    where: { id: expiring.id },
    include: { reservation: { include: { items: true } } },
  });
  const past = new Date(Date.now() - 60_000);
  await prisma.$transaction([
    prisma.checkout.update({
      where: { id: expiring.id },
      data: { expiresAt: past },
    }),
    prisma.stockReservation.update({
      where: { id: expiringRecord.reservationId },
      data: { expiresAt: past },
    }),
  ]);
  const expiryResult = await expiryService.processExpired(new Date());
  const expired = await prisma.checkout.findUniqueOrThrow({
    where: { id: expiring.id },
    include: { reservation: true },
  });
  assert(
    expiryResult.expiredCount >= 1,
    'Expiry processor did not expire the pending Checkout.',
  );
  assert(
    expired.status === 'EXPIRED' && expired.reservation.status === 'EXPIRED',
    'Expiry did not release reservation.',
  );
  console.log('PASS: DB-backed checkout expiry and inventory release.');

  // A late paid event after inventory is exhausted must refund, not create an Order.
  const lateItem = expiringRecord.reservation.items[0];
  const originalLateStock = lateItem.variantId
    ? (
        await prisma.productVariant.findUniqueOrThrow({
          where: { id: lateItem.variantId },
          select: { stock: true },
        })
      ).stock
    : (
        await prisma.product.findUniqueOrThrow({
          where: { id: lateItem.productId },
          select: { stock: true },
        })
      ).stock;
  lateStockRestore = {
    ...(lateItem.variantId
      ? { variantId: lateItem.variantId }
      : { productId: lateItem.productId }),
    stock: originalLateStock,
  };
  if (lateItem.variantId) {
    await prisma.productVariant.update({
      where: { id: lateItem.variantId },
      data: { stock: 0 },
    });
  } else {
    await prisma.product.update({
      where: { id: lateItem.productId },
      data: { stock: 0 },
    });
  }
  const lateRecord = await prisma.checkout.findUniqueOrThrow({
    where: { id: expiring.id },
  });
  const lateEventId = `evt_smoke_late_${expiring.id}`;
  webhookEventIds.push(lateEventId);
  await webhookService.execute({
    id: lateEventId,
    object: 'event',
    type: 'checkout.session.completed',
    data: {
      object: {
        id: sessionIds.get(expiring.id)!,
        object: 'checkout.session',
        mode: 'payment',
        payment_status: 'paid',
        amount_total: toStripeMinorUnits(lateRecord.total.toString()),
        currency: lateRecord.currency.toLowerCase(),
        client_reference_id: expiring.id,
        metadata: { checkoutId: expiring.id },
        payment_intent: `pi_smoke_late_${expiring.id}`,
      } as unknown as Stripe.Checkout.Session,
    },
  } as Stripe.Event);
  if (lateItem.variantId) {
    await prisma.productVariant.update({
      where: { id: lateItem.variantId },
      data: { stock: originalLateStock },
    });
  } else {
    await prisma.product.update({
      where: { id: lateItem.productId },
      data: { stock: originalLateStock },
    });
  }
  lateStockRestore = null;
  const refundedLateCheckout = await prisma.checkout.findUniqueOrThrow({
    where: { id: expiring.id },
  });
  assert(
    refundedLateCheckout.status === 'CANCELLED' &&
      Boolean(refundedLateCheckout.refundId),
    'Late payment without stock was not refunded.',
  );
  assert(
    !(await prisma.order.findFirst({ where: { checkoutId: expiring.id } })),
    'Late payment without stock created an Order.',
  );
  console.log(
    'PASS: DB-backed late-payment inventory failure and idempotent refund state.',
  );
}

async function cleanup() {
  if (lateStockRestore?.variantId) {
    await prisma.productVariant.update({
      where: { id: lateStockRestore.variantId },
      data: { stock: lateStockRestore.stock },
    });
    lateStockRestore = null;
  } else if (lateStockRestore?.productId) {
    await prisma.product.update({
      where: { id: lateStockRestore.productId },
      data: { stock: lateStockRestore.stock },
    });
    lateStockRestore = null;
  }

  for (const checkoutId of createdCheckoutIds.reverse()) {
    const checkout = await prisma.checkout.findUnique({
      where: { id: checkoutId },
      include: { reservation: { include: { items: true } }, order: true },
    });
    if (!checkout) continue;

    if (checkout.order) {
      await prisma.payment.deleteMany({
        where: { orderId: checkout.order.id },
      });
      await prisma.orderItem.deleteMany({
        where: { orderId: checkout.order.id },
      });
      await prisma.order.delete({ where: { id: checkout.order.id } });
    }

    await prisma.discountUsage.deleteMany({ where: { checkoutId } });
    await prisma.checkout.delete({ where: { id: checkoutId } });
    if (checkout.reservation) {
      // Only CONSUMED/ACTIVE reservations still hold decremented inventory.
      // RELEASED and EXPIRED reservations already restored their stock.
      if (
        checkout.reservation.status === 'CONSUMED' ||
        checkout.reservation.status === 'ACTIVE'
      ) {
        for (const item of checkout.reservation.items) {
          if (item.variantId) {
            await prisma.productVariant.update({
              where: { id: item.variantId },
              data: { stock: { increment: item.quantity } },
            });
          } else {
            await prisma.product.update({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }
      await prisma.stockReservationItem.deleteMany({
        where: { reservationId: checkout.reservationId },
      });
      await prisma.stockReservation.delete({
        where: { id: checkout.reservationId },
      });
    }
  }

  if (webhookEventIds.length) {
    await prisma.webhookEvent.deleteMany({
      where: { eventId: { in: webhookEventIds } },
    });
  }
  if (cartId) {
    await prisma.cartItem.deleteMany({ where: { cartId } });
    if (originalCartItems.length) {
      await prisma.cartItem.createMany({
        data: originalCartItems.map((item) => ({ ...item, cartId })),
      });
    }
  }
  if (customerId) {
    await prisma.paymentGateway.update({
      where: { provider: 'MANUAL' },
      data: { isEnabled: manualGatewayWasEnabled },
    });
    await prisma.paymentGateway.update({
      where: { provider: 'STRIPE' },
      data: { isEnabled: stripeGatewayWasEnabled },
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error('Checkout DB smoke test failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await cleanup();
    } finally {
      await prisma.$disconnect();
    }
  });
