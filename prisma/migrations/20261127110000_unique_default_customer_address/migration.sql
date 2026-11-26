CREATE UNIQUE INDEX "customer_addresses_one_default_per_customer_idx" ON "customer_addresses"("customerId") WHERE "isDefault" = true;
