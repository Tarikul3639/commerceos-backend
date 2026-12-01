import { Injectable } from '@nestjs/common';
import { GetSettingsService } from '../../../settings/services/get-settings.service.js';
import { ShippingSettingsService } from '../../../settings/services/shipping-settings.service.js';

export interface PublicStoreInformation {
  readonly companyName: string;
  readonly companyEmail: string;
  readonly companyPhone: string;
  readonly companyAddress: string;
  readonly logo: string | null;
  readonly currency: string;
  readonly timezone: string;
  readonly shipping: {
    readonly freeShippingThreshold: string | null;
    readonly zones: readonly {
      readonly districtCity: string;
      readonly rate: string;
    }[];
  };
}

/** Reads only information intended to be shared with storefront visitors. */
@Injectable()
export class StoreToolService {
  constructor(
    private readonly getSettingsService: GetSettingsService,
    private readonly shippingSettingsService: ShippingSettingsService,
  ) {}

  async getPublicStoreInformation(): Promise<PublicStoreInformation | null> {
    const [settings, shipping] = await Promise.all([
      this.getSettingsService.execute(),
      this.shippingSettingsService.getSettings(),
    ]);

    if (!settings) {
      return null;
    }

    return {
      companyName: settings.companyName,
      companyEmail: settings.companyEmail,
      companyPhone: settings.companyPhone,
      companyAddress: settings.companyAddress,
      logo: settings.logo,
      currency: settings.currency,
      timezone: settings.timezone,
      shipping: {
        freeShippingThreshold: shipping.freeShippingThreshold,
        zones: shipping.zones
          .filter((zone) => zone.isActive)
          .map((zone) => ({
            districtCity: zone.districtCity,
            rate: zone.rate,
          })),
      },
    };
  }
}
