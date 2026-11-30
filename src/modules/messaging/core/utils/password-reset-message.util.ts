const PASSWORD_RESET_TEMPLATE_KEYS = new Set([
  'email.auth.reset-password',
  'whatsapp.auth.password-reset',
]);

/**
 * Checks the original reset-token expiry persisted with the outbound message.
 * A retry must never extend the lifetime of a password-reset token.
 */
export function isPasswordResetMessageExpired(
  templateKey: string | null | undefined,
  context: unknown,
  now = new Date(),
): boolean {
  if (!templateKey || !PASSWORD_RESET_TEMPLATE_KEYS.has(templateKey)) {
    return false;
  }

  if (!context || typeof context !== 'object' || Array.isArray(context)) {
    return false;
  }

  const metadata = (context as Record<string, unknown>).metadata;
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return false;
  }

  const expiresAt = (metadata as Record<string, unknown>).resetTokenExpiresAt;
  if (typeof expiresAt !== 'string') return false;

  const expiryTime = Date.parse(expiresAt);
  return Number.isFinite(expiryTime) && expiryTime <= now.getTime();
}
