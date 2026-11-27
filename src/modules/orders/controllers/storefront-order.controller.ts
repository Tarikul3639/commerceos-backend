import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { CreateOrderDto } from '../dto/requests/create-order.dto.js';
import { CustomerOrderQueryDto } from '../dto/requests/customer-order-query.dto.js';
import { CreateOrderService } from '../services/create-order.service.js';
import { GetCustomerOrdersService } from '../services/get-customer-orders.service.js';
import { StockReservationService } from '../../stock-reservations/services/stock-reservation.service.js';
import { StockReservationReleaseService } from '../../stock-reservations/services/stock-reservation-release.service.js';

@ApiTags('Storefront Orders')
@ApiBearerAuth()
@UseGuards(CustomerJwtAuthGuard)
@Controller('auth/customer/orders')
export class StorefrontOrderController {
  constructor(
    private readonly createOrderService: CreateOrderService,
    private readonly getCustomerOrdersService: GetCustomerOrdersService,
    private readonly stockReservationService: StockReservationService,
    private readonly stockReservationReleaseService: StockReservationReleaseService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create an order for the authenticated customer' })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentCustomer('id') customerId: string,
  ) {
    // Never trust a customer ID supplied by the browser. Storefront orders
    // have no admin actor, so the order is created with userId = null.
    return this.createOrderService.execute({ ...dto, customerId }, null);
  }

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
