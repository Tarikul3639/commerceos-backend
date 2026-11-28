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
import { PaymentStrategyFactory } from '../../payments/strategies/payment-strategy.factory.js';
import { HandleCheckoutPaymentEventService } from '../services/handle-checkout-payment-event.service.js';
import { UpdateRefundStatusService } from '../../payments/services/update-refund-status.service.js';

@Controller('payments/webhooks')
export class CheckoutWebhookController {
  constructor(
    private readonly paymentStrategyFactory: PaymentStrategyFactory,
    private readonly configService: ConfigService,
    private readonly webhookService: HandleCheckoutPaymentEventService,
    private readonly refundStatusService: UpdateRefundStatusService,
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

    let event;
    try {
      event = this.paymentStrategyFactory
        .get('STRIPE')
        .verifyWebhookEvent(request.rawBody, signature, webhookSecret);
    } catch {
      throw new BadRequestException('Invalid Stripe webhook signature.');
    }

    if (event) {
      await this.webhookService.execute(event);
    } else {
      const refundEvent = this.paymentStrategyFactory
        .get('STRIPE')
        .verifyRefundWebhookEvent(request.rawBody, signature, webhookSecret);
      if (refundEvent) await this.refundStatusService.execute(refundEvent);
    }
    return { received: true };
  }
}
