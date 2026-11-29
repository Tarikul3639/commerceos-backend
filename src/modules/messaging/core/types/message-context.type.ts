/** Correlation and business-origin metadata carried through async delivery. */
export type MessageContext = {
  correlationId?: string;
  causationId?: string;
  eventName?: string;
  entityType?: string;
  entityId?: string;
  triggeredById?: string;
  locale?: string;
  timezone?: string;
  metadata?: Record<string, unknown>;
};
