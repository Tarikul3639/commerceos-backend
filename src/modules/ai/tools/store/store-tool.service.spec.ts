import { describe, expect, it, vi } from 'vitest';
import { StoreToolService } from './store-tool.service.js';

describe('StoreToolService', () => {
  const settingsService = {
    execute: vi.fn(),
  };
  const shippingSettingsService = {
    getSettings: vi.fn(),
  };

  const createService = () =>
    new StoreToolService(
      settingsService as never,
      shippingSettingsService as never,
    );

  it('returns only curated public store and active shipping information', async () => {
    settingsService.execute.mockResolvedValue({
      id: 'internal-id',
      companyName: 'Commerce Store',
      companyEmail: 'hello@example.com',
      companyPhone: '+8801000000000',
      companyAddress: 'Dhaka',
      logo: 'https://cdn.example.com/logo.png',
      favicon: 'https://cdn.example.com/favicon.ico',
      currency: 'BDT',
      timezone: 'Asia/Dhaka',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    shippingSettingsService.getSettings.mockResolvedValue({
      freeShippingThreshold: '2000',
      zones: [
        { districtCity: 'Dhaka', rate: '60', isActive: true },
        { districtCity: 'Sylhet', rate: '100', isActive: false },
      ],
    });

    await expect(createService().getPublicStoreInformation()).resolves.toEqual({
      companyName: 'Commerce Store',
      companyEmail: 'hello@example.com',
      companyPhone: '+8801000000000',
      companyAddress: 'Dhaka',
      logo: 'https://cdn.example.com/logo.png',
      currency: 'BDT',
      timezone: 'Asia/Dhaka',
      shipping: {
        freeShippingThreshold: '2000',
        zones: [{ districtCity: 'Dhaka', rate: '60' }],
      },
    });
  });

  it('returns null when store settings have not been configured', async () => {
    settingsService.execute.mockResolvedValue(null);
    shippingSettingsService.getSettings.mockResolvedValue({
      freeShippingThreshold: null,
      zones: [],
    });

    await expect(
      createService().getPublicStoreInformation(),
    ).resolves.toBeNull();
  });
});
