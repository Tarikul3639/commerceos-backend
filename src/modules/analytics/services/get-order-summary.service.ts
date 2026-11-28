import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import { AnalyticsQueryDto } from '../dto/requests/analytics-query.dto.js';
import { OrderSummaryResponseDto } from '../dto/responses/order-summary-response.dto.js';
import { getAnalyticsDateRange } from '../utils/analytics-date-range.util.js';
import { getCreatedAtFilter } from '../utils/analytics-where.util.js';

@Injectable()
export class GetOrderSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async execute(query: AnalyticsQueryDto): Promise<OrderSummaryResponseDto> {
    const { startDate, endDate } = getAnalyticsDateRange(query);
    const where = { createdAt: getCreatedAtFilter(startDate, endDate) };

    const periodLength = endDate.getTime() - startDate.getTime();
    const previousStartDate = new Date(startDate.getTime() - periodLength);
    const previousEndDate = new Date(startDate);
    const previousWhere = {
      createdAt: getCreatedAtFilter(previousStartDate, previousEndDate),
    };

    const [
      totalOrders,
      totalValue,
      deliveredOrders,
      cancelledOrders,
      previousOrders,
    ] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.aggregate({ where, _sum: { total: true } }),
      this.prisma.order.count({ where: { ...where, status: 'DELIVERED' } }),
      this.prisma.order.count({ where: { ...where, status: 'CANCELLED' } }),
      this.prisma.order.count({ where: previousWhere }),
    ]);

    const totalOrderValue = Number(totalValue._sum.total ?? 0);
    const orderGrowth =
      previousOrders > 0
        ? Number(
            (((totalOrders - previousOrders) / previousOrders) * 100).toFixed(
              2,
            ),
          )
        : 0;

    return {
      totalOrders,
      totalOrderValue: totalOrderValue.toString(),
      averageOrderValue: (totalOrders > 0
        ? totalOrderValue / totalOrders
        : 0
      ).toString(),
      deliveredOrders,
      cancelledOrders,
      orderGrowth,
    };
  }
}
