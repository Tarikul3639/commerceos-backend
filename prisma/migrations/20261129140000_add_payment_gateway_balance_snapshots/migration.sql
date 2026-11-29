CREATE TABLE "payment_gateway_balance_snapshots" (
    "id" TEXT NOT NULL,
    "gatewayId" TEXT NOT NULL,
    "provider" "PaymentProvider" NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "availableAmount" DECIMAL(20,8) NOT NULL,
    "pendingAmount" DECIMAL(20,8) NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_gateway_balance_snapshots_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "payment_gateway_balance_snapshots_gatewayId_fetchedAt_idx"
ON "payment_gateway_balance_snapshots"("gatewayId", "fetchedAt");

CREATE INDEX "payment_gateway_balance_snapshots_provider_fetchedAt_idx"
ON "payment_gateway_balance_snapshots"("provider", "fetchedAt");

ALTER TABLE "payment_gateway_balance_snapshots"
ADD CONSTRAINT "payment_gateway_balance_snapshots_gatewayId_fkey"
FOREIGN KEY ("gatewayId") REFERENCES "payment_gateway_configs"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
