-- Move legacy customer address values into the customer address relation.
INSERT INTO "customer_addresses" (
  "id",
  "label",
  "recipientName",
  "phone",
  "addressLine",
  "districtCity",
  "country",
  "isDefault",
  "customerId",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid()::text,
  'HOME'::"CustomerAddressLabel",
  "name",
  COALESCE("phone", ''),
  "address",
  'Not specified',
  'Bangladesh',
  true,
  "id",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "customers"
WHERE "address" IS NOT NULL
  AND BTRIM("address") <> '';

ALTER TABLE "customers" DROP COLUMN "address";
