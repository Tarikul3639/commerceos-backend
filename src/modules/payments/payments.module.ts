import { Module } from '@nestjs/common';
import { StripeGatewayModule } from '../../infrastructure/payment-gateways/stripe/stripe-gateway.module.js';
import { StripePaymentGatewayAdapter } from '../../infrastructure/payment-gateways/stripe/stripe-payment-gateway.adapter.js';
import { StripeBalanceAdapter } from '../../infrastructure/payment-gateways/stripe/stripe-balance.adapter.js';
import { OrderModule } from '../orders/order.module.js';
import { MessagingModule } from '../messaging/messaging.module.js';
import { PaymentController } from './controllers/payment.controller.js';
import { RefundController } from './controllers/refund.controller.js';
import { GatewayBalanceController } from './controllers/gateway-balance.controller.js';
import { PaymentStrategyFactory } from './strategies/payment-strategy.factory.js';
import { PAYMENT_STRATEGIES } from './strategies/payment-strategy.tokens.js';
import { GATEWAY_BALANCE_PROVIDERS } from './contracts/gateway-balance.tokens.js';
import { GatewayBalanceSyncService } from './services/gateway-balance-sync.service.js';
import { GetGatewayBalancesService } from './services/get-gateway-balances.service.js';
import { GetGatewayBalanceDetailsService } from './services/get-gateway-balance-details.service.js';
import { CreateRefundService } from './services/create-refund.service.js';
import { GetPaymentService } from './services/get-payment.service.js';
import { GetPaymentsService } from './services/get-payments.service.js';
import { UpdatePaymentStatusService } from './services/update-payment-status.service.js';
import { GetPaymentsSummaryService } from './services/get-payments-summary.service.js';
import { UpdateRefundStatusService } from './services/update-refund-status.service.js';

@Module({
  imports: [StripeGatewayModule, OrderModule, MessagingModule],
  controllers: [PaymentController, RefundController, GatewayBalanceController],
  providers: [
    {
      provide: PAYMENT_STRATEGIES,
      useFactory: (stripeAdapter: StripePaymentGatewayAdapter) => [
        stripeAdapter,
      ],
      inject: [StripePaymentGatewayAdapter],
    },
    PaymentStrategyFactory,
    {
      provide: GATEWAY_BALANCE_PROVIDERS,
      useFactory: (stripeBalanceAdapter: StripeBalanceAdapter) => [
        stripeBalanceAdapter,
      ],
      inject: [StripeBalanceAdapter],
    },
    GatewayBalanceSyncService,
    GetGatewayBalancesService,
    GetGatewayBalanceDetailsService,
    CreateRefundService,
    GetPaymentService,
    GetPaymentsService,
    UpdatePaymentStatusService,
    GetPaymentsSummaryService,
    UpdateRefundStatusService,
  ],
  exports: [
    GetPaymentService,
    PaymentStrategyFactory,
    UpdateRefundStatusService,
  ],
})
export class PaymentModule {}
