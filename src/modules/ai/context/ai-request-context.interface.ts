import type { Role } from '../../../infrastructure/database/generated/prisma/enums.js';

/** Identity verified by a backend authentication guard. */
export type AIAuthenticatedPrincipal =
  | {
      readonly type: 'customer';
      readonly id: string;
    }
  | {
      readonly type: 'staff';
      readonly id: string;
      readonly role: Role;
    };

/** Store information resolved by trusted server-side routing/middleware. */
export interface AIStoreContext {
  readonly id: string;
  readonly slug?: string;
  readonly name?: string;
  readonly domain?: string;
}

/** Actor available to the AI request after backend authentication. */
export type AIActorContext =
  | {
      readonly type: 'guest';
      readonly authenticated: false;
    }
  | {
      readonly type: 'customer';
      readonly authenticated: true;
      readonly customerId: string;
    }
  | {
      readonly type: 'staff';
      readonly authenticated: true;
      readonly userId: string;
      readonly role: Role;
    };

export type AIRequestChannel = 'storefront' | 'admin' | 'api';

/**
 * Trusted request-scoped context passed to tool execution.
 *
 * Never populate principal or store from model arguments or arbitrary body
 * fields. The controller/adapter must source them from the auth guard and
 * trusted store resolver respectively.
 */
export interface AIRequestContext {
  readonly actor: AIActorContext;
  readonly store: AIStoreContext | null;
  readonly channel: AIRequestChannel;
  readonly requestId?: string;
}

/** Input accepted by the context factory from trusted backend adapters. */
export interface AIContextFactoryInput {
  readonly principal?: AIAuthenticatedPrincipal | null;
  readonly store?: AIStoreContext | null;
  readonly channel?: AIRequestChannel;
  readonly requestId?: string;
}
