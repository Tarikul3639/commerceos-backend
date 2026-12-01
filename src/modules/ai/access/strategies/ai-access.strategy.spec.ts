import { describe, expect, it } from 'vitest';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import { AIAccessStrategy } from './ai-access.strategy.js';

describe('AIAccessStrategy', () => {
  const strategy = new AIAccessStrategy();

  it('maps staff access to the authenticated role', () => {
    const context = {
      actor: {
        type: 'staff',
        authenticated: true,
        userId: 'staff-1',
        role: 'MANAGER',
      },
      store: null,
      channel: 'admin',
    } as AIRequestContext;

    expect(strategy.resolve(context)).toEqual({
      id: 'STAFF:MANAGER',
      actorType: 'STAFF',
      role: 'MANAGER',
    });
  });

  it('maps customers and guests to separate policies', () => {
    const customer = {
      actor: {
        type: 'customer',
        authenticated: true,
        customerId: 'customer-1',
      },
      store: null,
      channel: 'storefront',
    } as AIRequestContext;
    const guest = {
      actor: { type: 'guest', authenticated: false },
      store: null,
      channel: 'storefront',
    } as AIRequestContext;

    expect(strategy.resolve(customer).id).toBe('CUSTOMER:ALL');
    expect(strategy.resolve(guest).id).toBe('GUEST:ALL');
  });

  it('provides defaults for every current staff role, customers and guests', () => {
    expect(strategy.defaults().map(({ id }) => id)).toEqual([
      'STAFF:SUPER_ADMIN',
      'STAFF:ADMIN',
      'STAFF:MANAGER',
      'STAFF:EMPLOYEE',
      'CUSTOMER:ALL',
      'GUEST:ALL',
    ]);
  });
});
