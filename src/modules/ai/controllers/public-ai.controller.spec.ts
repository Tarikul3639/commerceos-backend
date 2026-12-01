import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AIContextService } from '../context/ai-context.service.js';
import type { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { StreamChatService } from '../services/stream-chat.service.js';
import { AIAccessResolverService } from '../access/services/ai-access-resolver.service.js';
import { PublicAIController } from './public-ai.controller.js';

const { pipeTextStreamToResponseMock } = vi.hoisted(() => ({
  pipeTextStreamToResponseMock: vi.fn(),
}));

vi.mock('ai', () => ({
  pipeTextStreamToResponse: pipeTextStreamToResponseMock,
}));

describe('PublicAIController', () => {
  const context = {
    actor: {
      type: 'guest' as const,
      authenticated: false as const,
    },
    store: null,
    channel: 'storefront' as const,
  };
  const dto = {
    messages: [{ role: 'user', content: 'Tell me about this store.' }],
  } as ChatRequestDto;
  const stream = { textStream: 'public-stream' };
  const response = {
    setHeader: vi.fn(),
  };

  let streamChatService: { execute: ReturnType<typeof vi.fn> };
  let aiContextService: { create: ReturnType<typeof vi.fn> };
  let aiAccessResolver: { canUse: ReturnType<typeof vi.fn> };
  let controller: PublicAIController;

  beforeEach(() => {
    vi.clearAllMocks();
    streamChatService = {
      execute: vi.fn().mockResolvedValue(stream),
    };
    aiContextService = {
      create: vi.fn().mockReturnValue(context),
    };
    aiAccessResolver = { canUse: vi.fn().mockResolvedValue(true) };
    controller = new PublicAIController(
      streamChatService as unknown as StreamChatService,
      aiContextService as unknown as AIContextService,
      aiAccessResolver as unknown as AIAccessResolverService,
    );
  });

  it('resolves access using the anonymous guest policy', async () => {
    await expect(controller.getAccess()).resolves.toEqual({ enabled: true });
    expect(aiContextService.create).toHaveBeenCalledWith({
      channel: 'storefront',
    });
    expect(aiAccessResolver.canUse).toHaveBeenCalledWith(context);
  });

  it('creates an anonymous guest context without accepting a client identity', async () => {
    await controller.streamChat(dto, response as never);

    expect(aiContextService.create).toHaveBeenCalledWith({
      channel: 'storefront',
    });
    expect(streamChatService.execute).toHaveBeenCalledWith(dto, context);
    expect(pipeTextStreamToResponseMock).toHaveBeenCalledWith({
      response,
      stream: stream.textStream,
    });
  });
});
