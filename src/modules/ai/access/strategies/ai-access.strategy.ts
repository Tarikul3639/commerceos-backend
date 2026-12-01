import { Injectable } from '@nestjs/common';
import type {
  AIAccessActorType,
  Role,
} from '../../../../infrastructure/database/generated/prisma/enums.js';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';

export interface AIAccessPolicyIdentity {
  readonly id: string;
  readonly actorType: AIAccessActorType;
  readonly role: Role | null;
}

/** Maps a trusted AI actor to its persisted access-policy identity. */
@Injectable()
export class AIAccessStrategy {
  resolve(context: AIRequestContext): AIAccessPolicyIdentity {
    switch (context.actor.type) {
      case 'staff':
        return {
          id: `STAFF:${context.actor.role}`,
          actorType: 'STAFF',
          role: context.actor.role,
        };
      case 'customer':
        return { id: 'CUSTOMER:ALL', actorType: 'CUSTOMER', role: null };
      case 'guest':
        return { id: 'GUEST:ALL', actorType: 'GUEST', role: null };
    }
  }

  defaults(): readonly (AIAccessPolicyIdentity & { enabled: boolean })[] {
    const staffRoles: Role[] = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'EMPLOYEE'];
    return [
      ...staffRoles.map((role) => ({
        id: `STAFF:${role}`,
        actorType: 'STAFF' as const,
        role,
        enabled: true,
      })),
      { id: 'CUSTOMER:ALL', actorType: 'CUSTOMER', role: null, enabled: true },
      { id: 'GUEST:ALL', actorType: 'GUEST', role: null, enabled: true },
    ];
  }
}
