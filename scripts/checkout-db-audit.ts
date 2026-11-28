import { config } from 'dotenv';
import { PrismaService } from '../src/infrastructure/database/prisma.service.js';

// Load the same local development environment files as the Prisma seed runner.
config({ path: ['.env.local', '.env.prod', '.env'] });
config();

const prisma = new PrismaService();

async function main() {
  await prisma.$connect();

  const [
    customerCount,
    productCount,
    addressCount,
    shippingZoneCount,
    paymentGateways,
    shippingSettings,
    pendingCheckouts,
    abandonedCheckouts,
  ] = await Promise.all([
    prisma.customer.count(),
    prisma.product.count(),
    prisma.customerAddress.count(),
    prisma.shippingZone.count(),
    prisma.paymentGateway.findMany({
      select: { provider: true, isEnabled: true },
      orderBy: { provider: 'asc' },
    }),
    prisma.shippingSettings.findMany({
      select: { id: true, freeShippingThreshold: true },
    }),
    prisma.checkout.count({ where: { status: 'PAYMENT_PENDING' } }),
    prisma.checkout.count({
      where: { status: { in: ['EXPIRED', 'CANCELLED'] } },
    }),
  ]);

  // Report configuration state only; never print connection strings or credentials.
  console.log(
    JSON.stringify(
      {
        customerCount,
        productCount,
        addressCount,
        shippingZoneCount,
        paymentGateways,
        shippingSettings: shippingSettings.map((setting) => ({
          id: setting.id,
          freeShippingThreshold:
            setting.freeShippingThreshold?.toString() ?? null,
        })),
        pendingCheckouts,
        abandonedCheckouts,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error: unknown) => {
    console.error('Checkout database audit failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
