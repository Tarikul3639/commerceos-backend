import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../../../common/decorators/current-user.decorator.js';
import { Permissions } from '../../../common/decorators/permissions.decorator.js';
import { PermissionsGuard } from '../../../common/guards/permissions.guard.js';
import { UserJwtAuthGuard } from '../../../common/guards/user-jwt-auth.guard.js';
import { Permission } from '../../../infrastructure/database/generated/prisma/enums.js';
import { PaymentQueryDto } from '../dto/requests/payment-query.dto.js';
import { UpdatePaymentStatusDto } from '../dto/requests/update-payment-status.dto.js';
import { PaymentResponseDto } from '../dto/responses/payment-response.dto.js';
import { GetPaymentService } from '../services/get-payment.service.js';
import { GetPaymentsService } from '../services/get-payments.service.js';
import { UpdatePaymentStatusService } from '../services/update-payment-status.service.js';
import { GetPaymentsSummaryService } from '../services/get-payments-summary.service.js';

@ApiTags('Payments')
@Controller('payments')
export class PaymentController {
  constructor(
    private readonly getPaymentService: GetPaymentService,
    private readonly getPaymentsService: GetPaymentsService,
    private readonly updatePaymentStatusService: UpdatePaymentStatusService,
    private readonly getPaymentsSummaryService: GetPaymentsSummaryService,
  ) {}

  @Get()
  @UseGuards(UserJwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.ORDER_READ)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get payments',
    description: 'Returns a filtered, paginated list of payment transactions.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payments retrieved successfully.',
    type: PaymentResponseDto,
    isArray: true,
  })
  @ApiResponse({ status: 401, description: 'Authentication required.' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions.' })
  findAll(@Query() query: PaymentQueryDto) {
    return this.getPaymentsService.execute(query);
  }

  @Get('summary')
  @UseGuards(UserJwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.ORDER_READ)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get full payment summary' })
  getSummary() {
    return this.getPaymentsSummaryService.getPayments();
  }

  @Get(':id')
  @UseGuards(UserJwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.ORDER_READ)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get payment by ID',
    description: 'Returns the details of a specific payment transaction.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    description: 'Payment ID.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment retrieved successfully.',
    type: PaymentResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Authentication required.' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions.' })
  @ApiResponse({ status: 404, description: 'Payment not found.' })
  findOne(@Param('id') id: string) {
    return this.getPaymentService.execute(id);
  }

  @Patch(':id/status')
  @UseGuards(UserJwtAuthGuard, PermissionsGuard)
  @Permissions(Permission.ORDER_UPDATE)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Update payment status',
    description:
      'Allows manual cash settlement or marking a pending payment failed/cancelled. Gateway settlement and refund completion require verified provider workflows and are not available here.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    description: 'Payment ID.',
  })
  @ApiResponse({
    status: 200,
    description: 'Payment status updated successfully.',
    type: PaymentResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid status transition or request.',
  })
  @ApiResponse({ status: 401, description: 'Authentication required.' })
  @ApiResponse({ status: 403, description: 'Insufficient permissions.' })
  @ApiResponse({ status: 404, description: 'Payment not found.' })
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdatePaymentStatusDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.updatePaymentStatusService.execute(id, dto, userId);
  }
}
