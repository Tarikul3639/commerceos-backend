import { describe, expect, it } from 'vitest';
import type { Role } from '../../../infrastructure/database/generated/prisma/enums.js';
import { AIContextFactory } from './ai-context.factory.js';

describe('AIContextFactory', () => {
  const factory = new AIContextFactory();

  it('creates a guest context when no authenticated principal is supplied', () => {
    expect(factory.create({ channel: 'storefront' })).toEqual({
      actor: { type: 'guest', authenticated: false },
      store: null,
      channel: 'storefront',
    });
  });

  it('maps a verified customer principal without accepting client identity fields', () => {
    const context = factory.create({
      principal: { type: 'customer', id: ' customer-123 ' },
      channel: 'storefront',
      requestId: ' request-123 ',
    });

    expect(context).toEqual({
      actor: {
        type: 'customer',
        authenticated: true,
        customerId: 'customer-123',
      },
      store: null,
      channel: 'storefront',
      requestId: 'request-123',
    });
  });

  it('maps a verified staff principal and preserves its backend role', () => {
    const role = 'ADMIN' as Role;
    const context = factory.create({
      principal: { type: 'staff', id: 'staff-123', role },
      channel: 'admin',
    });

    expect(context.actor).toEqual({
      type: 'staff',
      authenticated: true,
      userId: 'staff-123',
      role,
    });
  });

  it('copies and freezes trusted store context', () => {
    const store = { id: 'store-1', slug: 'demo', name: 'Demo Store' };
    const context = factory.create({ store });

    expect(context.store).toEqual(store);
    expect(context.store).not.toBe(store);
    expect(Object.isFrozen(context)).toBe(true);
    expect(Object.isFrozen(context.actor)).toBe(true);
    expect(Object.isFrozen(context.store)).toBe(true);
  });

  it('rejects blank authenticated identities and store IDs', () => {
    expect(() =>
      factory.create({ principal: { type: 'customer', id: '  ' } }),
    ).toThrow('AI request context requires a non-empty principal.id.');

    expect(() => factory.create({ store: { id: '  ' } })).toThrow(
      'AI request context requires a non-empty store.id.',
    );
  });

  it('defaults the request channel to api', () => {
    expect(factory.create({}).channel).toBe('api');
  });
});
