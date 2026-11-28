import { Module } from '@nestjs/common';
import { UserJwtAuthGuard } from '../../common/guards/user-jwt-auth.guard.js';
import { CustomerJwtAuthGuard } from '../../common/guards/customer-jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/guards/permissions.guard.js';
import { DiscountController } from './controllers/discount.controller.js';
import { PromoController } from './controllers/promo.controller.js';
import { DiscountService } from './services/discount.service.js';
import { PromoValidationService } from './services/promo-validation.service.js';
import { GetDiscountsSummaryService } from './services/get-discounts-summary.service.js';

@Module({
  controllers: [DiscountController, PromoController],
  providers: [
    DiscountService,
    GetDiscountsSummaryService,
    PromoValidationService,
    UserJwtAuthGuard,
    CustomerJwtAuthGuard,
    PermissionsGuard,
  ],
})
export class DiscountModule {}
