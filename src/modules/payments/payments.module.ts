import { Module } from '@nestjs/common';
import { StripeGatewayModule } from '../../infrastructure/payment-gateways/stripe/stripe-gateway.module.js';
import { StripePaymentGatewayAdapter } from '../../infrastructure/payment-gateways/stripe/stripe-payment-gateway.adapter.js';
import { PaymentController } from './controllers/payment.controller.js';
import { RefundController } from './controllers/refund.controller.js';
import { PaymentStrategyFactory } from './strategies/payment-strategy.factory.js';
import { PAYMENT_STRATEGIES } from './strategies/payment-strategy.tokens.js';
import { CreateRefundService } from './services/create-refund.service.js';
import { GetPaymentService } from './services/get-payment.service.js';
import { GetPaymentsService } from './services/get-payments.service.js';
import { UpdatePaymentStatusService } from './services/update-payment-status.service.js';
import { GetPaymentsSummaryService } from './services/get-payments-summary.service.js';

@Module({
  imports: [StripeGatewayModule],
  controllers: [PaymentController, RefundController],
  providers: [
    {
      provide: PAYMENT_STRATEGIES,
      useFactory: (stripeAdapter: StripePaymentGatewayAdapter) => [
        stripeAdapter,
      ],
      inject: [StripePaymentGatewayAdapter],
    },
    PaymentStrategyFactory,
    CreateRefundService,
    GetPaymentService,
    GetPaymentsService,
    UpdatePaymentStatusService,
    GetPaymentsSummaryService,
  ],
  exports: [GetPaymentService, PaymentStrategyFactory],
})
export class PaymentModule {}
