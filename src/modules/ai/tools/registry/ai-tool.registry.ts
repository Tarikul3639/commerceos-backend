import { Injectable } from '@nestjs/common';
import type { ToolSet } from 'ai';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';

import { StoreTools } from '../store/store.tools.js';

/** A domain module that creates native SDK tools for one trusted AI request. */
export interface AIToolProvider {
  getTools(context: AIRequestContext): ToolSet;
}

/**
 * Central catalog of domain tool providers.
 *
 * Keep this class as composition only: domain services own tool definitions,
 * schemas, and execute-time authorization. Add future Product/Order/Customer/
 * Cart providers here after their native SDK tools have been implemented.
 */
@Injectable()
export class AIToolRegistry {
  private readonly providers: readonly AIToolProvider[];

  constructor(storeTools: StoreTools) {
    this.providers = Object.freeze([storeTools]);
  }

  getProviders(): readonly AIToolProvider[] {
    return this.providers;
  }
}
