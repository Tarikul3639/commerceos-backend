import { describe, expect, it, vi } from 'vitest';
import { AIToolRegistry } from './ai-tool.registry.js';

describe('AIToolRegistry', () => {
  const createRegistry = () => {
    const providers = Array.from({ length: 7 }, () => ({
      getTools: vi.fn(),
    }));
    return {
      providers,
      registry: new AIToolRegistry(
        providers[0] as never,
        providers[1] as never,
        providers[2] as never,
        providers[3] as never,
        providers[4] as never,
        providers[5] as never,
        providers[6] as never,
      ),
    };
  };

  it('registers all implemented domain tool providers in a stable order', () => {
    const { providers, registry } = createRegistry();

    expect(registry.getProviders()).toEqual(providers);
    expect(registry.getProviders()).toHaveLength(7);
  });

  it('returns a read-only provider collection', () => {
    const { registry } = createRegistry();

    expect(Object.isFrozen(registry.getProviders())).toBe(true);
  });
});
