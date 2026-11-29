import {
  Controller,
  Get,
  Post,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Permissions } from '../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../infrastructure/database/generated/prisma/enums.js';
import {
  GatewayBalanceDetailsResponseDto,
  GatewayBalanceResponseDto,
} from '../dto/responses/gateway-balance-response.dto.js';
import { GetGatewayBalanceDetailsService } from '../services/get-gateway-balance-details.service.js';
import { GetGatewayBalancesService } from '../services/get-gateway-balances.service.js';

@ApiTags('Payment Gateway Balances')
@ApiBearerAuth()
@Controller('payments/gateways')
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
@Permissions(Permission.SETTING_READ)
export class GatewayBalanceController {
  constructor(
    private readonly getGatewayBalances: GetGatewayBalancesService,
    private readonly getGatewayBalanceDetails: GetGatewayBalanceDetailsService,
  ) {}

  @Get('balances')
  @ApiOperation({
    summary: 'Get live balances for configured payment gateways',
  })
  @ApiOkResponse({ type: GatewayBalanceResponseDto, isArray: true })
  getAll() {
    return this.getGatewayBalances.execute();
  }

  @Get(':gatewayId/balance')
  @ApiOperation({ summary: 'Get a gateway balance and its recent snapshots' })
  @ApiOkResponse({ type: GatewayBalanceDetailsResponseDto })
  getOne(@Param('gatewayId', ParseUUIDPipe) gatewayId: string) {
    return this.getGatewayBalanceDetails.execute(gatewayId);
  }

  @Post(':gatewayId/balance/refresh')
  @ApiOperation({ summary: 'Refresh a gateway balance and record a snapshot' })
  @ApiOkResponse({ type: GatewayBalanceDetailsResponseDto })
  refresh(@Param('gatewayId', ParseUUIDPipe) gatewayId: string) {
    return this.getGatewayBalanceDetails.refresh(gatewayId);
  }
}
