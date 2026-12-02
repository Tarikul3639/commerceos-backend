import { Module } from '@nestjs/common';
import { MessagingModule } from '../messaging/messaging.module.js';
import { AdminStockReservationController } from './controllers/admin-stock-reservation.controller.js';
import { StorefrontStockReservationController } from './controllers/storefront-stock-reservation.controller.js';

import { StockReservationExpiryProcessor } from './processors/stock-reservation-expiry.processor.js';
import { StockReservationExpiryService } from './services/stock-reservation-expiry.service.js';
import { AdminStockReservationService } from './services/admin-stock-reservation.service.js';
import { GetStockReservationsSummaryService } from './services/get-stock-reservations-summary.service.js';
import { StockReservationReleaseService } from './services/stock-reservation-release.service.js';
import { StockReservationService } from './services/stock-reservation.service.js';

@Module({
  imports: [MessagingModule],
  controllers: [
    AdminStockReservationController,
    StorefrontStockReservationController,
  ],
  providers: [
    StockReservationService,
    AdminStockReservationService,
    GetStockReservationsSummaryService,
    StockReservationReleaseService,
    StockReservationExpiryService,
    StockReservationExpiryProcessor,
  ],
  exports: [
    StockReservationService,
    StockReservationReleaseService,
    StockReservationExpiryService,
  ],
})
export class StockReservationModule {}
