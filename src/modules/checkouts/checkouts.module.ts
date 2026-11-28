import { Module } from '@nestjs/common';
import { EmailModule } from '../../infrastructure/messaging/email/email.module.js';
import { PaymentModule } from '../payments/payments.module.js';
import { StockReservationModule } from '../stock-reservations/stock-reservation.module.js';
import { CheckoutController } from './controllers/checkout.controller.js';
import { CheckoutWebhookController } from './controllers/checkout-webhook.controller.js';
import { AdminCheckoutController } from './controllers/admin-checkout.controller.js';
import { CheckoutExpiryProcessor } from './processors/checkout-expiry.processor.js';
import { CheckoutExpiryService } from './services/checkout-expiry.service.js';
import { CheckoutService } from './services/checkout.service.js';
import { HandleCheckoutPaymentEventService } from './services/handle-checkout-payment-event.service.js';
import { AdminCheckoutService } from './services/admin-checkout.service.js';
import { CheckoutReconciliationProcessor } from './processors/checkout-reconciliation.processor.js';
import { CheckoutReconciliationService } from './services/checkout-reconciliation.service.js';

@Module({
  imports: [PaymentModule, StockReservationModule, EmailModule],
  controllers: [
    CheckoutController,
    CheckoutWebhookController,
    AdminCheckoutController,
  ],
  providers: [
    CheckoutService,
    AdminCheckoutService,
    CheckoutExpiryService,
    CheckoutExpiryProcessor,
    CheckoutReconciliationProcessor,
    CheckoutReconciliationService,
    HandleCheckoutPaymentEventService,
  ],
  exports: [CheckoutService],
})
export class CheckoutsModule {}
