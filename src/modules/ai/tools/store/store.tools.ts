import { Injectable } from '@nestjs/common';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIToolPermission } from '../../contracts/ai-tool.interface.js';
import { AIAuthorizationService } from '../../security/ai-authorization.service.js';
import { StoreToolService } from './store-tool.service.js';

const STORE_INFORMATION_PERMISSION: AIToolPermission = {
  audience: 'public',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['storefront', 'admin', 'api'],
};

/**
 * Creates request-scoped native AI SDK tools.
 *
 * The verified request context is captured by this factory and is never
 * accepted from model-generated arguments. Keep this factory request-scoped
 * at the call site; do not cache its result in a singleton.
 */
@Injectable()
export class StoreTools {
  constructor(
    private readonly storeToolService: StoreToolService,
    private readonly authorizationService: AIAuthorizationService,
  ) {}

  getTools(context: AIRequestContext): ToolSet {
    return {
      get_store_information: tool({
        description:
          'Get the store public business details, contact information, currency, timezone, free-shipping threshold, and active shipping zones. Use this when a visitor asks about the store, how to contact it, its address, currency, or delivery coverage and rates.',
        inputSchema: z.object({}).strict(),
        execute: async () => {
          await this.authorizationService.assertCanExecute(
            STORE_INFORMATION_PERMISSION,
            context,
          );

          return this.storeToolService.getPublicStoreInformation();
        },
      }),
    };
  }
}
