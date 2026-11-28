import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { CreateCheckoutDto } from '../dto/requests/create-checkout.dto.js';
import { CheckoutService } from '../services/checkout.service.js';

@ApiTags('Storefront Checkouts')
@ApiBearerAuth()
@UseGuards(CustomerJwtAuthGuard)
@Controller('auth/customer/checkouts')
export class StorefrontCheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post()
  @ApiOperation({
    summary: 'Start a checkout without creating an Order for online payments',
  })
  create(
    @Body() dto: CreateCheckoutDto,
    @CurrentCustomer('id') customerId: string,
  ) {
    return this.checkoutService.create(dto, customerId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get a checkout owned by the authenticated customer',
  })
  findOne(
    @Param('id') checkoutId: string,
    @CurrentCustomer('id') customerId: string,
  ) {
    return this.checkoutService.getOwned(checkoutId, customerId);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Cancel a pending checkout and release its holds' })
  cancel(
    @Param('id') checkoutId: string,
    @CurrentCustomer('id') customerId: string,
  ) {
    return this.checkoutService.cancelOwned(checkoutId, customerId);
  }
}
