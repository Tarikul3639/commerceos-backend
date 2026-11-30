import { Injectable } from '@nestjs/common';
import { generateObject, jsonSchema } from 'ai';
import type { GenerateObjectRequestDto } from '../dto/requests/generate-object.request.dto.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';

/** Generates structured JSON using the active saved provider/model. */
@Injectable()
export class GenerateObjectService {
  constructor(private readonly providerFactory: AIProviderFactory) {}

  async execute(
    request: GenerateObjectRequestDto,
  ): Promise<Awaited<ReturnType<typeof generateObject>>> {
    const { model } = await this.providerFactory.resolveActiveModel();
    return generateObject({
      model,
      prompt: request.prompt,
      system: request.system,
      schema: jsonSchema(request.schema),
      schemaName: request.schemaName,
      schemaDescription: request.schemaDescription,
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
    });
  }
}
