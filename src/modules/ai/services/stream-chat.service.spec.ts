import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AIRequestContext } from '../context/ai-request-context.interface.js';
import type { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { AIToolFactory } from '../tools/registry/ai-tool.factory.js';
import { AIProviderFactory } from '../strategies/ai-provider.factory.js';
import { StreamChatService } from './stream-chat.service.js';
import { AIAccessResolverService } from '../access/services/ai-access-resolver.service.js';
import { AIKnowledgeResolverService } from '../knowledge/services/ai-knowledge-resolver.service.js';

const { streamTextMock, stepCountIsMock } = vi.hoisted(() => ({
  streamTextMock: vi.fn(),
  stepCountIsMock: vi.fn((count: number) => ({ type: 'step-count', count })),
}));

vi.mock('ai', () => ({
  streamText: streamTextMock,
  stepCountIs: stepCountIsMock,
}));

describe('StreamChatService', () => {
  const context: AIRequestContext = {
    actor: {
      type: 'staff',
      authenticated: true,
      userId: 'verified-user-id',
      role: 'ADMIN' as AIRequestContext['actor'] extends { role: infer R }
        ? R
        : never,
    },
    store: null,
    channel: 'admin',
  };
  const request = {
    messages: [{ role: 'user', content: 'Tell me about this store.' }],
    system: 'You are a helpful assistant.',
    temperature: 0.4,
    maxOutputTokens: 500,
  } as ChatRequestDto;

  const model = { modelId: 'test-model' };
  const tools = { get_store_information: { execute: vi.fn() } };
  const streamResult = { textStream: 'stream' };

  let providerFactory: { resolveActiveModel: ReturnType<typeof vi.fn> };
  let toolFactory: { createTools: ReturnType<typeof vi.fn> };
  let accessResolver: { assertCanUse: ReturnType<typeof vi.fn> };
  let knowledgeResolver: { resolve: ReturnType<typeof vi.fn> };
  let service: StreamChatService;

  beforeEach(() => {
    vi.clearAllMocks();
    providerFactory = {
      resolveActiveModel: vi.fn().mockResolvedValue({ model }),
    };
    toolFactory = {
      createTools: vi.fn().mockReturnValue(tools),
    };
    accessResolver = { assertCanUse: vi.fn().mockResolvedValue(undefined) };
    knowledgeResolver = {
      resolve: vi
        .fn()
        .mockReturnValue({ systemInstruction: 'Knowledge boundary.' }),
    };
    streamTextMock.mockReturnValue(streamResult);
    service = new StreamChatService(
      providerFactory as unknown as AIProviderFactory,
      toolFactory as unknown as AIToolFactory,
      accessResolver as unknown as AIAccessResolverService,
      knowledgeResolver as unknown as AIKnowledgeResolverService,
    );
  });

  it('passes request-scoped tools and a bounded tool loop to streamText', async () => {
    await expect(service.execute(request, context)).resolves.toBe(streamResult);

    expect(accessResolver.assertCanUse).toHaveBeenCalledWith(context);
    expect(providerFactory.resolveActiveModel).toHaveBeenCalledOnce();
    expect(knowledgeResolver.resolve).toHaveBeenCalledWith(context);
    expect(toolFactory.createTools).toHaveBeenCalledWith(context);
    expect(stepCountIsMock).toHaveBeenCalledWith(5);
    expect(streamTextMock).toHaveBeenCalledWith({
      model,
      messages: request.messages,
      system: 'You are a helpful assistant.\n\nKnowledge boundary.',
      temperature: request.temperature,
      maxOutputTokens: request.maxOutputTokens,
      tools,
      stopWhen: { type: 'step-count', count: 5 },
    });
  });

  it('does not start a model stream when the actor is not allowed to use AI', async () => {
    accessResolver.assertCanUse.mockRejectedValue(
      new Error('AI access denied'),
    );

    await expect(service.execute(request, context)).rejects.toThrow(
      'AI access denied',
    );
    expect(providerFactory.resolveActiveModel).not.toHaveBeenCalled();
    expect(streamTextMock).not.toHaveBeenCalled();
  });

  it('does not start a model stream if tool materialization fails', async () => {
    toolFactory.createTools.mockImplementation(() => {
      throw new Error('Tool setup failed');
    });

    await expect(service.execute(request, context)).rejects.toThrow(
      'Tool setup failed',
    );
    expect(streamTextMock).not.toHaveBeenCalled();
  });
});
