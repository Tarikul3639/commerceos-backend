CREATE TYPE "DocumentType" AS ENUM (
  'INVOICE',
  'PACKING_SLIP',
  'SHIPPING_LABEL',
  'DELIVERY_SLIP',
  'PAYMENT_RECEIPT',
  'RETURN_SLIP',
  'REFUND_RECEIPT'
);

CREATE TYPE "DocumentStatus" AS ENUM (
  'GENERATING',
  'GENERATED',
  'FAILED'
);

CREATE TABLE "documents" (
  "id" TEXT NOT NULL,
  "documentNumber" TEXT NOT NULL,
  "type" "DocumentType" NOT NULL,
  "status" "DocumentStatus" NOT NULL DEFAULT 'GENERATING',
  "version" INTEGER NOT NULL DEFAULT 1,
  "orderId" TEXT NOT NULL,
  "paymentId" TEXT,
  "orderReturnId" TEXT,
  "snapshot" JSONB NOT NULL,
  "fileName" TEXT,
  "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
  "fileSize" BIGINT,
  "storageProvider" TEXT NOT NULL DEFAULT 'LOCAL',
  "storageKey" TEXT,
  "checksum" TEXT,
  "errorMessage" TEXT,
  "generatedById" TEXT,
  "generatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "documents_documentNumber_key" ON "documents"("documentNumber");
CREATE UNIQUE INDEX "documents_orderId_type_version_key" ON "documents"("orderId", "type", "version");
CREATE INDEX "documents_type_status_idx" ON "documents"("type", "status");
CREATE INDEX "documents_orderId_createdAt_idx" ON "documents"("orderId", "createdAt");
CREATE INDEX "documents_paymentId_idx" ON "documents"("paymentId");
CREATE INDEX "documents_orderReturnId_idx" ON "documents"("orderReturnId");
CREATE INDEX "documents_generatedById_idx" ON "documents"("generatedById");

ALTER TABLE "documents"
ADD CONSTRAINT "documents_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "orders"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "documents"
ADD CONSTRAINT "documents_paymentId_fkey"
FOREIGN KEY ("paymentId") REFERENCES "payments"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "documents"
ADD CONSTRAINT "documents_orderReturnId_fkey"
FOREIGN KEY ("orderReturnId") REFERENCES "order_returns"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "documents"
ADD CONSTRAINT "documents_generatedById_fkey"
FOREIGN KEY ("generatedById") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
