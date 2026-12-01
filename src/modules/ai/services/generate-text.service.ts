import { Injectable } from '@nestjs/common';
import { generateText } from 'ai';
import type { GenerateTextRequestDto } from '../dto/requests/generate-text.request.dto.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';
import type { AIRequestContext } from '../context/ai-request-context.interface.js';
import { AIKnowledgeResolverService } from '../knowledge/services/ai-knowledge-resolver.service.js';

/** Generates a complete text response using the active database-configured AI model. */
@Injectable()
export class GenerateTextService {
  constructor(
    private readonly providerFactory: AIProviderFactory,
    private readonly knowledgeResolver: AIKnowledgeResolverService,
  ) {}

  async execute(
    request: GenerateTextRequestDto,
    context: AIRequestContext,
  ): Promise<Awaited<ReturnType<typeof generateText>>> {
    const knowledge = this.knowledgeResolver.resolve(context);
    const { model } = await this.providerFactory.resolveActiveModel();
    return generateText({
      model,
      prompt: request.prompt,
      system: [request.system, knowledge.systemInstruction]
        .filter(Boolean)
        .join('\n\n'),
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
    });
  }
}
