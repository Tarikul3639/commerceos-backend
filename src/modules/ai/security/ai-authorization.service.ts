import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AIToolPermission } from '../contracts/ai-tool.interface.js';
import type { AIRequestContext } from '../context/ai-request-context.interface.js';
import { AIToolPermissionService } from './ai-tool-permission.service.js';

export interface AIToolAuthorizationOptions {
  /**
   * Must come from a trusted confirmation flow outside model-controlled tool
   * arguments. Never derive this value from the AI request payload.
   */
  readonly confirmed?: boolean;
}

/** Enforces actor, channel, store-scope, confirmation, and staff permission policy. */
@Injectable()
export class AIAuthorizationService {
  constructor(
    private readonly toolPermissionService: AIToolPermissionService,
  ) {}

  async assertCanExecute(
    permission: AIToolPermission,
    context: AIRequestContext,
    options: AIToolAuthorizationOptions = {},
  ): Promise<void> {
    this.assertValidPolicy(permission);

    if (!this.isAudienceAllowed(permission.audience, context)) {
      throw new ForbiddenException(
        'This AI tool is not available to the current actor.',
      );
    }

    if (
      permission.allowedChannels?.length &&
      !permission.allowedChannels.includes(context.channel)
    ) {
      throw new ForbiddenException(
        'This AI tool is not available in the current channel.',
      );
    }

    if (permission.storeScoped && !context.store) {
      throw new ForbiddenException(
        'A trusted store context is required to use this AI tool.',
      );
    }

    if (
      permission.effect === 'write' &&
      permission.requiresConfirmation &&
      options.confirmed !== true
    ) {
      throw new ForbiddenException(
        'Explicit confirmation is required before this AI action can run.',
      );
    }

    if (permission.audience === 'staff') {
      if (context.actor.type !== 'staff') {
        throw new ForbiddenException(
          'An authenticated staff actor is required for this AI tool.',
        );
      }

      if (permission.requiredPermissions?.length) {
        await this.toolPermissionService.assertStaffPermissions(
          context.actor,
          permission.requiredPermissions,
        );
      }
    }
  }

  /**
   * Use this as a final ownership assertion after loading a resource through
   * a customer-scoped query. Prefer querying with customerId in the WHERE
   * clause so foreign resources are never fetched in the first place.
   */
  assertCustomerOwnsResource(
    context: AIRequestContext,
    resourceCustomerId: string,
  ): void {
    if (
      context.actor.type !== 'customer' ||
      !resourceCustomerId ||
      context.actor.customerId !== resourceCustomerId
    ) {
      throw new ForbiddenException(
        'You are not allowed to access this customer resource.',
      );
    }
  }

  private isAudienceAllowed(
    audience: AIToolPermission['audience'],
    context: AIRequestContext,
  ): boolean {
    switch (context.actor.type) {
      case 'guest':
        return audience === 'public';
      case 'customer':
        return audience === 'public' || audience === 'customer';
      case 'staff':
        return audience === 'public' || audience === 'staff';
    }
  }

  private assertValidPolicy(permission: AIToolPermission): void {
    if (
      !permission ||
      !['public', 'customer', 'staff'].includes(permission.audience) ||
      !['read', 'write'].includes(permission.effect) ||
      typeof permission.requiresConfirmation !== 'boolean'
    ) {
      throw new ForbiddenException(
        'The AI tool has an invalid permission policy.',
      );
    }

    if (permission.audience === 'public' && permission.effect === 'write') {
      throw new ForbiddenException(
        'Public AI tools cannot perform write operations.',
      );
    }
  }
}
