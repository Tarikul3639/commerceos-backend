import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../../infrastructure/database/generated/prisma/client.js';
import { RetryMessageService } from '../../services/retry-message.service.js';
import { GetMessagesDto } from '../dto/get-messages.dto.js';
import { GetMessageByIdService } from '../services/get-message-by-id.service.js';
import { GetMessageSummaryService } from '../services/get-message-summary.service.js';
import { GetMessagesService } from '../services/get-messages.service.js';

@ApiTags('Messages')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
@Controller('messaging/messages')
export class MessagesController {
  constructor(
    private readonly getMessages: GetMessagesService,
    private readonly getMessageById: GetMessageByIdService,
    private readonly getMessageSummary: GetMessageSummaryService,
    private readonly retryMessage: RetryMessageService,
  ) {}

  @Get()
  @Permissions(Permission.MESSAGES_READ)
  @ApiOperation({ summary: 'Get paginated messages across delivery channels' })
  findAll(@Query() query: GetMessagesDto) {
    return this.getMessages.execute(query);
  }

  @Get('summary')
  @Permissions(Permission.MESSAGES_READ)
  @ApiOperation({ summary: 'Get message delivery summary' })
  getSummary() {
    return this.getMessageSummary.execute();
  }

  @Get(':id')
  @Permissions(Permission.MESSAGES_READ)
  @ApiOperation({ summary: 'Get message details and delivery attempts' })
  findOne(@Param('id') id: string) {
    return this.getMessageById.execute(id);
  }

  @Post(':id/retry')
  @Permissions(Permission.MESSAGES_RETRY)
  @ApiOperation({
    summary: 'Schedule an eligible failed message retry through the outbox',
  })
  retry(@Param('id') id: string) {
    return this.retryMessage.execute(id);
  }
}
