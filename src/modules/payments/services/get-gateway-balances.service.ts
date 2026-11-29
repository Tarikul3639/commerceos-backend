import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { GatewayBalanceSyncService } from './gateway-balance-sync.service.js';

@Injectable()
export class GetGatewayBalancesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balanceSync: GatewayBalanceSyncService,
  ) {}

  async execute() {
    const gateways = await this.prisma.paymentGateway.findMany({
      where: { provider: { not: 'MANUAL' } },
      orderBy: [{ displayName: 'asc' }, { provider: 'asc' }],
      select: {
        id: true,
        provider: true,
        displayName: true,
        isEnabled: true,
        mode: true,
      },
    });

    return Promise.all(
      gateways.map((gateway) => this.balanceSync.getStoredBalance(gateway)),
    );
  }
}
