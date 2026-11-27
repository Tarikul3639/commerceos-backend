-- Seed every supported payment option so administrators can manage availability
-- from one screen. Cash on delivery is enabled by default; online providers
-- remain disabled until credentials and a checkout integration are configured.
INSERT INTO "payment_gateway_configs"
  ("id", "provider", "displayName", "isEnabled", "mode", "settings", "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'MANUAL', 'Cash on delivery', true, 'TEST', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'STRIPE', 'Stripe', false, 'TEST', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'SSL_COMMERZ', 'SSLCommerz', false, 'TEST', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'BKASH', 'bKash', false, 'TEST', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'NAGAD', 'Nagad', false, 'TEST', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ROCKET', 'Rocket', false, 'TEST', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("provider") DO NOTHING;
