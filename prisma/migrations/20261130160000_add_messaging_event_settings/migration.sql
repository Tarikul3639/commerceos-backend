CREATE TABLE "messaging_event_settings" (
  "eventKey" TEXT NOT NULL,
  "channels" "MessageChannel"[] NOT NULL DEFAULT ARRAY['EMAIL'::"MessageChannel"],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "messaging_event_settings_pkey" PRIMARY KEY ("eventKey")
);
