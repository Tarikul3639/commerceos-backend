import { Injectable } from '@nestjs/common';
import { generateObject, jsonSchema } from 'ai';
import type { GenerateObjectRequestDto } from '../dto/requests/generate-object.request.dto.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';
import type { AIRequestContext } from '../context/ai-request-context.interface.js';
import { AIKnowledgeResolverService } from '../knowledge/services/ai-knowledge-resolver.service.js';

/** Generates structured JSON using the active saved provider/model. */
@Injectable()
export class GenerateObjectService {
  constructor(
    private readonly providerFactory: AIProviderFactory,
    private readonly knowledgeResolver: AIKnowledgeResolverService,
  ) {}

  async execute(
    request: GenerateObjectRequestDto,
    context: AIRequestContext,
  ): Promise<Awaited<ReturnType<typeof generateObject>>> {
    const knowledge = this.knowledgeResolver.resolve(context);
    const { model } = await this.providerFactory.resolveActiveModel();
    return generateObject({
      model,
      prompt: request.prompt,
      system: [request.system, knowledge.systemInstruction]
        .filter(Boolean)
        .join('\n\n'),
      schema: jsonSchema(request.schema),
      schemaName: request.schemaName,
      schemaDescription: request.schemaDescription,
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
    });
  }
}
