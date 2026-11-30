import { Injectable } from '@nestjs/common';
import { streamText } from 'ai';
import type { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';

/** Creates a provider-neutral chat stream using the active saved AI configuration. */
@Injectable()
export class StreamChatService {
  constructor(private readonly providerFactory: AIProviderFactory) {}

  async execute(
    request: ChatRequestDto,
  ): Promise<ReturnType<typeof streamText>> {
    const { model } = await this.providerFactory.resolveActiveModel();
    return streamText({
      model,
      messages: request.messages,
      system: request.system,
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
    });
  }
}
