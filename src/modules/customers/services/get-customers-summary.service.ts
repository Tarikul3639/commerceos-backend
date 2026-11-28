import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';

@Injectable()
export class GetCustomersSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getCustomers() {
    const where = { deletedAt: null };
    const [total, active, inactive, suspended, unverified, newCustomers] =
      await Promise.all([
        this.prisma.customer.count({ where }),
        this.prisma.customer.count({ where: { ...where, status: 'ACTIVE' } }),
        this.prisma.customer.count({ where: { ...where, status: 'INACTIVE' } }),
        this.prisma.customer.count({
          where: { ...where, status: 'SUSPENDED' },
        }),
        this.prisma.customer.count({ where: { ...where, isVerified: false } }),
        this.prisma.customer.count({
          where: {
            ...where,
            createdAt: {
              gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
            },
          },
        }),
      ]);
    return {
      total,
      active,
      inactive,
      suspended,
      unverified,
      newThisMonth: newCustomers,
    };
  }
}
