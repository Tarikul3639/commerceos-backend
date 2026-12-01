import { Body, Controller, Get, Post, Res, UseGuards } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { pipeTextStreamToResponse } from 'ai';
import type { Response } from 'express';
import { AIContextService } from '../context/ai-context.service.js';
import { AIAccessResolverService } from '../access/services/ai-access-resolver.service.js';
import { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { StreamChatService } from '../services/stream-chat.service.js';
import { AIThrottlingGuard } from '../throttling/guards/ai-throttling.guard.js';

@ApiTags('AI - Public')
@Controller('ai/public')
export class PublicAIController {
  constructor(
    private readonly streamChatService: StreamChatService,
    private readonly aiContextService: AIContextService,
    private readonly aiAccessResolver: AIAccessResolverService,
  ) {}

  @Get('access')
  @ApiOperation({
    summary: 'Get AI availability for public storefront visitors',
  })
  @ApiOkResponse({ schema: { example: { enabled: true } } })
  async getAccess(): Promise<{ enabled: boolean }> {
    const context = this.aiContextService.create({
      channel: 'storefront',
    });
    return { enabled: await this.aiAccessResolver.canUse(context) };
  }

  @Post('chat')
  @UseGuards(AIThrottlingGuard)
  @ApiOperation({
    summary: 'Stream a public AI chat completion for storefront visitors',
    description:
      'No customer login is required. Only public, read-only AI tools are available.',
  })
  async streamChat(
    @Body() dto: ChatRequestDto,
    @Res() response: Response,
  ): Promise<void> {
    const context = this.aiContextService.create({
      channel: 'storefront',
    });
    const result = await this.streamChatService.execute(dto, context);

    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('X-Accel-Buffering', 'no');
    await pipeTextStreamToResponse({ response, stream: result.textStream });
  }
}
