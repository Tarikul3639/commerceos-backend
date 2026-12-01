import type { Permission } from '../../../infrastructure/database/generated/prisma/enums.js';
import type { AIRequestChannel } from '../context/ai-request-context.interface.js';

/** Controls which authenticated actor may execute an AI tool. */
export type AIToolAudience = 'public' | 'customer' | 'staff';

/** Whether a tool only reads data or may change commerce state. */
export type AIToolEffect = 'read' | 'write';

/**
 * CommerceOS authorization metadata kept separate from the AI SDK Tool type.
 * Native executable tools are created with the official AI SDK tool() helper.
 */
export interface AIToolPermission {
  readonly audience: AIToolAudience;
  readonly effect: AIToolEffect;
  readonly requiresConfirmation: boolean;
  readonly storeScoped?: boolean;
  /** Staff tools must declare every required backend permission. */
  readonly requiredPermissions?: readonly Permission[];
  /** Optional channel allow-list, evaluated against trusted request context. */
  readonly allowedChannels?: readonly AIRequestChannel[];
}
