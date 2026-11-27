import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { StorefrontPaymentGatewayResponseDto } from '../dto/responses/storefront-payment-gateway-response.dto.js';
import { PaymentGatewayService } from '../services/payment-gateway.service.js';

@ApiTags('Storefront Payment Gateways')
@Controller('storefront/payment-gateways')
export class StorefrontPaymentGatewayController {
  constructor(private readonly paymentGatewayService: PaymentGatewayService) {}

  @Get()
  @ApiOperation({
    summary: 'Get enabled payment gateways available to storefront checkout',
  })
  @ApiOkResponse({
    type: StorefrontPaymentGatewayResponseDto,
    isArray: true,
  })
  findAll(): Promise<StorefrontPaymentGatewayResponseDto[]> {
    return this.paymentGatewayService.findEnabledForStorefront();
  }
}
