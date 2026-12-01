import { Injectable } from '@nestjs/common';
import type { ToolSet } from 'ai';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import { AIToolRegistry } from './ai-tool.registry.js';

/**
 * Materializes a fresh native AI SDK ToolSet for each AI request.
 *
 * Never cache the result: domain tool providers capture the trusted request
 * context in execute closures, so sharing a ToolSet across requests could
 * leak one actor's identity or store context into another request.
 */
@Injectable()
export class AIToolFactory {
  constructor(private readonly registry: AIToolRegistry) {}

  createTools(context: AIRequestContext): ToolSet {
    const tools: Record<string, ToolSet[string]> = {};

    for (const provider of this.registry.getProviders()) {
      const providerTools = provider.getTools(context);

      for (const [name, definition] of Object.entries(providerTools)) {
        if (!/^[a-zA-Z0-9_-]+$/.test(name)) {
          throw new Error(
            `AI tool provider registered an invalid tool name: "${name}".`,
          );
        }

        if (Object.hasOwn(tools, name)) {
          throw new Error(
            `Duplicate AI tool name "${name}" was registered by multiple providers.`,
          );
        }

        tools[name] = definition;
      }
    }

    return Object.freeze(tools);
  }
}
