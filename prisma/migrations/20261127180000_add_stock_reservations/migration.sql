-- Create stock reservation lifecycle and item snapshots.
CREATE TYPE "StockReservationStatus" AS ENUM ('ACTIVE', 'CONSUMED', 'EXPIRED', 'RELEASED');

CREATE TABLE "stock_reservations" (
    "id" TEXT NOT NULL,
    "status" "StockReservationStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "customerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "stock_reservations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "stock_reservation_items" (
    "id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "productName" TEXT NOT NULL,
    "unitPrice" DECIMAL(65,30) NOT NULL,
    "variantSku" TEXT,
    "variantOptions" JSONB,
    "reservationId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "stock_reservation_items_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "stock_reservations_status_expiresAt_idx" ON "stock_reservations"("status", "expiresAt");
CREATE INDEX "stock_reservations_customerId_createdAt_idx" ON "stock_reservations"("customerId", "createdAt");
CREATE INDEX "stock_reservation_items_reservationId_idx" ON "stock_reservation_items"("reservationId");
CREATE INDEX "stock_reservation_items_productId_idx" ON "stock_reservation_items"("productId");
CREATE INDEX "stock_reservation_items_variantId_idx" ON "stock_reservation_items"("variantId");

ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_customerId_fkey"
FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stock_reservation_items" ADD CONSTRAINT "stock_reservation_items_reservationId_fkey"
FOREIGN KEY ("reservationId") REFERENCES "stock_reservations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stock_reservation_items" ADD CONSTRAINT "stock_reservation_items_productId_fkey"
FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_reservation_items" ADD CONSTRAINT "stock_reservation_items_variantId_fkey"
FOREIGN KEY ("variantId") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
