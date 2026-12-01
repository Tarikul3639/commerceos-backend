import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

import { CustomerJwtAuthGuard } from '../../common/guards/customer-jwt-auth.guard.js';
import { CustomerJwtStrategy } from '../../common/strategies/customer-jwt.strategy.js';

// Controllers
import { OrderController } from './controllers/order.controller.js';
import { OrderReturnController } from './controllers/order-return.controller.js';
import { StorefrontOrderController } from './controllers/storefront-order.controller.js';
import { PublicOrderTrackingController } from './controllers/public-order-tracking.controller.js';

// Services
import { CancelOrderService } from './services/cancel-order.service.js';
import { CreateOrderReturnService } from './services/create-order-return.service.js';
import { CreateOrderService } from './services/create-order.service.js';
import { DecideOrderReturnService } from './services/decide-order-return.service.js';
import { GetOrderReturnService } from './services/get-order-return.service.js';
import { GetOrderReturnsService } from './services/get-order-returns.service.js';
import { GetOrderReturnsSummaryService } from './services/get-order-returns-summary.service.js';
import { GetOrderService } from './services/get-order.service.js';
import { GetOrdersService } from './services/get-orders.service.js';
import { GetCustomerOrdersService } from './services/get-customer-orders.service.js';
import { GetPublicOrderTrackingService } from './services/get-public-order-tracking.service.js';
import { UpdateOrderStatusService } from './services/update-order-status.service.js';
import { GetOrdersSummaryService } from './services/get-orders-summary.service.js';
import { StockReservationModule } from '../stock-reservations/stock-reservation.module.js';
import { MessagingModule } from '../messaging/messaging.module.js';

@Module({
  imports: [PassportModule, StockReservationModule, MessagingModule],
  controllers: [
    OrderController,
    OrderReturnController,
    StorefrontOrderController,
    PublicOrderTrackingController,
  ],

  providers: [
    CustomerJwtStrategy,
    CustomerJwtAuthGuard,
    // Order Services
    CreateOrderService,
    GetOrderService,
    GetOrdersService,
    GetCustomerOrdersService,
    GetPublicOrderTrackingService,
    UpdateOrderStatusService,
    GetOrdersSummaryService,
    CancelOrderService,

    // Order Return Services
    CreateOrderReturnService,
    GetOrderReturnService,
    GetOrderReturnsService,
    GetOrderReturnsSummaryService,
    DecideOrderReturnService,
  ],

  exports: [
    CreateOrderService,
    GetOrderService,
    GetOrdersService,
    CancelOrderService,
    GetCustomerOrdersService,
    GetPublicOrderTrackingService,
  ],
})
export class OrderModule {}
