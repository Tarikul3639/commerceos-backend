import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import { StoreTools } from './store.tools.js';

describe('StoreTools', () => {
  const guestContext: AIRequestContext = {
    actor: { type: 'guest', authenticated: false },
    store: null,
    channel: 'storefront',
  };

  it('exposes a native AI SDK tool and authorizes before reading store information', async () => {
    const storeInformation = { companyName: 'Commerce Store' };
    const storeToolService = {
      getPublicStoreInformation: vi.fn().mockResolvedValue(storeInformation),
    };
    const authorizationService = {
      assertCanExecute: vi.fn().mockResolvedValue(undefined),
    };
    const [toolName, storeTool] = Object.entries(
      new StoreTools(
        storeToolService as never,
        authorizationService as never,
      ).getTools(guestContext),
    )[0];

    expect(toolName).toBe('get_store_information');
    expect(storeTool).toHaveProperty('inputSchema');
    expect(storeTool).toHaveProperty('execute');
    await expect(storeTool.execute?.({}, {} as never)).resolves.toEqual(
      storeInformation,
    );
    expect(authorizationService.assertCanExecute).toHaveBeenCalledWith(
      {
        audience: 'public',
        effect: 'read',
        requiresConfirmation: false,
        storeScoped: false,
        allowedChannels: ['storefront', 'admin', 'api'],
      },
      guestContext,
    );
    expect(storeToolService.getPublicStoreInformation).toHaveBeenCalledOnce();
  });

  it('does not call the business service when authorization fails', async () => {
    const storeToolService = {
      getPublicStoreInformation: vi.fn(),
    };
    const authorizationService = {
      assertCanExecute: vi
        .fn()
        .mockRejectedValue(new ForbiddenException('Denied')),
    };
    const storeTool = new StoreTools(
      storeToolService as never,
      authorizationService as never,
    ).getTools(guestContext).get_store_information;

    await expect(storeTool.execute?.({}, {} as never)).rejects.toThrow(
      'Denied',
    );
    expect(storeToolService.getPublicStoreInformation).not.toHaveBeenCalled();
  });

  it('captures trusted context rather than accepting identity in tool arguments', async () => {
    const storeToolService = {
      getPublicStoreInformation: vi.fn().mockResolvedValue(null),
    };
    const authorizationService = {
      assertCanExecute: vi.fn().mockResolvedValue(undefined),
    };
    const customerContext: AIRequestContext = {
      actor: {
        type: 'customer',
        authenticated: true,
        customerId: 'verified-customer-id',
      },
      store: { id: 'trusted-store-id' },
      channel: 'storefront',
    };
    const storeTool = new StoreTools(
      storeToolService as never,
      authorizationService as never,
    ).getTools(customerContext).get_store_information;

    await storeTool.execute?.({}, {} as never);

    expect(authorizationService.assertCanExecute).toHaveBeenCalledWith(
      expect.any(Object),
      customerContext,
    );
  });
});
