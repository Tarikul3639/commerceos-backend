import { Injectable, UnauthorizedException } from '@nestjs/common';
import { CustomerStatus } from '../../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { comparePassword } from '../../../../common/utils/password.util.js';
import { DeleteAccountDto } from '../dto/requests/delete-account.dto.js';

@Injectable()
export class CustomerDeleteAccountService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(customerId: string, dto: DeleteAccountDto): Promise<void> {
    const customer = await this.prisma.customer.findFirst({
      where: { id: customerId, status: CustomerStatus.ACTIVE, deletedAt: null },
      select: { id: true, password: true },
    });

    if (
      !customer ||
      !(await comparePassword(dto.password, customer.password))
    ) {
      throw new UnauthorizedException('Your password is incorrect.');
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.customer.updateMany({
        where: {
          id: customerId,
          status: CustomerStatus.ACTIVE,
          deletedAt: null,
        },
        data: { status: CustomerStatus.DELETED, deletedAt: now },
      });

      if (result.count !== 1) {
        throw new UnauthorizedException('Customer account is not active.');
      }

      await tx.customerRefreshToken.updateMany({
        where: { customerId, revokedAt: null },
        data: { revokedAt: now },
      });
      await tx.customerPasswordResetToken.deleteMany({ where: { customerId } });
      await tx.customerEmailVerificationToken.deleteMany({
        where: { customerId },
      });
    });
  }
}
