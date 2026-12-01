export const AI_THROTTLING_WINDOW_MS = 60_000;

export interface AIThrottleLimit {
  readonly limit: number;
  readonly windowMs: number;
}

/** Per-actor limits shared by every AI inference endpoint. */
export const AI_THROTTLING_LIMITS = {
  SUPER_ADMIN: { limit: 30, windowMs: AI_THROTTLING_WINDOW_MS },
  ADMIN: { limit: 20, windowMs: AI_THROTTLING_WINDOW_MS },
  MANAGER: { limit: 10, windowMs: AI_THROTTLING_WINDOW_MS },
  EMPLOYEE: { limit: 5, windowMs: AI_THROTTLING_WINDOW_MS },
  CUSTOMER: { limit: 5, windowMs: AI_THROTTLING_WINDOW_MS },
  GUEST: { limit: 3, windowMs: AI_THROTTLING_WINDOW_MS },
} as const satisfies Record<string, AIThrottleLimit>;

export type AIThrottleActor = keyof typeof AI_THROTTLING_LIMITS;
