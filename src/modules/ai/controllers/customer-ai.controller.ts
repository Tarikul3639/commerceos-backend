import { Body, Controller, Get, Post, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { pipeTextStreamToResponse } from 'ai';
import type { Response } from 'express';
import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { AIContextService } from '../context/ai-context.service.js';
import { AIAccessResolverService } from '../access/services/ai-access-resolver.service.js';
import { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { StreamChatService } from '../services/stream-chat.service.js';
import { AIThrottlingGuard } from '../throttling/guards/ai-throttling.guard.js';

@ApiTags('AI - Customer')
@ApiBearerAuth()
@UseGuards(CustomerJwtAuthGuard)
@Controller('ai/customer')
export class CustomerAIController {
  constructor(
    private readonly streamChatService: StreamChatService,
    private readonly aiContextService: AIContextService,
    private readonly aiAccessResolver: AIAccessResolverService,
  ) {}

  @Get('access')
  @ApiOperation({
    summary: 'Get AI availability for the authenticated customer',
  })
  @ApiOkResponse({ schema: { example: { enabled: true } } })
  async getAccess(
    @CurrentCustomer('id') customerId: string,
  ): Promise<{ enabled: boolean }> {
    const context = this.aiContextService.create({
      principal: { type: 'customer', id: customerId },
      channel: 'storefront',
    });
    return { enabled: await this.aiAccessResolver.canUse(context) };
  }

  @Post('chat')
  @UseGuards(AIThrottlingGuard)
  @ApiOperation({
    summary: 'Stream an AI chat completion for an authenticated customer',
    description:
      'Customer identity is derived from the verified customer access token.',
  })
  async streamChat(
    @Body() dto: ChatRequestDto,
    @CurrentCustomer('id') customerId: string,
    @Res() response: Response,
  ): Promise<void> {
    const context = this.aiContextService.create({
      principal: {
        type: 'customer',
        id: customerId,
      },
      channel: 'storefront',
    });
    const result = await this.streamChatService.execute(dto, context);

    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('X-Accel-Buffering', 'no');
    await pipeTextStreamToResponse({ response, stream: result.textStream });
  }
}
