import { Injectable } from '@nestjs/common';
import { GetStorefrontCustomerService } from '../../../customers/services/get-storefront-customer.service.js';
import { CustomerAddressesService } from '../../../customers/services/customer-addresses.service.js';

@Injectable()
export class CustomerToolService {
  constructor(
    private readonly getCustomer: GetStorefrontCustomerService,
    private readonly customerAddresses: CustomerAddressesService,
  ) {}

  getProfile(customerId: string) {
    return this.getCustomer.execute(customerId);
  }

  getAddresses(customerId: string) {
    return this.customerAddresses.list(customerId);
  }
}
