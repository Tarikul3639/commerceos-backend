import { Injectable } from '@nestjs/common';
import { streamText } from 'ai';
import type { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';

/** Runs a provider-neutral chat completion and exposes the AI SDK text stream. */
@Injectable()
export class StreamChatService {
  constructor(private readonly providerFactory: AIProviderFactory) {}

  execute(request: ChatRequestDto): ReturnType<typeof streamText> {
    const { model } = this.providerFactory.resolveActiveModel();

    return streamText({
      model,
      messages: request.messages,
      system: request.system,
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
    });
  }
}
