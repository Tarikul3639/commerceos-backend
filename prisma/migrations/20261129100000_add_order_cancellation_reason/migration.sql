ALTER TABLE "orders"
ADD COLUMN "cancellationReason" TEXT;

-- Preserve reasons already captured in cancellation audit events.
UPDATE "orders" AS order_record
SET "cancellationReason" = (
  SELECT NULLIF(BTRIM(activity."newValue" ->> 'reason'), '')
  FROM "activity_logs" AS activity
  WHERE activity."entityType" = 'Order'
    AND activity."entityId" = order_record."id"
    AND activity."action" = 'CANCEL_ORDER'
  ORDER BY activity."createdAt" DESC
  LIMIT 1
)
WHERE order_record."status" = 'CANCELLED'
  AND EXISTS (
    SELECT 1
    FROM "activity_logs" AS activity
    WHERE activity."entityType" = 'Order'
      AND activity."entityId" = order_record."id"
      AND activity."action" = 'CANCEL_ORDER'
      AND NULLIF(BTRIM(activity."newValue" ->> 'reason'), '') IS NOT NULL
  );
