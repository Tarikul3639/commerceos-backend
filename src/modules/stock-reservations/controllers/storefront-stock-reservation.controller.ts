import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { CreateStockReservationDto } from '../dto/requests/create-stock-reservation.dto.js';
import { StockReservationReleaseService } from '../services/stock-reservation-release.service.js';
import { StockReservationService } from '../services/stock-reservation.service.js';

@ApiTags('Storefront Stock Reservations')
@ApiBearerAuth()
@UseGuards(CustomerJwtAuthGuard)
@Controller('auth/customer/stock-reservations')
export class StorefrontStockReservationController {
  constructor(
    private readonly stockReservationService: StockReservationService,
    private readonly stockReservationReleaseService: StockReservationReleaseService,
  ) {}

  @Get('active')
  @ApiOperation({
    summary: 'Get the authenticated customer active checkout reservation',
  })
  getActive(@CurrentCustomer('id') customerId: string) {
    return this.stockReservationService.getActiveForCustomer(customerId);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Reserve inventory for the authenticated customer checkout',
  })
  create(
    @Body() dto: CreateStockReservationDto,
    @CurrentCustomer('id') customerId: string,
  ) {
    return this.stockReservationService.create({
      customerId,
      items: dto.items,
    });
  }

  @Post('release')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Release an active checkout inventory reservation' })
  release(
    @Body('reservationId') reservationId: string,
    @CurrentCustomer('id') customerId: string,
  ) {
    return this.stockReservationService.releaseOwned(reservationId, customerId);
  }
}
