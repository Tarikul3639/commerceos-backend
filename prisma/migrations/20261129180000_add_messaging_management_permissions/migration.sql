-- Replace the email-log permission with unified messaging permissions.
ALTER TYPE "Permission" ADD VALUE IF NOT EXISTS 'MESSAGES_READ';
ALTER TYPE "Permission" ADD VALUE IF NOT EXISTS 'MESSAGES_RETRY';
