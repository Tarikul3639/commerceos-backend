import { ForbiddenException, Injectable } from '@nestjs/common';
import {
  Permission,
  Role,
} from '../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import type { AIActorContext } from '../context/ai-request-context.interface.js';

type StaffActor = Extract<AIActorContext, { type: 'staff' }>;

/** Resolves staff tool permissions from the same role-permission source as HTTP authorization. */
@Injectable()
export class AIToolPermissionService {
  constructor(private readonly prisma: PrismaService) {}

  async assertStaffPermissions(
    actor: StaffActor,
    requiredPermissions: readonly Permission[] | undefined,
    requiredAnyPermissions?: readonly Permission[],
  ): Promise<void> {
    if (!requiredPermissions?.length && !requiredAnyPermissions?.length) {
      throw new ForbiddenException(
        'Staff AI tools must declare at least one required permission.',
      );
    }

    const uniquePermissions = [...new Set(requiredPermissions ?? [])];
    const anyPermissions = [...new Set(requiredAnyPermissions ?? [])];

    if (
      [...uniquePermissions, ...anyPermissions].some(
        (permission) => !this.isPermission(permission),
      )
    ) {
      throw new ForbiddenException(
        'The AI tool declares an invalid permission.',
      );
    }

    if (actor.role === Role.SUPER_ADMIN) {
      return;
    }

    const rolePermissions = await this.prisma.rolePermission.findMany({
      where: {
        role: actor.role,
        permission: { in: [...uniquePermissions, ...anyPermissions] },
      },
      select: { permission: true },
    });

    const granted = new Set(
      rolePermissions.map(({ permission }) => permission),
    );
    const missingRequired = uniquePermissions.some(
      (permission) => !granted.has(permission),
    );
    const missingAny =
      anyPermissions.length > 0 &&
      !anyPermissions.some((permission) => granted.has(permission));

    if (missingRequired || missingAny) {
      throw new ForbiddenException(
        'You do not have permission to use this AI tool.',
      );
    }
  }

  private isPermission(value: Permission): boolean {
    return Object.values(Permission).includes(value);
  }
}
