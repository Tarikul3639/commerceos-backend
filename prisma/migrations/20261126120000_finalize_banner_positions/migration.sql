-- Align banner placements with the final storefront page coverage.
-- Existing sidebar banners are retained as shop-middle campaigns.
CREATE TYPE "BannerPosition_new" AS ENUM (
  'HOME_TOP',
  'HOME_MIDDLE',
  'HOME_BOTTOM',
  'CATEGORY_TOP',
  'CATEGORY_MIDDLE',
  'SHOP_TOP',
  'SHOP_MIDDLE',
  'PRODUCT_TOP',
  'PRODUCT_MIDDLE',
  'BRAND_TOP',
  'CART_TOP',
  'WISHLIST_TOP',
  'SEARCH_TOP'
);

ALTER TABLE "banners"
ALTER COLUMN "position" TYPE "BannerPosition_new"
USING (
  CASE "position"::text
    WHEN 'SIDEBAR' THEN 'SHOP_MIDDLE'
    ELSE "position"::text
  END
)::"BannerPosition_new";

DROP TYPE "BannerPosition";
ALTER TYPE "BannerPosition_new" RENAME TO "BannerPosition";
