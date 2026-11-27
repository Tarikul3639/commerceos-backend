ALTER TABLE "orders"
ADD COLUMN "stockReservationId" TEXT;

CREATE UNIQUE INDEX "orders_stockReservationId_key"
ON "orders"("stockReservationId");

ALTER TABLE "orders"
ADD CONSTRAINT "orders_stockReservationId_fkey"
FOREIGN KEY ("stockReservationId")
REFERENCES "stock_reservations"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;
