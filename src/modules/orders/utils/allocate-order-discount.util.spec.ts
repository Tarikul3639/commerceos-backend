import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';
import { allocateOrderDiscount } from './allocate-order-discount.util.js';

describe('allocateOrderDiscount', () => {
  it('allocates a coupon proportionally across order lines', () => {
    const allocations = allocateOrderDiscount(
      [
        { quantity: 1, unitPrice: new Prisma.Decimal('100.00') },
        { quantity: 1, unitPrice: new Prisma.Decimal('50.00') },
      ],
      new Prisma.Decimal('15.00'),
    );

    expect(allocations.map((amount) => amount.toFixed(2))).toEqual([
      '10.00',
      '5.00',
    ]);
    expect(
      allocations
        .reduce((sum, amount) => sum.plus(amount), new Prisma.Decimal(0))
        .toFixed(2),
    ).toBe('15.00');
  });

  it('assigns rounding remainder to the final line', () => {
    const allocations = allocateOrderDiscount(
      [
        { quantity: 1, unitPrice: new Prisma.Decimal('1.00') },
        { quantity: 1, unitPrice: new Prisma.Decimal('1.00') },
        { quantity: 1, unitPrice: new Prisma.Decimal('1.00') },
      ],
      new Prisma.Decimal('1.00'),
    );

    expect(allocations.map((amount) => amount.toFixed(2))).toEqual([
      '0.33',
      '0.33',
      '0.34',
    ]);
  });

  it('returns zero allocations when no coupon discount applies', () => {
    const allocations = allocateOrderDiscount(
      [{ quantity: 2, unitPrice: new Prisma.Decimal('20.00') }],
      new Prisma.Decimal(0),
    );

    expect(allocations[0].toFixed(2)).toBe('0.00');
  });
});
