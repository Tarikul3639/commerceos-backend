import { Injectable } from '@nestjs/common';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIToolPermission } from '../../contracts/ai-tool.interface.js';
import { AIAuthorizationService } from '../../security/ai-authorization.service.js';
import { ProductToolService } from './product-tool.service.js';

const PRODUCT_READ_PERMISSION: AIToolPermission = {
  audience: 'public',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['storefront', 'admin', 'api'],
};

const searchSchema = z.object({
  search: z.string().trim().min(1).max(120).optional(),
  categoryId: z.string().trim().min(1).optional(),
  brandId: z.string().trim().min(1).optional(),
  minPrice: z.number().nonnegative().optional(),
  maxPrice: z.number().nonnegative().optional(),
  inStock: z.boolean().optional(),
  page: z.number().int().min(1).max(1000).default(1),
  limit: z.number().int().min(1).max(30).default(10),
  sortBy: z.enum(['createdAt', 'name', 'sellingPrice']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

@Injectable()
export class ProductTools {
  constructor(
    private readonly productToolService: ProductToolService,
    private readonly authorizationService: AIAuthorizationService,
  ) {}

  getTools(context: AIRequestContext): ToolSet {
    return {
      search_products: tool({
        description:
          'Search published storefront products by name, category, brand, price range, and stock. Use this to recommend available products. Returns paginated product results.',
        inputSchema: searchSchema,
        execute: async (input) => {
          await this.authorizationService.assertCanExecute(
            PRODUCT_READ_PERMISSION,
            context,
          );
          return this.productToolService.search(input);
        },
      }),
      get_product_details: tool({
        description:
          'Get full public details for one published product, including description, current price, images, options, variants, and stock.',
        inputSchema: z.object({ productId: z.string().trim().min(1) }).strict(),
        execute: async ({ productId }) => {
          await this.authorizationService.assertCanExecute(
            PRODUCT_READ_PERMISSION,
            context,
          );
          return this.productToolService.getDetails(productId);
        },
      }),
    };
  }
}
