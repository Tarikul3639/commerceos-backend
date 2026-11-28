import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetUsersSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getUsers() {
    const where = { deletedAt: null };
    const [total, active, inactive, suspended, locked] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.count({ where: { ...where, status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { ...where, status: 'INACTIVE' } }),
      this.prisma.user.count({ where: { ...where, status: 'SUSPENDED' } }),
      this.prisma.user.count({
        where: { ...where, lockedUntil: { gt: new Date() } },
      }),
    ]);
    return { total, active, inactive, suspended, locked };
  }
}
