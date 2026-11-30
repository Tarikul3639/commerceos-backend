-- Template availability is now managed by the code-owned template registry.
-- Remove obsolete Admin-managed per-template enable/disable overrides.
DROP TABLE IF EXISTS "messaging_template_settings";
