import { ForbiddenException, Injectable } from '@nestjs/common';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIToolPermission } from '../../contracts/ai-tool.interface.js';
import { AIAuthorizationService } from '../../security/ai-authorization.service.js';
import { GlobalSearchService } from '../../../search/services/global-search.service.js';
import { StoreProductSearchService } from '../../../search/services/store-product-search.service.js';

const STOREFRONT_SEARCH_PERMISSION: AIToolPermission = {
  audience: 'public',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['storefront'],
};

const ADMIN_SEARCH_PERMISSION: AIToolPermission = {
  audience: 'staff',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['admin'],
};

@Injectable()
export class SearchTools {
  constructor(
    private readonly globalSearchService: GlobalSearchService,
    private readonly storeProductSearchService: StoreProductSearchService,
    private readonly authorizationService: AIAuthorizationService,
  ) {}

  getTools(context: AIRequestContext): ToolSet {
    if (context.channel === 'storefront') {
      return {
        search_store_products: tool({
          description:
            'Search the live storefront catalog for published products by product name, description, category, brand, or SKU. Use when a visitor asks to find or compare products. Only published products are returned.',
          inputSchema: z
            .object({ query: z.string().trim().min(2).max(100) })
            .strict(),
          execute: async ({ query }) => {
            await this.authorizationService.assertCanExecute(
              STOREFRONT_SEARCH_PERMISSION,
              context,
            );
            const result = await this.storeProductSearchService.execute({
              q: query,
            });
            return {
              total: result.total,
              products: result.data.map((product) => ({
                id: product.id,
                name: product.name,
                description: product.subDescription,
                price: product.sellingPrice,
                originalPrice: product.originalPrice,
                discountPercentage: product.discountPercentage,
                stock: product.stock,
                hasVariants: product.hasVariants,
                isAvailable: product.isAvailable,
                category: product.categoryName,
                brand: product.brandName,
                images: product.images,
              })),
            };
          },
        }),
      };
    }

    if (context.channel === 'admin' && context.actor.type === 'staff') {
      return {
        search_admin_records: tool({
          description:
            'Search CommerceOS admin records that the signed-in staff role is allowed to access, including products, orders, customers, users, suppliers, brands, and categories. Use when staff asks to find a record or locate a specific item. Results are permission-filtered by the backend.',
          inputSchema: z
            .object({ query: z.string().trim().min(2).max(100) })
            .strict(),
          execute: async ({ query }) => {
            await this.authorizationService.assertCanExecute(
              ADMIN_SEARCH_PERMISSION,
              context,
            );
            if (context.actor.type !== 'staff') {
              throw new ForbiddenException(
                'Authenticated staff access is required.',
              );
            }
            return this.globalSearchService.execute(query, context.actor.role);
          },
        }),
      };
    }

    return {};
  }
}
