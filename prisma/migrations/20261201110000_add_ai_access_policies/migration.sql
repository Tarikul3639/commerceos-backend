CREATE TYPE "AIAccessActorType" AS ENUM ('STAFF', 'CUSTOMER', 'GUEST');

CREATE TABLE "ai_access_policies" (
    "id" TEXT NOT NULL,
    "actorType" "AIAccessActorType" NOT NULL,
    "role" "Role",
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ai_access_policies_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ai_access_policies_actorType_role_idx"
ON "ai_access_policies"("actorType", "role");
