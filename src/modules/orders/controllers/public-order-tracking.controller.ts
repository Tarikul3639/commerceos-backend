import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { GetPublicOrderTrackingService } from '../services/get-public-order-tracking.service.js';

@ApiTags('Public Order Tracking')
@Controller('storefront/orders')
export class PublicOrderTrackingController {
  constructor(
    private readonly getPublicOrderTrackingService: GetPublicOrderTrackingService,
  ) {}

  @Get('track/:id')
  @ApiOperation({
    summary: 'Track an order publicly using its order ID',
  })
  @ApiParam({
    name: 'id',
    description: 'The order ID provided after checkout',
  })
  track(@Param('id') orderId: string) {
    return this.getPublicOrderTrackingService.execute(orderId);
  }
}
