import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';

type DiscountableLine = {
  quantity: number;
  unitPrice: Prisma.Decimal;
};

/**
 * Splits a coupon discount proportionally across line items.
 * The final line receives the rounding remainder so allocations equal the
 * order-level discount exactly and returns/refunds can use stable snapshots.
 */
export function allocateOrderDiscount(
  items: DiscountableLine[],
  totalDiscount: Prisma.Decimal,
): Prisma.Decimal[] {
  const zero = new Prisma.Decimal(0);
  if (!items.length || totalDiscount.lessThanOrEqualTo(0)) {
    return items.map(() => zero);
  }

  const lineTotals = items.map((item) => item.unitPrice.mul(item.quantity));
  const subtotal = lineTotals.reduce(
    (sum, lineTotal) => sum.plus(lineTotal),
    zero,
  );
  if (subtotal.lessThanOrEqualTo(0)) {
    return items.map(() => zero);
  }

  const discount = Prisma.Decimal.min(totalDiscount, subtotal).toDecimalPlaces(
    2,
    Prisma.Decimal.ROUND_HALF_UP,
  );
  let remaining = discount;

  return lineTotals.map((lineTotal, index) => {
    if (index === lineTotals.length - 1) return remaining;

    const allocation = discount
      .mul(lineTotal)
      .div(subtotal)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
    remaining = remaining.minus(allocation);
    return allocation;
  });
}
