import { Prisma } from '../../../../infrastructure/database/generated/prisma/client.js';
import { StoreProductListItemDto } from '../dto/responses/store-product-list-response.dto.js';
import { getEffectiveProductPrice } from './effective-product-price.util.js';

type StoreProductWithRelations = Prisma.ProductGetPayload<{
  include: {
    images: true;
    variants: { select: { stock: true; isActive: true } };
    productDiscount: true;
  };
}>;

export function mapStoreProductListItem(
  product: StoreProductWithRelations,
): StoreProductListItemDto {
  const effectivePrice = getEffectiveProductPrice(
    product.sellingPrice,
    product.productDiscount,
  );
  const hasDiscount = effectivePrice.lessThan(product.sellingPrice);
  const hasVariants = product.variants.length > 0;
  const isAvailable = hasVariants
    ? product.variants.some((variant) => variant.isActive && variant.stock > 0)
    : product.stock > 0;

  return {
    id: product.id,
    name: product.name,
    productUrl: `/products/${product.id}`,
    subDescription: product.subDescription,
    sellingPrice: effectivePrice.toString(),
    originalPrice: hasDiscount ? product.sellingPrice.toString() : null,
    discountPercentage: hasDiscount
      ? product.sellingPrice
          .minus(effectivePrice)
          .div(product.sellingPrice)
          .mul(100)
          .toFixed(0)
      : null,
    categoryId: product.categoryId,
    brandId: product.brandId,
    isFeatured: product.isFeatured,
    // Never expose or aggregate Product.stock for variant products.
    stock: hasVariants ? 0 : product.stock,
    hasVariants,
    isAvailable,
    createdAt: product.createdAt,
    images: product.images.flatMap((image) =>
      image.mediaType === 'IMAGE' && image.imageUrl ? [image.imageUrl] : [],
    ),
  };
}
