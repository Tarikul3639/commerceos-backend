import { describe, expect, it, vi } from 'vitest';
import { AIToolRegistry } from './ai-tool.registry.js';

describe('AIToolRegistry', () => {
  it('registers the implemented domain tool provider', () => {
    const storeTools = { getTools: vi.fn() };

    const registry = new AIToolRegistry(storeTools as never);

    expect(registry.getProviders()).toEqual([storeTools]);
    expect(registry.getProviders()).toHaveLength(1);
  });

  it('returns a read-only provider collection', () => {
    const registry = new AIToolRegistry({ getTools: vi.fn() } as never);
    const providers = registry.getProviders();

    expect(Object.isFrozen(providers)).toBe(true);
  });
});
