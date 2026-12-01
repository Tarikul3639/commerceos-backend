import { ForbiddenException, Injectable } from '@nestjs/common';
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIToolPermission } from '../../contracts/ai-tool.interface.js';
import { AIAuthorizationService } from '../../security/ai-authorization.service.js';
import { CustomerToolService } from './customer-tool.service.js';

const CUSTOMER_READ_PERMISSION: AIToolPermission = {
  audience: 'customer',
  effect: 'read',
  requiresConfirmation: false,
  storeScoped: false,
  allowedChannels: ['storefront'],
};

@Injectable()
export class CustomerTools {
  constructor(
    private readonly customerToolService: CustomerToolService,
    private readonly authorizationService: AIAuthorizationService,
  ) {}

  getTools(context: AIRequestContext): ToolSet {
    if (context.actor.type !== 'customer') return {};

    return {
      get_my_profile: tool({
        description:
          'Read the authenticated customer’s own basic storefront profile. Does not expose password, tokens, or internal account fields.',
        inputSchema: z.object({}).strict(),
        execute: async () => {
          await this.authorizationService.assertCanExecute(
            CUSTOMER_READ_PERMISSION,
            context,
          );
          if (context.actor.type !== 'customer')
            throw new ForbiddenException(
              'Customer authentication is required.',
            );
          return this.customerToolService.getProfile(context.actor.customerId);
        },
      }),
      get_my_addresses: tool({
        description:
          'List saved delivery addresses belonging only to the authenticated customer.',
        inputSchema: z.object({}).strict(),
        execute: async () => {
          await this.authorizationService.assertCanExecute(
            CUSTOMER_READ_PERMISSION,
            context,
          );
          if (context.actor.type !== 'customer')
            throw new ForbiddenException(
              'Customer authentication is required.',
            );
          return this.customerToolService.getAddresses(
            context.actor.customerId,
          );
        },
      }),
    };
  }
}
