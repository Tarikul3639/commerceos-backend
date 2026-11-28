-- Checkout-first storefront payment lifecycle.
-- Existing Orders/Payments remain intact; historical discount usages are consumed.

CREATE TYPE "CheckoutStatus" AS ENUM (
  'PAYMENT_PENDING',
  'COMPLETED',
  'EXPIRED',
  'CANCELLED'
);

CREATE TYPE "DiscountUsageStatus" AS ENUM (
  'RESERVED',
  'CONSUMED'
);

-- Order line snapshots must remain readable even if the catalog later changes.
ALTER TABLE "order_items"
  ADD COLUMN "productName" TEXT,
  ADD COLUMN "discountAllocated" DECIMAL(65,30) NOT NULL DEFAULT 0;

UPDATE "order_items" AS oi
SET "productName" = COALESCE(p."name", 'Unknown product')
FROM "products" AS p
WHERE p."id" = oi."productId";

UPDATE "order_items"
SET "productName" = 'Unknown product'
WHERE "productName" IS NULL;

ALTER TABLE "order_items"
  ALTER COLUMN "productName" SET NOT NULL;

ALTER TABLE "orders"
  ADD COLUMN "shippingFee" DECIMAL(65,30) NOT NULL DEFAULT 0,
  ADD COLUMN "checkoutId" TEXT;

CREATE UNIQUE INDEX "orders_checkoutId_key"
  ON "orders"("checkoutId");

ALTER TABLE "discounts"
  ADD COLUMN "usedCount" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "discount_usages"
  ALTER COLUMN "orderId" DROP NOT NULL,
  ADD COLUMN "checkoutId" TEXT,
  ADD COLUMN "status" "DiscountUsageStatus" NOT NULL DEFAULT 'RESERVED',
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Every existing usage is already attached to a historical Order and is consumed.
UPDATE "discount_usages"
SET "status" = 'CONSUMED';

-- Keep the counter consistent with existing historical redemptions.
UPDATE "discounts" AS d
SET "usedCount" = (
  SELECT COUNT(*)::INTEGER
  FROM "discount_usages" AS du
  WHERE du."discountId" = d."id"
);

ALTER TABLE "discount_usages"
  ALTER COLUMN "updatedAt" DROP DEFAULT;

CREATE UNIQUE INDEX "discount_usages_checkoutId_key"
  ON "discount_usages"("checkoutId");

CREATE TABLE "checkouts" (
  "id" TEXT NOT NULL,
  "status" "CheckoutStatus" NOT NULL DEFAULT 'PAYMENT_PENDING',
  "paymentMethod" "PaymentMethod" NOT NULL,
  "paymentProvider" "PaymentProvider" NOT NULL,
  "subtotal" DECIMAL(65,30) NOT NULL,
  "promoDiscount" DECIMAL(65,30) NOT NULL DEFAULT 0,
  "discount" DECIMAL(65,30) NOT NULL DEFAULT 0,
  "discountCode" TEXT,
  "discountId" TEXT,
  "shippingFee" DECIMAL(65,30) NOT NULL DEFAULT 0,
  "tax" DECIMAL(65,30) NOT NULL DEFAULT 0,
  "total" DECIMAL(65,30) NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'BDT',
  "shippingRecipientName" TEXT NOT NULL,
  "shippingPhone" TEXT NOT NULL,
  "shippingAddressLine" TEXT NOT NULL,
  "shippingArea" TEXT,
  "shippingDistrictCity" TEXT NOT NULL,
  "shippingPostalCode" TEXT,
  "shippingCountry" TEXT NOT NULL DEFAULT 'Bangladesh',
  "sessionId" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "completedAt" TIMESTAMP(3),
  "expiredAt" TIMESTAMP(3),
  "recoveryEmailSentAt" TIMESTAMP(3),
  "refundId" TEXT,
  "refundedAt" TIMESTAMP(3),
  "customerId" TEXT NOT NULL,
  "reservationId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "checkouts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "checkouts_sessionId_key" ON "checkouts"("sessionId");
CREATE UNIQUE INDEX "checkouts_reservationId_key" ON "checkouts"("reservationId");
CREATE INDEX "checkouts_status_expiresAt_idx" ON "checkouts"("status", "expiresAt");
CREATE INDEX "checkouts_customerId_createdAt_idx" ON "checkouts"("customerId", "createdAt");

ALTER TABLE "checkouts"
  ADD CONSTRAINT "checkouts_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "customers"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "checkouts_reservationId_fkey"
  FOREIGN KEY ("reservationId") REFERENCES "stock_reservations"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_checkoutId_fkey"
  FOREIGN KEY ("checkoutId") REFERENCES "checkouts"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "discount_usages"
  ADD CONSTRAINT "discount_usages_checkoutId_fkey"
  FOREIGN KEY ("checkoutId") REFERENCES "checkouts"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "webhook_events" (
  "id" TEXT NOT NULL,
  "provider" "PaymentProvider" NOT NULL,
  "eventId" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "webhook_events_provider_eventId_key"
  ON "webhook_events"("provider", "eventId");
