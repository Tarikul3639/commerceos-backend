-- Storefront-created orders are not attributed to an admin user.
ALTER TABLE "orders" ALTER COLUMN "userId" DROP NOT NULL;

-- Preserve the delivery address as an immutable order snapshot.
ALTER TABLE "orders"
  ADD COLUMN "shippingRecipientName" TEXT,
  ADD COLUMN "shippingPhone" TEXT,
  ADD COLUMN "shippingAddressLine" TEXT,
  ADD COLUMN "shippingArea" TEXT,
  ADD COLUMN "shippingDistrictCity" TEXT,
  ADD COLUMN "shippingPostalCode" TEXT,
  ADD COLUMN "shippingCountry" TEXT;
