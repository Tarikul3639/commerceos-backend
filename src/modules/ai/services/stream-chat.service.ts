import { Injectable } from '@nestjs/common';
import { stepCountIs, streamText } from 'ai';
import type { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import type { AIRequestContext } from '../context/ai-request-context.interface.js';
import { AIToolFactory } from '../tools/registry/ai-tool.factory.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';
import { AIAccessResolverService } from '../access/services/ai-access-resolver.service.js';
import { AIKnowledgeResolverService } from '../knowledge/services/ai-knowledge-resolver.service.js';

/** Creates a provider-neutral chat stream with request-authorized tools. */
@Injectable()
export class StreamChatService {
  constructor(
    private readonly providerFactory: AIProviderFactory,
    private readonly toolFactory: AIToolFactory,
    private readonly accessResolver: AIAccessResolverService,
    private readonly knowledgeResolver: AIKnowledgeResolverService,
  ) {}

  async execute(
    request: ChatRequestDto,
    context: AIRequestContext,
  ): Promise<ReturnType<typeof streamText>> {
    await this.accessResolver.assertCanUse(context);
    const knowledge = this.knowledgeResolver.resolve(context);
    const { model } = await this.providerFactory.resolveActiveModel();
    const tools = this.toolFactory.createTools(context);

    return streamText({
      model,
      messages: request.messages,
      system: [request.system, knowledge.systemInstruction]
        .filter(Boolean)
        .join('\n\n'),
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
      tools,
      stopWhen: stepCountIs(5),
    });
  }
}
