import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetPermissionsSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getPermissions() {
    const [totalAssignments, roles] = await Promise.all([
      this.prisma.rolePermission.count(),
      this.prisma.rolePermission.groupBy({
        by: ['role'],
        _count: { _all: true },
      }),
    ]);
    return {
      totalAssignments,
      assignedRoles: roles.length,
      roleCounts: roles.map((item) => ({
        role: item.role,
        permissions: item._count._all,
      })),
    };
  }
}
