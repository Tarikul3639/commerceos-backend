import { Module } from '@nestjs/common';
import { StripeClient } from '../../infrastructure/payment-gateways/stripe/stripe.client.js';
import { StripeStrategy } from '../../infrastructure/payment-gateways/stripe/stripe.strategy.js';
import { PaymentController } from './controllers/payment.controller.js';
import { RefundController } from './controllers/refund.controller.js';
import { CreateRefundService } from './services/create-refund.service.js';
import { GetPaymentService } from './services/get-payment.service.js';
import { GetPaymentsService } from './services/get-payments.service.js';
import { UpdatePaymentStatusService } from './services/update-payment-status.service.js';
import { GetPaymentsSummaryService } from './services/get-payments-summary.service.js';

@Module({
  controllers: [PaymentController, RefundController],
  providers: [
    StripeClient,
    StripeStrategy,
    CreateRefundService,
    GetPaymentService,
    GetPaymentsService,
    UpdatePaymentStatusService,
    GetPaymentsSummaryService,
  ],
  exports: [GetPaymentService, StripeClient, StripeStrategy],
})
export class PaymentModule {}
