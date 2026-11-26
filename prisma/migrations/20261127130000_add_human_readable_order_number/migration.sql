DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'invoiceNo'
  ) AND NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'orderNumber'
  ) THEN
    ALTER TABLE "orders" RENAME COLUMN "invoiceNo" TO "orderNumber";
  END IF;
END $$;

ALTER INDEX IF EXISTS "orders_invoiceNo_key" RENAME TO "orders_orderNumber_key";

CREATE SEQUENCE IF NOT EXISTS "order_number_seq" AS BIGINT START WITH 1;

WITH max_order_sequence AS (
  SELECT MAX((regexp_match("orderNumber", '-([0-9]+)$'))[1]::BIGINT) AS value
  FROM "orders"
  WHERE "orderNumber" ~ '-[0-9]+$'
)
SELECT setval(
  'order_number_seq',
  COALESCE(value, 1),
  value IS NOT NULL
)
FROM max_order_sequence;
