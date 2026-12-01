import { describe, expect, it, vi } from 'vitest';
import type { ToolSet } from 'ai';
import type { AIRequestContext } from '../../context/ai-request-context.interface.js';
import type { AIToolProvider } from './ai-tool.registry.js';
import { AIToolRegistry } from './ai-tool.registry.js';
import { AIToolFactory } from './ai-tool.factory.js';

describe('AIToolFactory', () => {
  const guestContext: AIRequestContext = {
    actor: { type: 'guest', authenticated: false },
    store: null,
    channel: 'storefront',
  };

  const makeToolSet = (toolName: string): ToolSet =>
    ({
      [toolName]: {
        description: `Test tool ${toolName}`,
        inputSchema: {},
        execute: vi.fn(),
      },
    }) as unknown as ToolSet;

  const createFactory = (...providers: AIToolProvider[]) =>
    new AIToolFactory({
      getProviders: () => providers,
    } as unknown as AIToolRegistry);

  it('merges native tool sets from registered domain providers', () => {
    const storeTools = makeToolSet('get_store_information');
    const productTools = makeToolSet('search_products');
    const factory = createFactory(
      { getTools: () => storeTools },
      { getTools: () => productTools },
    );

    const result = factory.createTools(guestContext);

    expect(Object.keys(result)).toEqual([
      'get_store_information',
      'search_products',
    ]);
    expect(result.get_store_information).toBe(storeTools.get_store_information);
    expect(result.search_products).toBe(productTools.search_products);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it('passes the trusted request context to every provider', () => {
    const getTools = vi.fn(() => makeToolSet('get_store_information'));
    const factory = createFactory({ getTools });

    factory.createTools(guestContext);

    expect(getTools).toHaveBeenCalledOnce();
    expect(getTools).toHaveBeenCalledWith(guestContext);
  });

  it('creates a new ToolSet for every request to avoid context leakage', () => {
    const getTools = vi.fn((context: AIRequestContext) =>
      makeToolSet(
        context.actor.type === 'customer' ? 'customer_tool' : 'guest_tool',
      ),
    );
    const factory = createFactory({ getTools });
    const customerContext: AIRequestContext = {
      actor: {
        type: 'customer',
        authenticated: true,
        customerId: 'customer-1',
      },
      store: null,
      channel: 'storefront',
    };

    const guestTools = factory.createTools(guestContext);
    const customerTools = factory.createTools(customerContext);

    expect(guestTools).not.toBe(customerTools);
    expect(Object.keys(guestTools)).toEqual(['guest_tool']);
    expect(Object.keys(customerTools)).toEqual(['customer_tool']);
    expect(getTools).toHaveBeenNthCalledWith(1, guestContext);
    expect(getTools).toHaveBeenNthCalledWith(2, customerContext);
  });

  it('rejects duplicate tool names instead of silently overwriting a provider', () => {
    const factory = createFactory(
      { getTools: () => makeToolSet('shared_tool') },
      { getTools: () => makeToolSet('shared_tool') },
    );

    expect(() => factory.createTools(guestContext)).toThrow(
      'Duplicate AI tool name "shared_tool"',
    );
  });

  it('rejects invalid tool names', () => {
    const factory = createFactory({
      getTools: () => makeToolSet('invalid tool name'),
    });

    expect(() => factory.createTools(guestContext)).toThrow(
      'registered an invalid tool name',
    );
  });
});
