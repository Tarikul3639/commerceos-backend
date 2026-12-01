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
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import type { UserJwtPayload } from '../../../common/interfaces/user-jwt-payload.interface.js';
import { AIContextService } from '../context/ai-context.service.js';
import { ChatRequestDto } from '../dto/requests/chat.request.dto.js';
import { GenerateObjectRequestDto } from '../dto/requests/generate-object.request.dto.js';
import { GenerateTextRequestDto } from '../dto/requests/generate-text.request.dto.js';
import { AIProviderResponseDto } from '../dto/responses/ai-provider.response.dto.js';
import { GenerateObjectService } from '../services/generate-object.service.js';
import { GenerateTextService } from '../services/generate-text.service.js';
import { GetAIProvidersService } from '../services/get-ai-providers.service.js';
import { StreamChatService } from '../services/stream-chat.service.js';
import { AIAccessResolverService } from '../access/services/ai-access-resolver.service.js';
import { AIThrottlingGuard } from '../throttling/guards/ai-throttling.guard.js';

@ApiTags('AI - Staff')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard)
@Controller('ai')
export class AIController {
  constructor(
    private readonly streamChatService: StreamChatService,
    private readonly generateTextService: GenerateTextService,
    private readonly generateObjectService: GenerateObjectService,
    private readonly getAIProvidersService: GetAIProvidersService,
    private readonly aiContextService: AIContextService,
    private readonly aiAccessResolver: AIAccessResolverService,
  ) {}

  @Get('access')
  @ApiOperation({
    summary: 'Get AI availability for the authenticated staff role',
  })
  @ApiOkResponse({ schema: { example: { enabled: true } } })
  async getAccess(
    @CurrentUser() user: UserJwtPayload,
  ): Promise<{ enabled: boolean }> {
    const context = this.createStaffContext(user);
    return { enabled: await this.aiAccessResolver.canUse(context) };
  }

  @Post('chat')
  @UseGuards(AIThrottlingGuard)
  @ApiOperation({
    summary: 'Stream an AI chat completion',
    description: 'Requires an authenticated staff session.',
  })
  async streamChat(
    @Body() dto: ChatRequestDto,
    @CurrentUser() user: UserJwtPayload,
    @Res() response: Response,
  ): Promise<void> {
    const context = this.createStaffContext(user);
    const result = await this.streamChatService.execute(dto, context);
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('X-Accel-Buffering', 'no');
    await pipeTextStreamToResponse({ response, stream: result.textStream });
  }

  @Post('generate-text')
  @UseGuards(AIThrottlingGuard)
  @ApiOperation({ summary: 'Generate a complete AI text response' })
  generateText(
    @Body() dto: GenerateTextRequestDto,
    @CurrentUser() user: UserJwtPayload,
  ): Promise<Awaited<ReturnType<GenerateTextService['execute']>>> {
    const context = this.createStaffContext(user);
    return this.aiAccessResolver
      .assertCanUse(context)
      .then(() => this.generateTextService.execute(dto, context));
  }

  @Post('generate-object')
  @UseGuards(AIThrottlingGuard)
  @ApiOperation({
    summary: 'Generate structured AI output using a JSON Schema',
  })
  generateObject(
    @Body() dto: GenerateObjectRequestDto,
    @CurrentUser() user: UserJwtPayload,
  ): Promise<Awaited<ReturnType<GenerateObjectService['execute']>>> {
    const context = this.createStaffContext(user);
    return this.aiAccessResolver
      .assertCanUse(context)
      .then(() => this.generateObjectService.execute(dto, context));
  }

  private createStaffContext(user: UserJwtPayload) {
    return this.aiContextService.create({
      principal: { type: 'staff', id: user.id, role: user.role },
      channel: 'admin',
    });
  }

  @Get('providers')
  @ApiOperation({
    summary: 'List available AI providers and their configuration status',
  })
  @ApiOkResponse({ type: AIProviderResponseDto, isArray: true })
  getProviders(): Promise<AIProviderResponseDto[]> {
    return this.getAIProvidersService.execute();
  }
}
