import { Body, Controller, Get, Post, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { pipeTextStreamToResponse } from 'ai';
import type { Response } from 'express';
import { UserJwtAuthGuard } from '../../../common/guards/user-jwt-auth.guard.js';
import { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { GenerateObjectRequestDto } from '../dto/requests/generate-object.request.dto.js';
import { GenerateTextRequestDto } from '../dto/requests/generate-text.request.dto.js';
import { AIProviderResponseDto } from '../dto/responses/ai-provider.response.dto.js';
import { GenerateObjectService } from '../services/generate-object.service.js';
import { GenerateTextService } from '../services/generate-text.service.js';
import { GetAIProvidersService } from '../services/get-ai-providers.service.js';
import { StreamChatService } from '../services/stream-chat.service.js';

@ApiTags('AI')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard)
@Controller('ai')
export class AIController {
  constructor(
    private readonly streamChatService: StreamChatService,
    private readonly generateTextService: GenerateTextService,
    private readonly generateObjectService: GenerateObjectService,
    private readonly getAIProvidersService: GetAIProvidersService,
  ) {}

  @Post('chat')
  @ApiOperation({
    summary: 'Stream an AI chat completion',
    description:
      'Streams generated text as a plain-text response. Requires an authenticated staff session.',
  })
  async streamChat(
    @Body() dto: ChatRequestDto,
    @Res() response: Response,
  ): Promise<void> {
    const result = this.streamChatService.execute(dto);

    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('X-Accel-Buffering', 'no');

    await pipeTextStreamToResponse({
      response,
      stream: result.textStream,
    });
  }

  @Post('generate-text')
  @ApiOperation({ summary: 'Generate a complete AI text response' })
  generateText(
    @Body() dto: GenerateTextRequestDto,
  ): ReturnType<GenerateTextService['execute']> {
    return this.generateTextService.execute(dto);
  }

  @Post('generate-object')
  @ApiOperation({
    summary: 'Generate structured AI output using a JSON Schema',
  })
  generateObject(
    @Body() dto: GenerateObjectRequestDto,
  ): ReturnType<GenerateObjectService['execute']> {
    return this.generateObjectService.execute(dto);
  }

  @Get('providers')
  @ApiOperation({
    summary: 'List available AI providers and their configuration status',
  })
  @ApiOkResponse({ type: AIProviderResponseDto, isArray: true })
  getProviders(): AIProviderResponseDto[] {
    return this.getAIProvidersService.execute();
  }
}
