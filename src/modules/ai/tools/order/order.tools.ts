import { ForbiddenException, Injectable } from '@nestjs/common';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIToolPermission } from '../../contracts/ai-tool.interface.js';
import { AIAuthorizationService } from '../../security/ai-authorization.service.js';
import { OrderToolService } from './order-tool.service.js';
import { GetPublicOrderTrackingService } from '../../../orders/services/get-public-order-tracking.service.js';

const PUBLIC_ORDER_TRACKING_PERMISSION: AIToolPermission = {
  audience: 'public',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['storefront'],
};

const ORDER_READ_PERMISSION: AIToolPermission = {
  audience: 'customer',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['storefront'],
};

@Injectable()
export class OrderTools {
  constructor(
    private readonly orderToolService: OrderToolService,
    private readonly publicOrderTrackingService: GetPublicOrderTrackingService,
    private readonly authorizationService: AIAuthorizationService,
  ) {}

  getTools(context: AIRequestContext): ToolSet {
    const tools: ToolSet = {
      track_order: tool({
        description:
          'Track a storefront order using the human-readable order number shown after checkout (for example, ORD-2026-0001). Use this whenever a visitor or customer provides an order number or asks where an order is. This is public tracking information; do not ask for an internal database UUID.',
        inputSchema: z
          .object({ orderNumber: z.string().trim().min(1).max(80) })
          .strict(),
        execute: async ({ orderNumber }) => {
          await this.authorizationService.assertCanExecute(
            PUBLIC_ORDER_TRACKING_PERMISSION,
            context,
          );
          return this.publicOrderTrackingService.execute(orderNumber);
        },
      }),
    };

    if (context.actor.type !== 'customer') return tools;

    return {
      ...tools,
      get_my_orders: tool({
        description:
          'List the authenticated customer’s own orders and their current order/payment statuses. Never use this for another person’s orders.',
        inputSchema: z
          .object({
            page: z.number().int().min(1).max(1000).default(1),
            limit: z.number().int().min(1).max(30).default(10),
            search: z.string().trim().max(80).optional(),
          })
          .strict(),
        execute: async ({ page, limit, search }) => {
          await this.authorizationService.assertCanExecute(
            ORDER_READ_PERMISSION,
            context,
          );
          if (context.actor.type !== 'customer')
            throw new ForbiddenException(
              'Customer authentication is required.',
            );
          return this.orderToolService.list(context.actor.customerId, {
            page: String(page),
            limit: String(limit),
            search,
          });
        },
      }),
      get_my_order_details: tool({
        description:
          'Get details of one order belonging to the authenticated customer. The server scopes the lookup to the verified customer identity.',
        inputSchema: z.object({ orderId: z.string().trim().min(1) }).strict(),
        execute: async ({ orderId }) => {
          await this.authorizationService.assertCanExecute(
            ORDER_READ_PERMISSION,
            context,
          );
          if (context.actor.type !== 'customer')
            throw new ForbiddenException(
              'Customer authentication is required.',
            );
          return this.orderToolService.getDetails(
            context.actor.customerId,
            orderId,
          );
        },
      }),
    };
  }
}
