import { Injectable } from '@nestjs/common';
import type {
  AIActorContext,
  AIContextFactoryInput,
  AIRequestContext,
} from './ai-request-context.interface.js';

/** Builds an immutable, normalized context from trusted backend request data. */
@Injectable()
export class AIContextFactory {
  create(input: AIContextFactoryInput): AIRequestContext {
    const actor: AIActorContext = input.principal
      ? input.principal.type === 'customer'
        ? {
            type: 'customer',
            authenticated: true,
            customerId: this.requireValue(input.principal.id, 'principal.id'),
          }
        : {
            type: 'staff',
            authenticated: true,
            userId: this.requireValue(input.principal.id, 'principal.id'),
            role: input.principal.role,
          }
      : {
          type: 'guest',
          authenticated: false,
        };

    const store = input.store
      ? Object.freeze({
          ...input.store,
          id: this.requireValue(input.store.id, 'store.id'),
        })
      : null;

    const requestId = input.requestId?.trim();

    return Object.freeze({
      actor: Object.freeze(actor),
      store,
      channel: input.channel ?? 'api',
      ...(requestId ? { requestId } : {}),
    });
  }

  private requireValue(value: string, field: string): string {
    const normalized = value.trim();

    if (!normalized) {
      throw new Error(`AI request context requires a non-empty ${field}.`);
    }

    return normalized;
  }
}
