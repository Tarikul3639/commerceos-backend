import { Controller, Get, Param } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { GetPublicOrderTrackingService } from '../services/get-public-order-tracking.service.js';

@ApiTags('Public Order Tracking')
@Controller('storefront/orders')
export class PublicOrderTrackingController {
  constructor(
    private readonly getPublicOrderTrackingService: GetPublicOrderTrackingService,
  ) {}

  @Get('track/:orderNumber')
  @ApiOperation({
    summary: 'Track an order publicly using its human-readable order number',
  })
  @ApiParam({
    name: 'orderNumber',
    description: 'The human-readable order number provided after checkout',
  })
  track(@Param('orderNumber') orderNumber: string) {
    return this.getPublicOrderTrackingService.execute(orderNumber);
  }
}
