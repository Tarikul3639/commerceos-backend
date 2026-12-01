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
  ): Promise<void> {
    if (!requiredPermissions?.length) {
      throw new ForbiddenException(
        'Staff AI tools must declare at least one required permission.',
      );
    }

    const uniquePermissions = [...new Set(requiredPermissions)];

    if (
      uniquePermissions.some((permission) => !this.isPermission(permission))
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
        permission: { in: uniquePermissions },
      },
      select: { permission: true },
    });

    const granted = new Set(
      rolePermissions.map(({ permission }) => permission),
    );
    const missing = uniquePermissions.filter(
      (permission) => !granted.has(permission),
    );

    if (missing.length > 0) {
      throw new ForbiddenException(
        'You do not have permission to use this AI tool.',
      );
    }
  }

  private isPermission(value: Permission): boolean {
    return Object.values(Permission).includes(value);
  }
}
