import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../infrastructure/database/generated/prisma/enums.js';
import { CheckoutQueryDto } from '../dto/requests/checkout-query.dto.js';
import { AdminCheckoutService } from '../services/admin-checkout.service.js';

@ApiTags('Admin Checkouts')
@ApiBearerAuth()
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
@Controller('checkouts')
export class AdminCheckoutController {
  constructor(private readonly adminCheckoutService: AdminCheckoutService) {}

  @Get('summary')
  @Permissions(Permission.ORDER_READ)
  @ApiOperation({ summary: 'Get abandoned checkout recovery metrics' })
  getSummary() {
    return this.adminCheckoutService.getSummary();
  }

  @Get()
  @Permissions(Permission.ORDER_READ)
  @ApiOperation({ summary: 'List abandoned checkouts separately from Orders' })
  findAll(@Query() query: CheckoutQueryDto) {
    return this.adminCheckoutService.getAll(query);
  }

  @Post(':id/recovery-email')
  @Permissions(Permission.ORDER_UPDATE)
  @ApiOperation({ summary: 'Send a recovery email for an abandoned checkout' })
  sendRecoveryEmail(@Param('id') id: string) {
    return this.adminCheckoutService.sendRecoveryEmail(id);
  }

  @Get(':id')
  @Permissions(Permission.ORDER_READ)
  @ApiOperation({ summary: 'Get abandoned checkout details' })
  findOne(@Param('id') id: string) {
    return this.adminCheckoutService.getById(id);
  }
}
