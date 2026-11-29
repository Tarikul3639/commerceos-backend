-- Replace email-only logs with provider-neutral messages while retaining old records.
ALTER TYPE "EmailStatus" RENAME TO "MessageStatus";
ALTER TYPE "MessageStatus" ADD VALUE 'QUEUED';
ALTER TYPE "MessageStatus" ADD VALUE 'PROCESSING';
ALTER TYPE "MessageStatus" ADD VALUE 'ACCEPTED';
ALTER TYPE "MessageStatus" ADD VALUE 'DELIVERED';
ALTER TYPE "MessageStatus" ADD VALUE 'READ';
ALTER TYPE "MessageStatus" ADD VALUE 'RETRYING';
ALTER TYPE "MessageStatus" ADD VALUE 'CANCELLED';

CREATE TYPE "MessageChannel" AS ENUM ('SYSTEM', 'EMAIL', 'WHATSAPP', 'SMS', 'TELEGRAM');
CREATE TYPE "MessageType" AS ENUM ('TRANSACTIONAL', 'AUTHENTICATION', 'NOTIFICATION', 'ALERT', 'MARKETING');
CREATE TYPE "MessagePriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');
CREATE TYPE "RecipientType" AS ENUM ('USER', 'CUSTOMER', 'ADMIN', 'EXTERNAL');

ALTER TABLE "email_logs" RENAME TO "messages";
ALTER TABLE "messages" RENAME COLUMN "to" TO "recipientEmail";
ALTER TABLE "messages" RENAME COLUMN "body" TO "preview";

ALTER INDEX "email_logs_pkey" RENAME TO "messages_pkey";
ALTER INDEX "email_logs_to_idx" RENAME TO "messages_recipientEmail_idx";
ALTER INDEX "email_logs_triggeredById_idx" RENAME TO "messages_triggeredById_idx";
ALTER INDEX "email_logs_entityType_entityId_idx" RENAME TO "messages_entityType_entityId_idx";
DROP INDEX "email_logs_status_idx";
DROP INDEX "email_logs_createdAt_idx";
ALTER TABLE "messages" RENAME CONSTRAINT "email_logs_triggeredById_fkey" TO "messages_triggeredById_fkey";

ALTER TABLE "messages"
  ADD COLUMN "channel" "MessageChannel" NOT NULL DEFAULT 'EMAIL',
  ADD COLUMN "type" "MessageType" NOT NULL DEFAULT 'TRANSACTIONAL',
  ADD COLUMN "priority" "MessagePriority" NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN "recipientType" "RecipientType" NOT NULL DEFAULT 'EXTERNAL',
  ADD COLUMN "recipientId" TEXT,
  ADD COLUMN "recipientName" TEXT,
  ADD COLUMN "recipientPhone" TEXT,
  ADD COLUMN "recipientExternalId" TEXT,
  ADD COLUMN "templateKey" TEXT,
  ADD COLUMN "templateVariables" JSONB,
  ADD COLUMN "text" TEXT,
  ADD COLUMN "html" TEXT,
  ADD COLUMN "provider" TEXT,
  ADD COLUMN "providerMessageId" TEXT,
  ADD COLUMN "idempotencyKey" TEXT,
  ADD COLUMN "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN "scheduledAt" TIMESTAMP(3),
  ADD COLUMN "nextRetryAt" TIMESTAMP(3),
  ADD COLUMN "acceptedAt" TIMESTAMP(3),
  ADD COLUMN "deliveredAt" TIMESTAMP(3),
  ADD COLUMN "readAt" TIMESTAMP(3),
  ADD COLUMN "failedAt" TIMESTAMP(3),
  ADD COLUMN "lastError" TEXT,
  ADD COLUMN "context" JSONB,
  ADD COLUMN "metadata" JSONB;

UPDATE "messages"
SET
  "failedAt" = CASE WHEN "status" = 'FAILED' THEN "updatedAt" ELSE NULL END,
  "lastError" = "errorMessage",
  "sentAt" = COALESCE("sentAt", CASE WHEN "status" = 'SENT' THEN "updatedAt" ELSE NULL END);
ALTER TABLE "messages" DROP COLUMN "errorMessage";

CREATE UNIQUE INDEX "messages_idempotencyKey_key" ON "messages"("idempotencyKey");
CREATE INDEX "messages_channel_status_createdAt_idx" ON "messages"("channel", "status", "createdAt");
CREATE INDEX "messages_recipientType_recipientId_idx" ON "messages"("recipientType", "recipientId");
CREATE INDEX "messages_recipientPhone_idx" ON "messages"("recipientPhone");
CREATE INDEX "messages_provider_providerMessageId_idx" ON "messages"("provider", "providerMessageId");
CREATE INDEX "messages_status_nextRetryAt_idx" ON "messages"("status", "nextRetryAt");

CREATE TABLE "message_attempts" (
  "id" TEXT NOT NULL,
  "messageId" TEXT NOT NULL,
  "attemptNumber" INTEGER NOT NULL,
  "status" "MessageStatus" NOT NULL,
  "provider" TEXT,
  "providerMessageId" TEXT,
  "errorCode" TEXT,
  "errorMessage" TEXT,
  "retryable" BOOLEAN NOT NULL DEFAULT false,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  "retryAt" TIMESTAMP(3),
  "response" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "message_attempts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "message_attempts_messageId_attemptNumber_key" ON "message_attempts"("messageId", "attemptNumber");
CREATE INDEX "message_attempts_messageId_createdAt_idx" ON "message_attempts"("messageId", "createdAt");
CREATE INDEX "message_attempts_status_retryAt_idx" ON "message_attempts"("status", "retryAt");
ALTER TABLE "message_attempts"
ADD CONSTRAINT "message_attempts_messageId_fkey"
FOREIGN KEY ("messageId") REFERENCES "messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;