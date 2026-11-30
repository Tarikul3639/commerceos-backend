-- Recreate AI settings to repair the local schema drift.
-- Existing AI settings are intentionally discarded as approved by the user.
DROP TABLE IF EXISTS "ai_settings";

CREATE TABLE "ai_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "activeProvider" TEXT NOT NULL DEFAULT 'openai',
    "openaiModel" TEXT NOT NULL DEFAULT 'gpt-4.1-mini',
    "googleModel" TEXT NOT NULL DEFAULT 'gemini-2.5-flash',
    "anthropicModel" TEXT NOT NULL DEFAULT 'claude-sonnet-4-20250514',
    "metaModel" TEXT NOT NULL DEFAULT 'muse-spark-1.3',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ai_settings_pkey" PRIMARY KEY ("id")
);
