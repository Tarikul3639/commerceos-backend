CREATE TYPE "ProductActivityType" AS ENUM ('WISHLIST_ADD', 'CART_ADD');

CREATE TABLE "product_activity_events" (
  "id" TEXT NOT NULL,
  "type" "ProductActivityType" NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 1,
  "productId" TEXT NOT NULL,
  "customerId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "product_activity_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "product_activity_events_productId_type_createdAt_idx" ON "product_activity_events"("productId", "type", "createdAt");
CREATE INDEX "product_activity_events_customerId_type_createdAt_idx" ON "product_activity_events"("customerId", "type", "createdAt");

ALTER TABLE "product_activity_events" ADD CONSTRAINT "product_activity_events_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "product_activity_events" ADD CONSTRAINT "product_activity_events_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
