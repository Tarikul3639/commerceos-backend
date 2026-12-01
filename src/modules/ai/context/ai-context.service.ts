import { Injectable } from '@nestjs/common';
import type {
  AIContextFactoryInput,
  AIRequestContext,
} from './ai-request-context.interface.js';
import { AIContextFactory } from './ai-context.factory.js';

/** Application-facing API for creating request-scoped AI context. */
@Injectable()
export class AIContextService {
  constructor(private readonly contextFactory: AIContextFactory) {}

  create(input: AIContextFactoryInput): AIRequestContext {
    return this.contextFactory.create(input);
  }
}
