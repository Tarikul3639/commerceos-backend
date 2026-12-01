import { Injectable } from '@nestjs/common';
import type { Role } from '../../../../infrastructure/database/generated/prisma/enums.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import type { UpdateAIAccessPolicyDto } from '../dto/update-ai-access.dto.js';
import { AIAccessStrategy } from '../strategies/ai-access.strategy.js';

/** Persistence operations and backward-compatible defaults for AI access policies. */
@Injectable()
export class AIAccessPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly strategy: AIAccessStrategy,
  ) {}

  async list() {
    const defaults = this.strategy.defaults();
    await this.prisma.$transaction(
      defaults.map((policy) =>
        this.prisma.aIAccessPolicy.upsert({
          where: { id: policy.id },
          create: policy,
          update: {},
        }),
      ),
    );

    const policies = await this.prisma.aIAccessPolicy.findMany();
    const byId = new Map(policies.map((policy) => [policy.id, policy]));
    return defaults.map((policy) => byId.get(policy.id)!);
  }

  async getEnabled(id: string): Promise<boolean> {
    const policy = this.strategy.defaults().find((item) => item.id === id);
    if (!policy) return false;

    const saved = await this.prisma.aIAccessPolicy.upsert({
      where: { id },
      create: policy,
      update: {},
    });
    return saved.enabled;
  }

  async update(dto: UpdateAIAccessPolicyDto) {
    const role = dto.actorType === 'STAFF' ? (dto.role as Role) : null;
    const id =
      dto.actorType === 'STAFF' ? `STAFF:${role}` : `${dto.actorType}:ALL`;

    await this.prisma.aIAccessPolicy.upsert({
      where: { id },
      create: {
        id,
        actorType: dto.actorType,
        role,
        enabled: dto.enabled,
      },
      update: { enabled: dto.enabled },
    });

    return this.list();
  }
}
