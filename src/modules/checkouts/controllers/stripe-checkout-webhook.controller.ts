import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import Stripe from 'stripe';
import { StripeClient } from '../../../infrastructure/payment-gateways/stripe/stripe.client.js';
import { HandleStripeCheckoutWebhookService } from '../services/handle-stripe-checkout-webhook.service.js';

@Controller('payments/webhooks')
export class StripeCheckoutWebhookController {
  constructor(
    private readonly stripeClient: StripeClient,
    private readonly configService: ConfigService,
    private readonly webhookService: HandleStripeCheckoutWebhookService,
  ) {}

  @Post('stripe')
  @HttpCode(HttpStatus.OK)
  async handle(
    @Req() request: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature?: string,
  ) {
    if (!signature || !request.rawBody) {
      throw new BadRequestException(
        'Missing Stripe webhook signature or raw request body.',
      );
    }

    const webhookSecret = this.configService.get<string>(
      'stripe.webhookSecret',
    );
    if (!webhookSecret) {
      throw new ServiceUnavailableException(
        'Stripe webhook is not configured.',
      );
    }

    let event: Stripe.Event;
    try {
      event = this.stripeClient
        .getClient()
        .webhooks.constructEvent(request.rawBody, signature, webhookSecret);
    } catch {
      throw new BadRequestException('Invalid Stripe webhook signature.');
    }

    await this.webhookService.execute(event);
    return { received: true };
  }
}
