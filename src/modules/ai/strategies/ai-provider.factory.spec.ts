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
    const registry = new AIProviderRegistry([openai]);

    expect(registry.get('openai')).toBe(openai);
  });

  it('returns the registered providers', () => {
    const openai = createProvider('openai');
    const google = createProvider('google');
    const registry = new AIProviderRegistry([openai, google]);

    expect(registry.getAll()).toEqual([openai, google]);
  });

  it('rejects a provider that has no registered adapter', () => {
    const registry = new AIProviderRegistry([]);

    expect(() => registry.get('anthropic')).toThrow(BadRequestException);
  });

  it('fails fast when a provider is registered more than once', () => {
    const first = createProvider('openai');
    const second = createProvider('openai');

    expect(() => new AIProviderRegistry([first, second])).toThrow(
      'Multiple AI providers registered for openai.',
    );
  });
});

describe('AIProviderFactory', () => {
  it('resolves the configured provider and creates its configured model', () => {
    const model = { specificationVersion: 'v3' } as LanguageModel;
    const getModel = vi.fn(() => model);
    const openai: AIProvider = {
      id: 'openai',
      name: 'OpenAI',
      getModel,
    };
    const getActiveModelConfiguration = vi.fn(() => ({
      providerId: 'openai' as const,
      modelId: 'gpt-4.1',
    }));
    const configurationService = {
      getActiveModelConfiguration,
    } as unknown as AIConfigurationService;
    const registry = new AIProviderRegistry([openai]);
    const factory = new AIProviderFactory(configurationService, registry);

    expect(factory.resolveActiveModel()).toEqual({
      providerId: 'openai',
      modelId: 'gpt-4.1',
      model,
    });
    expect(getActiveModelConfiguration).toHaveBeenCalledOnce();
    expect(getModel).toHaveBeenCalledWith('gpt-4.1');
  });

  it('does not silently fall back when the configured provider is not registered', () => {
    const configurationService = {
      getActiveModelConfiguration: vi.fn(() => ({
        providerId: 'google' as const,
        modelId: 'gemini-2.5-flash',
      })),
    } as unknown as AIConfigurationService;
    const factory = new AIProviderFactory(
      configurationService,
      new AIProviderRegistry([createProvider('openai')]),
    );

    expect(() => factory.resolveActiveModel()).toThrow(BadRequestException);
  });
});
