import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { AIContextService } from '../context/ai-context.service.js';
import type { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { StreamChatService } from '../services/stream-chat.service.js';
import { AIAccessResolverService } from '../access/services/ai-access-resolver.service.js';
import { CustomerAIController } from './customer-ai.controller.js';

const { pipeTextStreamToResponseMock } = vi.hoisted(() => ({
  pipeTextStreamToResponseMock: vi.fn(),
}));

vi.mock('ai', () => ({
  pipeTextStreamToResponse: pipeTextStreamToResponseMock,
}));

describe('CustomerAIController', () => {
  const context = {
    actor: {
      type: 'customer' as const,
      authenticated: true as const,
      customerId: 'verified-customer-id',
    },
    store: null,
    channel: 'storefront' as const,
  };
  const dto = {
    messages: [{ role: 'user', content: 'Where is my order?' }],
  } as ChatRequestDto;
  const stream = { textStream: 'customer-stream' };
  const response = {
    setHeader: vi.fn(),
  };

  let streamChatService: { execute: ReturnType<typeof vi.fn> };
  let aiContextService: { create: ReturnType<typeof vi.fn> };
  let aiAccessResolver: { canUse: ReturnType<typeof vi.fn> };
  let controller: CustomerAIController;

  beforeEach(() => {
    vi.clearAllMocks();
    streamChatService = {
      execute: vi.fn().mockResolvedValue(stream),
    };
    aiContextService = {
      create: vi.fn().mockReturnValue(context),
    };
    aiAccessResolver = { canUse: vi.fn().mockResolvedValue(true) };
    controller = new CustomerAIController(
      streamChatService as unknown as StreamChatService,
      aiContextService as unknown as AIContextService,
      aiAccessResolver as unknown as AIAccessResolverService,
    );
  });

  it('requires the customer JWT guard at controller level', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      CustomerAIController,
    ) as unknown[];

    expect(guards).toContain(CustomerJwtAuthGuard);
  });

  it('resolves access using the authenticated customer identity', async () => {
    await expect(controller.getAccess('verified-customer-id')).resolves.toEqual(
      {
        enabled: true,
      },
    );
    expect(aiContextService.create).toHaveBeenCalledWith({
      principal: { type: 'customer', id: 'verified-customer-id' },
      channel: 'storefront',
    });
    expect(aiAccessResolver.canUse).toHaveBeenCalledWith(context);
  });

  it('builds customer context only from the authenticated customer ID', async () => {
    await controller.streamChat(dto, 'verified-customer-id', response as never);

    expect(aiContextService.create).toHaveBeenCalledWith({
      principal: {
        type: 'customer',
        id: 'verified-customer-id',
      },
      channel: 'storefront',
    });
    expect(streamChatService.execute).toHaveBeenCalledWith(dto, context);
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'no-cache, no-transform',
    );
    expect(response.setHeader).toHaveBeenCalledWith('X-Accel-Buffering', 'no');
    expect(pipeTextStreamToResponseMock).toHaveBeenCalledWith({
      response,
      stream: stream.textStream,
    });
  });
});
