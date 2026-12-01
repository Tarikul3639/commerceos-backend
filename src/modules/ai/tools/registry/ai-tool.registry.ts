import { Injectable } from '@nestjs/common';
import type { ToolSet } from 'ai';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';

import { CartTools } from '../cart/cart.tools.js';
import { CustomerTools } from '../customer/customer.tools.js';
import { OrderTools } from '../order/order.tools.js';
import { ProductTools } from '../product/product.tools.js';
import { StoreTools } from '../store/store.tools.js';
import { DashboardTools } from '../dashboard/dashboard.tools.js';
import { SearchTools } from '../search/search.tools.js';

/** A domain module that creates native SDK tools for one trusted AI request. */
export interface AIToolProvider {
  getTools(context: AIRequestContext): ToolSet;
}

/**
 * Central catalog of domain tool providers.
 *
 * Keep this class as composition only: domain services own tool definitions,
 * schemas, and execute-time authorization.
 */
@Injectable()
export class AIToolRegistry {
  private readonly providers: readonly AIToolProvider[];

  constructor(
    storeTools: StoreTools,
    productTools: ProductTools,
    orderTools: OrderTools,
    customerTools: CustomerTools,
    cartTools: CartTools,
    dashboardTools: DashboardTools,
    searchTools: SearchTools,
  ) {
    this.providers = Object.freeze([
      storeTools,
      productTools,
      orderTools,
      customerTools,
      cartTools,
      dashboardTools,
      searchTools,
    ]);
  }

  getProviders(): readonly AIToolProvider[] {
    return this.providers;
  }
}
