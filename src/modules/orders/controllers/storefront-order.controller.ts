import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { CustomerOrderQueryDto } from '../dto/requests/customer-order-query.dto.js';
import { GetCustomerOrdersService } from '../services/get-customer-orders.service.js';

@ApiTags('Storefront Orders')
@ApiBearerAuth()
@UseGuards(CustomerJwtAuthGuard)
@Controller('auth/customer/orders')
export class StorefrontOrderController {
  constructor(
    private readonly getCustomerOrdersService: GetCustomerOrdersService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Get the authenticated customer orders' })
  findAll(
    @CurrentCustomer('id') customerId: string,
    @Query() query: CustomerOrderQueryDto,
  ) {
    return this.getCustomerOrdersService.findAll(customerId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an order owned by the authenticated customer' })
  findOne(
    @CurrentCustomer('id') customerId: string,
    @Param('id') orderId: string,
  ) {
    return this.getCustomerOrdersService.findOne(customerId, orderId);
  }
}
