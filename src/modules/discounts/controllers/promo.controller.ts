import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { ValidatePromoDto } from '../dto/requests/validate-promo.dto.js';
import { PromoValidationService } from '../services/promo-validation.service.js';

@ApiTags('Promotions')
@ApiBearerAuth()
@Controller('discounts')
@UseGuards(CustomerJwtAuthGuard)
export class PromoController {
  constructor(private readonly promoValidation: PromoValidationService) {}

  @Post('validate')
  @ApiOperation({
    summary: 'Validate a promo code against the authenticated customer cart',
    description:
      'Prices and quantities are loaded from the server cart; client totals are never trusted.',
  })
  @ApiOkResponse()
  validate(
    @Body() dto: ValidatePromoDto,
    @CurrentCustomer('id') customerId: string,
  ) {
    return this.promoValidation.validate(customerId, dto.code);
  }
}
