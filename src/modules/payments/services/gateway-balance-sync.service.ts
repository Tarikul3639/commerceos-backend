import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import type { PaymentGatewayMode } from '../../../infrastructure/database/generated/prisma/enums.js';
import type { PaymentProviderCode } from '../strategies/payment-strategy.interface.js';
import { GatewayBalanceProvider } from '../contracts/gateway-balance-provider.interface.js';
import { GATEWAY_BALANCE_PROVIDERS } from '../contracts/gateway-balance.tokens.js';
import {
  GatewayBalanceCurrencyDto,
  GatewayBalanceResponseDto,
  GatewayBalanceStatus,
} from '../dto/responses/gateway-balance-response.dto.js';

interface GatewayConfiguration {
  id: string;
  provider: PaymentProviderCode | 'MANUAL';
  displayName: string;
  isEnabled: boolean;
  mode: PaymentGatewayMode;
}

@Injectable()
export class GatewayBalanceSyncService {
  private readonly providersByCode: Map<
    PaymentProviderCode,
    GatewayBalanceProvider
  >;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(GATEWAY_BALANCE_PROVIDERS) providers: GatewayBalanceProvider[],
  ) {
    this.providersByCode = new Map(
      providers.map((provider) => [provider.provider, provider]),
    );
  }

  async getStoredBalance(
    gateway: GatewayConfiguration,
  ): Promise<GatewayBalanceResponseDto> {
    if (gateway.provider === 'MANUAL') {
      return this.createResponse(gateway, 'UNSUPPORTED', {
        currencies: [],
        lastSyncedAt: null,
      });
    }

    if (!gateway.isEnabled) {
      return this.createResponse(
        gateway,
        'DISABLED',
        await this.getLatest(gateway.id),
      );
    }

    if (!this.providersByCode.has(gateway.provider)) {
      return this.createResponse(
        gateway,
        'UNSUPPORTED',
        await this.getLatest(gateway.id),
      );
    }

    const latest = await this.getLatest(gateway.id);
    return this.createResponse(
      gateway,
      latest.lastSyncedAt ? 'CONNECTED' : 'ERROR',
      latest,
      latest.lastSyncedAt
        ? undefined
        : 'No balance snapshot is available. Use Refresh to retrieve the latest balance.',
    );
  }

  async syncGateway(
    gateway: GatewayConfiguration,
  ): Promise<GatewayBalanceResponseDto> {
    if (gateway.provider === 'MANUAL') {
      return this.createResponse(
        gateway,
        'UNSUPPORTED',
        await this.getLatest(gateway.id),
      );
    }

    if (!gateway.isEnabled) {
      return this.createResponse(
        gateway,
        'DISABLED',
        await this.getLatest(gateway.id),
      );
    }

    const provider = this.providersByCode.get(gateway.provider);
    if (!provider) {
      return this.createResponse(
        gateway,
        'UNSUPPORTED',
        await this.getLatest(gateway.id),
      );
    }

    try {
      const balance = await provider.getBalance();
      const currencies = this.mergeCurrencies(
        balance.available,
        balance.pending,
      );
      const fetchedAt = new Date();

      if (currencies.length > 0) {
        await this.prisma.paymentGatewayBalanceSnapshot.createMany({
          data: currencies.map((currency) => ({
            gatewayId: gateway.id,
            provider: gateway.provider,
            currency: currency.currency,
            availableAmount: currency.availableAmount,
            pendingAmount: currency.pendingAmount,
            fetchedAt,
          })),
        });
      }

      return {
        ...this.createResponse(gateway, 'CONNECTED', {
          currencies,
          lastSyncedAt: fetchedAt,
        }),
        livemode: balance.livemode,
      };
    } catch {
      const latest = await this.getLatest(gateway.id);
      return this.createResponse(
        gateway,
        'ERROR',
        latest,
        'Could not retrieve the live balance. Check the gateway credentials and connection.',
      );
    }
  }

  async getHistory(gatewayId: string) {
    const since = new Date();
    since.setDate(since.getDate() - 30);

    const snapshots = await this.prisma.paymentGatewayBalanceSnapshot.findMany({
      where: { gatewayId, fetchedAt: { gte: since } },
      orderBy: { fetchedAt: 'desc' },
      take: 300,
    });

    return snapshots.map((snapshot) => ({
      id: snapshot.id,
      currency: snapshot.currency,
      availableAmount: snapshot.availableAmount.toString(),
      pendingAmount: snapshot.pendingAmount.toString(),
      fetchedAt: snapshot.fetchedAt,
    }));
  }

  private mergeCurrencies(
    available: { currency: string; amount: string }[],
    pending: { currency: string; amount: string }[],
  ): GatewayBalanceCurrencyDto[] {
    const currencies = new Map<string, GatewayBalanceCurrencyDto>();

    for (const item of available) {
      currencies.set(item.currency.toUpperCase(), {
        currency: item.currency.toUpperCase(),
        availableAmount: item.amount,
        pendingAmount: '0',
      });
    }

    for (const item of pending) {
      const currency = item.currency.toUpperCase();
      const current = currencies.get(currency);
      currencies.set(currency, {
        currency,
        availableAmount: current?.availableAmount ?? '0',
        pendingAmount: item.amount,
      });
    }

    return [...currencies.values()].sort((a, b) =>
      a.currency.localeCompare(b.currency),
    );
  }

  private async getLatest(gatewayId: string): Promise<{
    currencies: GatewayBalanceCurrencyDto[];
    lastSyncedAt: Date | null;
  }> {
    const snapshots = await this.prisma.paymentGatewayBalanceSnapshot.findMany({
      where: { gatewayId },
      orderBy: { fetchedAt: 'desc' },
      distinct: ['currency'],
    });

    return {
      currencies: snapshots.map((snapshot) => ({
        currency: snapshot.currency,
        availableAmount: snapshot.availableAmount.toString(),
        pendingAmount: snapshot.pendingAmount.toString(),
      })),
      lastSyncedAt: snapshots[0]?.fetchedAt ?? null,
    };
  }

  private createResponse(
    gateway: GatewayConfiguration,
    status: GatewayBalanceStatus,
    latest: {
      currencies: GatewayBalanceCurrencyDto[];
      lastSyncedAt: Date | null;
    },
    message?: string,
  ): GatewayBalanceResponseDto {
    return {
      gatewayId: gateway.id,
      provider: gateway.provider,
      displayName: gateway.displayName,
      isEnabled: gateway.isEnabled,
      mode: gateway.mode,
      status,
      currencies: latest.currencies,
      lastSyncedAt: latest.lastSyncedAt,
      ...(message ? { message } : {}),
    };
  }
}
