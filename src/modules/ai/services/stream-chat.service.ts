import { Injectable } from '@nestjs/common';
import { stepCountIs, streamText } from 'ai';
import type { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import type { AIRequestContext } from '../context/ai-request-context.interface.js';
import { AIToolFactory } from '../tools/registry/ai-tool.factory.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';

/** Creates a provider-neutral chat stream with request-authorized tools. */
@Injectable()
export class StreamChatService {
  constructor(
    private readonly providerFactory: AIProviderFactory,
    private readonly toolFactory: AIToolFactory,
  ) {}

  async execute(
    request: ChatRequestDto,
    context: AIRequestContext,
  ): Promise<ReturnType<typeof streamText>> {
    const { model } = await this.providerFactory.resolveActiveModel();
    const tools = this.toolFactory.createTools(context);

    return streamText({
      model,
      messages: request.messages,
      system: request.system,
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
      tools,
      stopWhen: stepCountIs(5),
    });
  }
}
