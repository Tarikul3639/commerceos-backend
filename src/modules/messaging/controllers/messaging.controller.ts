import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserJwtAuthGuard } from '../../../common/guards/user-jwt-auth.guard.js';
import { CreateMessageService } from '../services/create-message.service.js';
import { RetryMessageService } from '../services/retry-message.service.js';
import { SendMessageDto } from '../dto/send-message.dto.js';
import { RetryMessageDto } from '../dto/retry-message.dto.js';
import type { MessagePayload } from '../core/interfaces/message-payload.interface.js';
import type { TemplateKey } from '../templates/registry/template.registry.js';
import { isTemplateKey } from '../templates/registry/template.registry.js';

@ApiTags('Messaging')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard)
@Controller('messaging')
export class MessagingController {
  constructor(
    private readonly createMessage: CreateMessageService,
    private readonly retryMessage: RetryMessageService,
  ) {}

  @Post('send')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create an outbound message',
    description:
      'Validates and persists a message. Delivery is handled asynchronously; this endpoint does not claim provider delivery.',
  })
  @ApiResponse({ status: 201, description: 'Message created or deduplicated.' })
  @ApiResponse({ status: 400, description: 'Invalid message payload.' })
  send(@Body() dto: SendMessageDto) {
    const templateKey = dto.templateKey;
    if (templateKey && !isTemplateKey(templateKey)) {
      throw new BadRequestException('Unknown messaging template key.');
    }

    const payload: MessagePayload = {
      ...dto,
      templateKey: templateKey as TemplateKey | undefined,
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      context: dto.context,
      templateVariables:
        dto.templateVariables as MessagePayload['templateVariables'],
    };
    return this.createMessage.execute(payload);
  }

  @Post('retry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Schedule a failed message retry',
    description:
      'Moves an eligible retryable failed message back to the durable outbox. Delivery is asynchronous and will resume when Redis is available.',
  })
  @ApiResponse({
    status: 200,
    description: 'Retry scheduled for asynchronous delivery.',
  })
  @ApiResponse({
    status: 400,
    description: 'Message is not eligible for retry.',
  })
  @ApiResponse({ status: 404, description: 'Message not found.' })
  retry(@Body() dto: RetryMessageDto) {
    return this.retryMessage.execute(dto.messageId);
  }
}
