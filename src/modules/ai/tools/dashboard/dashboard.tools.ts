import { Injectable } from '@nestjs/common';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';

import { Permission } from '../../../../infrastructure/database/generated/prisma/enums.js';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIToolPermission } from '../../contracts/ai-tool.interface.js';
import { AIAuthorizationService } from '../../security/ai-authorization.service.js';
import { DashboardPeriod } from '../../../dashboard/dto/requests/dashboard-query.dto.js';
import { GetDashboardOverviewService } from '../../../dashboard/services/get-dashboard-overview.service.js';
import { GetSidebarSummaryService } from '../../../dashboard/services/get-sidebar-summary.service.js';

const DASHBOARD_READ_PERMISSION: AIToolPermission = {
  audience: 'staff',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  requiredPermissions: [Permission.DASHBOARD_READ],
  allowedChannels: ['admin'],
};

@Injectable()
export class DashboardTools {
  constructor(
    private readonly dashboardOverviewService: GetDashboardOverviewService,
    private readonly sidebarSummaryService: GetSidebarSummaryService,
    private readonly authorizationService: AIAuthorizationService,
  ) {}

  getTools(context: AIRequestContext): ToolSet {
    if (context.actor.type !== 'staff' || context.channel !== 'admin') {
      return {};
    }
    const staffUserId = context.actor.userId;

    return {
      get_dashboard_overview: tool({
        description:
          'Get a live CommerceOS dashboard overview: sales, revenue, order counts by status, customer growth, inventory value and quantity, low-stock products, recent orders, and recent activity. Use this when authorized staff asks how the business/store is performing or asks for a general overview. Do not guess metrics.',
        inputSchema: z
          .object({
            period: z
              .enum(['7d', '30d', '3m', '6m', '1y'])
              .default(DashboardPeriod.THIRTY_DAYS),
          })
          .strict(),
        execute: async ({ period }) => {
          await this.authorizationService.assertCanExecute(
            DASHBOARD_READ_PERMISSION,
            context,
          );
          return this.dashboardOverviewService.execute({
            period: period as DashboardPeriod,
          });
        },
      }),
      get_pending_work: tool({
        description:
          'Get the current operations queue and actionable business counters, including pending orders, returns, payments, purchases, purchase returns, out-of-stock products, active stock reservations, failed messages, and unread notifications for the current staff user. Use when authorized staff asks what needs attention, what is pending, or whether operations have issues. These counters do not represent infrastructure health.',
        inputSchema: z.object({}).strict(),
        execute: async () => {
          await this.authorizationService.assertCanExecute(
            DASHBOARD_READ_PERMISSION,
            context,
          );
          return this.sidebarSummaryService.execute(staffUserId);
        },
      }),
    };
  }
}
