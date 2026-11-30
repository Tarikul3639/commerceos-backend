import { BadRequestException } from '@nestjs/common';
import type { LanguageModel } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import type {
  AIProvider,
  AIProviderId,
} from '../contracts/ai-provider.interface.js';
import type { AIConfigurationService } from '../../../infrastructure/ai/configuration/ai-configuration.service.js';
import { AIProviderFactory } from './ai-provider.factory.js';
import { AIProviderRegistry } from './ai-provider.registry.js';

function createProvider(id: AIProviderId): AIProvider {
  return {
    id,
    name: id,
    getModel: vi.fn(() => ({ specificationVersion: 'v3' }) as LanguageModel),
  };
}

describe('AIProviderRegistry', () => {
  it('resolves a registered provider by ID', () => {
    const openai = createProvider('openai');
    expect(new AIProviderRegistry([openai]).get('openai')).toBe(openai);
  });
  it('returns registered providers', () => {
    const openai = createProvider('openai');
    const google = createProvider('google');
    expect(new AIProviderRegistry([openai, google]).getAll()).toEqual([
      openai,
      google,
    ]);
  });
  it('rejects an unregistered adapter', () => {
    expect(() => new AIProviderRegistry([]).get('anthropic')).toThrow(
      BadRequestException,
    );
  });
  it('fails fast on duplicate adapters', () => {
    expect(
      () =>
        new AIProviderRegistry([
          createProvider('openai'),
          createProvider('openai'),
        ]),
    ).toThrow('Multiple AI providers registered for openai.');
  });
});

describe('AIProviderFactory', () => {
  it('resolves a registered Meta adapter', async () => {
    const model = { specificationVersion: 'v3' } as LanguageModel;
    const getModel = vi.fn(() => model);
    const meta: AIProvider = { id: 'meta', name: 'Meta (Muse)', getModel };
    const factory = new AIProviderFactory(
      {
        getActiveModelConfiguration: vi.fn().mockResolvedValue({
          providerId: 'meta',
          modelId: 'muse-spark-1.3',
        }),
      } as unknown as AIConfigurationService,
      new AIProviderRegistry([meta]),
    );

    await expect(factory.resolveActiveModel()).resolves.toEqual({
      providerId: 'meta',
      modelId: 'muse-spark-1.3',
      model,
    });
    expect(getModel).toHaveBeenCalledWith('muse-spark-1.3');
  });

  it('resolves the persisted provider/model and constructs its model', async () => {
    const model = { specificationVersion: 'v3' } as LanguageModel;
    const getModel = vi.fn(() => model);
    const openai: AIProvider = { id: 'openai', name: 'OpenAI', getModel };
    const getActiveModelConfiguration = vi
      .fn()
      .mockResolvedValue({ providerId: 'openai', modelId: 'gpt-4.1' });
    const factory = new AIProviderFactory(
      { getActiveModelConfiguration } as unknown as AIConfigurationService,
      new AIProviderRegistry([openai]),
    );
    await expect(factory.resolveActiveModel()).resolves.toEqual({
      providerId: 'openai',
      modelId: 'gpt-4.1',
      model,
    });
    expect(getActiveModelConfiguration).toHaveBeenCalledOnce();
    expect(getModel).toHaveBeenCalledWith('gpt-4.1');
  });

  it('does not silently fall back when the selected provider has no adapter', async () => {
    const factory = new AIProviderFactory(
      {
        getActiveModelConfiguration: vi.fn().mockResolvedValue({
          providerId: 'google',
          modelId: 'gemini-2.5-flash',
        }),
      } as unknown as AIConfigurationService,
      new AIProviderRegistry([createProvider('openai')]),
    );
    await expect(factory.resolveActiveModel()).rejects.toThrow(
      BadRequestException,
    );
  });
});
