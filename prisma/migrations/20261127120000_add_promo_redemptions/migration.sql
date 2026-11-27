-- Promo-code eligibility, redemption tracking and order snapshots.
ALTER TABLE "orders"
  ADD COLUMN "discountCode" TEXT,
  ADD COLUMN "discountId" TEXT,
  ADD COLUMN "promoDiscount" DECIMAL(65,30) NOT NULL DEFAULT 0;

CREATE TABLE "discount_customers" (
  "id" TEXT NOT NULL,
  "discountId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "discount_customers_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "discount_usages" (
  "id" TEXT NOT NULL,
  "discountId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "amount" DECIMAL(65,30) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "discount_usages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "discount_customers_discountId_customerId_key"
  ON "discount_customers"("discountId", "customerId");
CREATE INDEX "discount_customers_customerId_idx"
  ON "discount_customers"("customerId");
CREATE UNIQUE INDEX "discount_usages_discountId_customerId_key"
  ON "discount_usages"("discountId", "customerId");
CREATE UNIQUE INDEX "discount_usages_orderId_key"
  ON "discount_usages"("orderId");
CREATE INDEX "discount_usages_discountId_createdAt_idx"
  ON "discount_usages"("discountId", "createdAt");
CREATE INDEX "discount_usages_customerId_idx"
  ON "discount_usages"("customerId");

ALTER TABLE "discount_customers"
  ADD CONSTRAINT "discount_customers_discountId_fkey"
  FOREIGN KEY ("discountId") REFERENCES "discounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "discount_customers"
  ADD CONSTRAINT "discount_customers_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "discount_usages"
  ADD CONSTRAINT "discount_usages_discountId_fkey"
  FOREIGN KEY ("discountId") REFERENCES "discounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "discount_usages"
  ADD CONSTRAINT "discount_usages_customerId_fkey"
  FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "discount_usages"
  ADD CONSTRAINT "discount_usages_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_discountId_fkey"
  FOREIGN KEY ("discountId") REFERENCES "discounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
