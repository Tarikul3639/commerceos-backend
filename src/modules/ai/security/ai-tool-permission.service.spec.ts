import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  Permission,
  Role,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import type { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { AIToolPermissionService } from './ai-tool-permission.service.js';

describe('AIToolPermissionService', () => {
  function createService(granted: Permission[] = []) {
    const findMany = vi
      .fn()
      .mockResolvedValue(granted.map((permission) => ({ permission })));
    const prisma = {
      rolePermission: { findMany },
    } as unknown as PrismaService;

    return { service: new AIToolPermissionService(prisma), findMany };
  }

  const staff = {
    type: 'staff',
    authenticated: true,
    userId: 'staff-1',
    role: Role.ADMIN,
  } as const;

  it('allows a staff member with all required permissions', async () => {
    const { service, findMany } = createService([
      Permission.PRODUCT_READ,
      Permission.ORDER_READ,
    ]);

    await expect(
      service.assertStaffPermissions(staff, [
        Permission.PRODUCT_READ,
        Permission.ORDER_READ,
      ]),
    ).resolves.toBeUndefined();

    expect(findMany).toHaveBeenCalledWith({
      where: {
        role: Role.ADMIN,
        permission: {
          in: [Permission.PRODUCT_READ, Permission.ORDER_READ],
        },
      },
      select: { permission: true },
    });
  });

  it('denies when one or more required permissions are missing', async () => {
    const { service } = createService([Permission.PRODUCT_READ]);

    await expect(
      service.assertStaffPermissions(staff, [
        Permission.PRODUCT_READ,
        Permission.ORDER_READ,
      ]),
    ).rejects.toThrow(ForbiddenException);
  });

  it('requires explicit permission metadata for staff tools', async () => {
    const { service, findMany } = createService();

    await expect(
      service.assertStaffPermissions(staff, undefined),
    ).rejects.toThrow(ForbiddenException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('does not query the database for SUPER_ADMIN', async () => {
    const { service, findMany } = createService();
    await expect(
      service.assertStaffPermissions({ ...staff, role: Role.SUPER_ADMIN }, [
        Permission.ORDER_DELETE,
      ]),
    ).resolves.toBeUndefined();
    expect(findMany).not.toHaveBeenCalled();
  });

  it('deduplicates required permissions before querying', async () => {
    const { service, findMany } = createService([Permission.PRODUCT_READ]);

    await service.assertStaffPermissions(staff, [
      Permission.PRODUCT_READ,
      Permission.PRODUCT_READ,
    ]);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        role: Role.ADMIN,
        permission: { in: [Permission.PRODUCT_READ] },
      },
      select: { permission: true },
    });
  });
});
