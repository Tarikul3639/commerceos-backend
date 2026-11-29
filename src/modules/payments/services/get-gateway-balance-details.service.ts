import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { GatewayBalanceSyncService } from './gateway-balance-sync.service.js';

@Injectable()
export class GetGatewayBalanceDetailsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly balanceSync: GatewayBalanceSyncService,
  ) {}

  async execute(gatewayId: string) {
    const gateway = await this.prisma.paymentGateway.findUnique({
      where: { id: gatewayId },
      select: {
        id: true,
        provider: true,
        displayName: true,
        isEnabled: true,
        mode: true,
      },
    });

    if (!gateway || gateway.provider === 'MANUAL') {
      throw new NotFoundException('Payment gateway not found.');
    }

    const balance = await this.balanceSync.getStoredBalance(gateway);
    const history = await this.balanceSync.getHistory(gateway.id);

    return { ...balance, history };
  }

  async refresh(gatewayId: string) {
    const gateway = await this.prisma.paymentGateway.findUnique({
      where: { id: gatewayId },
      select: {
        id: true,
        provider: true,
        displayName: true,
        isEnabled: true,
        mode: true,
      },
    });

    if (!gateway || gateway.provider === 'MANUAL') {
      throw new NotFoundException('Payment gateway not found.');
    }

    const balance = await this.balanceSync.syncGateway(gateway);
    const history = await this.balanceSync.getHistory(gateway.id);

    return { ...balance, history };
  }
}
