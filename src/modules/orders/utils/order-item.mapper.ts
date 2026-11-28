import { Prisma } from '../../../infrastructure/database/generated/prisma/client.js';

type ProductOption = {
  id: string;
  type: string;
  values: Prisma.JsonValue;
};

type SelectedVariant = {
  id: string;
  sku: string | null;
  options: Prisma.JsonValue;
};

export function mapOrderItem(
  item: {
    productId: string;
    quantity: number;
  },
  productOptions: ProductOption[],
  variant: SelectedVariant | undefined,
  unitPrice: Prisma.Decimal,
  productName: string,
  discountAllocated: Prisma.Decimal = new Prisma.Decimal(0),
): Prisma.OrderItemCreateWithoutOrderInput {
  const lineTotal = unitPrice.mul(item.quantity);
  const selectedOptions = (variant?.options ?? {}) as Record<string, string>;

  const selectedValues = productOptions.flatMap((option) => {
    const optionValues = option.values as Array<{ id: string; label: string }>;
    const selected = optionValues.find(
      ({ id }) => id === selectedOptions[option.id],
    );

    return selected ? [{ type: option.type, label: selected.label }] : [];
  });

  return {
    variantSku: variant?.sku ?? null,
    variantColor:
      selectedValues.find(({ type }) => type === 'COLOR')?.label ?? null,
    variantSize:
      selectedValues.find(({ type }) => type === 'SIZE')?.label ?? null,
    quantity: item.quantity,
    productName,
    unitPrice,
    subtotal: lineTotal,
    discountAllocated,
    product: { connect: { id: item.productId } },
    ...(variant && { variant: { connect: { id: variant.id } } }),
  };
}
