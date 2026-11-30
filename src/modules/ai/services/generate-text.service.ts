import { Injectable } from '@nestjs/common';
import { generateText } from 'ai';
import type { GenerateTextRequestDto } from '../dto/requests/generate-text.request.dto.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';

/** Generates a complete text response using the active database-configured AI model. */
@Injectable()
export class GenerateTextService {
  constructor(private readonly providerFactory: AIProviderFactory) {}

  async execute(
    request: GenerateTextRequestDto,
  ): Promise<Awaited<ReturnType<typeof generateText>>> {
    const { model } = await this.providerFactory.resolveActiveModel();
    return generateText({
      model,
      prompt: request.prompt,
      system: request.system,
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
    });
  }
}
