import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  Permission,
  Role,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import type { AIRequestContext } from '../context/ai-request-context.interface.js';
import type { AIToolPermission } from '../contracts/ai-tool.interface.js';
import type { AIToolPermissionService } from './ai-tool-permission.service.js';
import { AIAuthorizationService } from './ai-authorization.service.js';

describe('AIAuthorizationService', () => {
  const assertStaffPermissions = vi.fn().mockResolvedValue(undefined);
  const service = new AIAuthorizationService({
    assertStaffPermissions,
  } as unknown as AIToolPermissionService);

  const guest: AIRequestContext = {
    actor: { type: 'guest', authenticated: false },
    store: null,
    channel: 'storefront',
  };
  const customer: AIRequestContext = {
    actor: {
      type: 'customer',
      authenticated: true,
      customerId: 'customer-1',
    },
    store: { id: 'store-1' },
    channel: 'storefront',
  };
  const staff: AIRequestContext = {
    actor: {
      type: 'staff',
      authenticated: true,
      userId: 'staff-1',
      role: Role.ADMIN,
    },
    store: null,
    channel: 'admin',
  };

  const publicRead: AIToolPermission = {
    audience: 'public',
    effect: 'read',
    requiresConfirmation: false,
  };

  it('allows public read tools for guests, customers, and staff', async () => {
    await expect(
      service.assertCanExecute(publicRead, guest),
    ).resolves.toBeUndefined();
    await expect(
      service.assertCanExecute(publicRead, customer),
    ).resolves.toBeUndefined();
    await expect(
      service.assertCanExecute(publicRead, staff),
    ).resolves.toBeUndefined();
  });

  it('denies customer and staff tools to guests', async () => {
    await expect(
      service.assertCanExecute(
        { audience: 'customer', effect: 'read', requiresConfirmation: false },
        guest,
      ),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      service.assertCanExecute(
        {
          audience: 'staff',
          effect: 'read',
          requiresConfirmation: false,
          requiredPermissions: [Permission.PRODUCT_READ],
        },
        guest,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows customer tools only to authenticated customers', async () => {
    const permission: AIToolPermission = {
      audience: 'customer',
      effect: 'read',
      requiresConfirmation: false,
    };

    await expect(
      service.assertCanExecute(permission, customer),
    ).resolves.toBeUndefined();
    await expect(service.assertCanExecute(permission, staff)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('delegates staff permission checks to the permission service', async () => {
    assertStaffPermissions.mockClear();
    const permission: AIToolPermission = {
      audience: 'staff',
      effect: 'read',
      requiresConfirmation: false,
      requiredPermissions: [Permission.ORDER_READ],
    };

    await service.assertCanExecute(permission, staff);

    expect(assertStaffPermissions).toHaveBeenCalledWith(staff.actor, [
      Permission.ORDER_READ,
    ]);
  });

  it('allows staff tools to delegate resource permissions to their service', async () => {
    assertStaffPermissions.mockClear();

    await expect(
      service.assertCanExecute(
        {
          audience: 'staff',
          effect: 'read',
          requiresConfirmation: false,
          allowedChannels: ['admin'],
        },
        staff,
      ),
    ).resolves.toBeUndefined();

    expect(assertStaffPermissions).not.toHaveBeenCalled();
  });

  it('requires trusted explicit confirmation for protected write tools', async () => {
    const permission: AIToolPermission = {
      audience: 'customer',
      effect: 'write',
      requiresConfirmation: true,
    };

    await expect(
      service.assertCanExecute(permission, customer),
    ).rejects.toThrow('Explicit confirmation is required');

    await expect(
      service.assertCanExecute(permission, customer, { confirmed: true }),
    ).resolves.toBeUndefined();
  });

  it('rejects public write tools even if their policy says confirmation is not needed', async () => {
    await expect(
      service.assertCanExecute(
        {
          audience: 'public',
          effect: 'write',
          requiresConfirmation: false,
        },
        guest,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('requires store context for store-scoped tools', async () => {
    await expect(
      service.assertCanExecute({ ...publicRead, storeScoped: true }, guest),
    ).rejects.toThrow('A trusted store context is required');

    await expect(
      service.assertCanExecute({ ...publicRead, storeScoped: true }, customer),
    ).resolves.toBeUndefined();
  });

  it('enforces tool channel allow-lists', async () => {
    await expect(
      service.assertCanExecute(
        { ...publicRead, allowedChannels: ['admin'] },
        customer,
      ),
    ).rejects.toThrow('not available in the current channel');
  });

  it('checks customer resource ownership', () => {
    expect(() =>
      service.assertCustomerOwnsResource(customer, 'customer-1'),
    ).not.toThrow();

    expect(() =>
      service.assertCustomerOwnsResource(customer, 'customer-2'),
    ).toThrow(ForbiddenException);

    expect(() =>
      service.assertCustomerOwnsResource(staff, 'customer-1'),
    ).toThrow(ForbiddenException);
  });

  it('rejects invalid tool policy metadata', async () => {
    await expect(
      service.assertCanExecute(
        {
          audience: 'unknown',
          effect: 'read',
          requiresConfirmation: false,
        } as unknown as AIToolPermission,
        guest,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
