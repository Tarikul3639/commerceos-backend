import { Injectable } from '@nestjs/common';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIToolPermission } from '../../contracts/ai-tool.interface.js';
import { AIAuthorizationService } from '../../security/ai-authorization.service.js';
import { CartToolService } from './cart-tool.service.js';

const CART_READ_PERMISSION: AIToolPermission = {
  audience: 'customer',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['storefront'],
};

const CART_WRITE_PERMISSION: AIToolPermission = {
  audience: 'customer',
  effect: 'write',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['storefront'],
};

@Injectable()
export class CartTools {
  constructor(
    private readonly cartToolService: CartToolService,
    private readonly authorizationService: AIAuthorizationService,
  ) {}

  getTools(context: AIRequestContext): ToolSet {
    if (context.actor.type !== 'customer') return {};
    const customerId = context.actor.customerId;

    return {
      get_my_cart: tool({
        description:
          'Read the authenticated customer’s current cart, including item quantities, current product prices, selected variants, and stock. The cart is always resolved from the verified customer identity.',
        inputSchema: z.object({}).strict(),
        execute: async () => {
          await this.authorizationService.assertCanExecute(
            CART_READ_PERMISSION,
            context,
          );
          return this.cartToolService.get(customerId);
        },
      }),
      add_item_to_cart: tool({
        description:
          'Add a published product and optional variant to the authenticated customer’s cart when the customer explicitly asks to add it. Always use the returned cart to confirm the resulting quantity and availability.',
        inputSchema: z
          .object({
            productId: z.string().trim().min(1),
            variantId: z.string().trim().min(1).optional(),
            quantity: z.number().int().min(1).max(20).default(1),
          })
          .strict(),
        execute: async ({ productId, variantId, quantity }) => {
          await this.authorizationService.assertCanExecute(
            CART_WRITE_PERMISSION,
            context,
          );
          return this.cartToolService.add(customerId, {
            productId,
            variantId,
            quantity,
          });
        },
      }),
      update_cart_item_quantity: tool({
        description:
          'Change the quantity of an item in the authenticated customer’s cart when explicitly requested. The cart item must belong to that customer.',
        inputSchema: z
          .object({
            cartItemId: z.string().trim().min(1),
            quantity: z.number().int().min(1).max(20),
          })
          .strict(),
        execute: async ({ cartItemId, quantity }) => {
          await this.authorizationService.assertCanExecute(
            CART_WRITE_PERMISSION,
            context,
          );
          return this.cartToolService.update(customerId, cartItemId, {
            quantity,
          });
        },
      }),
      remove_cart_item: tool({
        description:
          'Remove one item from the authenticated customer’s cart when explicitly requested. The cart item must belong to that customer.',
        inputSchema: z
          .object({ cartItemId: z.string().trim().min(1) })
          .strict(),
        execute: async ({ cartItemId }) => {
          await this.authorizationService.assertCanExecute(
            CART_WRITE_PERMISSION,
            context,
          );
          return this.cartToolService.remove(customerId, cartItemId);
        },
      }),
      clear_my_cart: tool({
        description:
          'Remove all items from the authenticated customer’s cart only when the customer explicitly asks to empty or clear the cart.',
        inputSchema: z.object({}).strict(),
        execute: async () => {
          await this.authorizationService.assertCanExecute(
            CART_WRITE_PERMISSION,
            context,
          );
          return this.cartToolService.clear(customerId);
        },
      }),
    };
  }
}
