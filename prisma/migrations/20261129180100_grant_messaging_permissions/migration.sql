-- Preserve the previous email-log access for staff while granting the unified
-- Messages page read and retry capabilities.
INSERT INTO "role_permissions" ("id", "role", "permission", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, existing."role", 'MESSAGES_READ'::"Permission", NOW(), NOW()
FROM "role_permissions" AS existing
WHERE existing."permission" = 'EMAIL_READ'::"Permission"
ON CONFLICT ("role", "permission") DO NOTHING;

INSERT INTO "role_permissions" ("id", "role", "permission", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, existing."role", 'MESSAGES_RETRY'::"Permission", NOW(), NOW()
FROM "role_permissions" AS existing
WHERE existing."permission" = 'EMAIL_READ'::"Permission"
ON CONFLICT ("role", "permission") DO NOTHING;
