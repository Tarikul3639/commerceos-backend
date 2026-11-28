import { Prisma } from '../../src/infrastructure/database/generated/prisma/client.js';
import { prisma } from './client.js';

const shippingZones = [
  { districtCity: 'Dhaka', districtCityKey: 'dhaka', rate: '80.00' },
  { districtCity: 'Chattogram', districtCityKey: 'chattogram', rate: '120.00' },
  { districtCity: 'Gazipur', districtCityKey: 'gazipur', rate: '100.00' },
  {
    districtCity: 'Narayanganj',
    districtCityKey: 'narayanganj',
    rate: '100.00',
  },
] as const;

/**
 * Supplies predictable development shipping data so checkout can be exercised
 * immediately after a fresh migration reset without hand-configuring settings.
 */
export async function seedShipping(): Promise<void> {
  console.log('🌱 Seeding shipping settings and zones...');

  await prisma.shippingSettings.upsert({
    where: { id: 'default' },
    update: { freeShippingThreshold: new Prisma.Decimal('5000.00') },
    create: {
      id: 'default',
      freeShippingThreshold: new Prisma.Decimal('5000.00'),
    },
  });

  for (const zone of shippingZones) {
    await prisma.shippingZone.upsert({
      where: { districtCityKey: zone.districtCityKey },
      update: {
        districtCity: zone.districtCity,
        rate: new Prisma.Decimal(zone.rate),
        isActive: true,
      },
      create: {
        ...zone,
        rate: new Prisma.Decimal(zone.rate),
        isActive: true,
      },
    });
  }

  const customer = await prisma.customer.findUnique({
    where: { email: 'rahim@example.com' },
    select: { id: true, name: true, phone: true },
  });

  if (customer) {
    const existingAddress = await prisma.customerAddress.findFirst({
      where: {
        customerId: customer.id,
        districtCity: 'Dhaka',
        addressLine: 'House 12, Road 5, Dhanmondi',
      },
      select: { id: true },
    });

    if (!existingAddress) {
      await prisma.customerAddress.create({
        data: {
          label: 'HOME',
          recipientName: customer.name,
          phone: customer.phone ?? '+8801700000001',
          addressLine: 'House 12, Road 5, Dhanmondi',
          area: 'Dhanmondi',
          districtCity: 'Dhaka',
          postalCode: '1209',
          country: 'Bangladesh',
          isDefault: true,
          customerId: customer.id,
        },
      });
    }
  }

  console.log(
    `  ✓ ${shippingZones.length} shipping zones and default settings`,
  );
  console.log('Seeded shipping settings.');
}
