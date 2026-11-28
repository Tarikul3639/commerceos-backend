import { Module } from '@nestjs/common';
import { EmailModule } from '../../infrastructure/messaging/email/email.module.js';
import { PaymentModule } from '../payments/payment.module.js';
import { StockReservationModule } from '../stock-reservations/stock-reservation.module.js';
import { StorefrontCheckoutController } from './controllers/storefront-checkout.controller.js';
import { CheckoutExpiryProcessor } from './processors/checkout-expiry.processor.js';
import { CheckoutExpiryService } from './services/checkout-expiry.service.js';
import { CheckoutService } from './services/checkout.service.js';
import { HandleStripeCheckoutWebhookService } from './services/handle-stripe-checkout-webhook.service.js';
import { StripeCheckoutWebhookController } from './controllers/stripe-checkout-webhook.controller.js';
import { AdminCheckoutController } from './controllers/admin-checkout.controller.js';
import { AdminCheckoutService } from './services/admin-checkout.service.js';
import { CheckoutReconciliationProcessor } from './processors/checkout-reconciliation.processor.js';
import { CheckoutReconciliationService } from './services/checkout-reconciliation.service.js';

@Module({
  imports: [PaymentModule, StockReservationModule, EmailModule],
  controllers: [
    StorefrontCheckoutController,
    StripeCheckoutWebhookController,
    AdminCheckoutController,
  ],
  providers: [
    CheckoutService,
    AdminCheckoutService,
    CheckoutExpiryService,
    CheckoutExpiryProcessor,
    CheckoutReconciliationProcessor,
    CheckoutReconciliationService,
    HandleStripeCheckoutWebhookService,
  ],
  exports: [CheckoutService],
})
export class CheckoutsModule {}
