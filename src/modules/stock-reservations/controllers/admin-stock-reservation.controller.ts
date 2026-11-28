import {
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
import { Permissions } from '../../../common/decorators/permissions.decorator.js';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { PermissionsGuard } from '../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../infrastructure/database/generated/prisma/enums.js';
import { StockReservationQueryDto } from '../dto/requests/stock-reservation-query.dto.js';
import { AdminStockReservationService } from '../services/admin-stock-reservation.service.js';
import { GetStockReservationsSummaryService } from '../services/get-stock-reservations-summary.service.js';

@ApiTags('Admin Stock Reservations')
@ApiBearerAuth()
@Controller('stock-reservations')
@UseGuards(UserJwtAuthGuard, PermissionsGuard)
export class AdminStockReservationController {
  constructor(
    private readonly adminStockReservationService: AdminStockReservationService,
    private readonly getStockReservationsSummaryService: GetStockReservationsSummaryService,
  ) {}

  @Get('summary')
  @Permissions(Permission.STOCK_READ)
  @ApiOperation({ summary: 'Get full stock reservation summary' })
  getSummary() {
    return this.getStockReservationsSummaryService.getStockReservations();
  }

  @Get()
  @Permissions(Permission.STOCK_READ)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get stock reservations' })
  findAll(@Query() query: StockReservationQueryDto) {
    return this.adminStockReservationService.getAll(query);
  }

  @Post(':id/release')
  @Permissions(Permission.STOCK_UPDATE)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Release an active stock reservation' })
  release(@Param('id') id: string, @CurrentUser('id') userId: string) {
    return this.adminStockReservationService.release(id, userId);
  }
}
