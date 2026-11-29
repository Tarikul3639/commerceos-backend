import {
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Inject,
  Logger,
  NotFoundException,
  Param,
  Post,
  Req,
  UnauthorizedException,
  Body,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { MESSAGE_WEBHOOK_PROVIDERS } from '../core/constants/messaging.tokens.js';
import type { ProviderWebhookHandler } from '../interfaces/provider-webhook.interface.js';
import { MessageStatusService } from '../services/message-status.service.js';

@ApiTags('Messaging Webhooks')
@Controller('messaging/webhooks')
export class MessagingWebhookController {
  private readonly logger = new Logger(MessagingWebhookController.name);

  constructor(
    @Inject(MESSAGE_WEBHOOK_PROVIDERS)
    private readonly providers: readonly ProviderWebhookHandler[],
    private readonly messageStatus: MessageStatusService,
  ) {}

  @Post(':provider')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Receive a messaging provider delivery webhook',
    description:
      'Provider adapters must verify the signature against the exact raw request body before any delivery status is changed.',
  })
  @ApiParam({ name: 'provider', example: 'meta' })
  async receive(
    @Param('provider') providerKey: string,
    @Req() request: Request & { rawBody?: Buffer },
    @Body() payload: unknown,
    @Headers() headers: Record<string, string | string[] | undefined>,
  ) {
    const provider = this.providers.find(
      (candidate) => candidate.provider === providerKey,
    );
    if (!provider) throw new NotFoundException('Messaging provider not found.');

    // Never verify a re-serialized JSON body: signature validation needs exact bytes.
    if (!request.rawBody?.length) {
      throw new UnauthorizedException('Raw webhook body is unavailable.');
    }

    const valid = await provider.verifySignature(request.rawBody, headers);
    if (!valid) throw new UnauthorizedException('Invalid webhook signature.');

    const events = await provider.parse(payload, headers);
    const results = await Promise.all(
      events.map(async (event) => {
        try {
          return await this.messageStatus.updateFromProviderWebhook(
            provider.provider,
            event,
          );
        } catch (error) {
          this.logger.error(
            `Unable to apply delivery update for provider message ${event.providerMessageId}.`,
            error instanceof Error ? error.stack : undefined,
          );
          throw error;
        }
      }),
    );

    return {
      received: events.length,
      processed: results.filter(Boolean).length,
    };
  }
}
