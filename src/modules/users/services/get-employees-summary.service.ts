import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetEmployeesSummaryService {
  constructor(private readonly prisma: PrismaService) {}

    async getEmployees() {
    const where = { role: 'EMPLOYEE' as const, deletedAt: null };
    const [total, active, inactive, suspended] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.count({ where: { ...where, status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { ...where, status: 'INACTIVE' } }),
      this.prisma.user.count({ where: { ...where, status: 'SUSPENDED' } }),
    ]);
    return { total, active, inactive, suspended };
  }
}
