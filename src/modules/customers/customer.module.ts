import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';

// Infrastructure
import { DatabaseModule } from '../../infrastructure/database/database.module.js';

// Authentication guard and strategy are registered locally so this module
// does not depend on AuthModule.
import { CustomerJwtAuthGuard } from '../../common/guards/customer-jwt-auth.guard.js';
import { CustomerJwtStrategy } from '../../common/strategies/customer-jwt.strategy.js';

// Controllers
import { CustomerController } from './controllers/customer.controller.js';
import { StorefrontCustomerController } from './controllers/storefront-customer.controller.js';
import { StorefrontCustomerAddressController } from './controllers/storefront-customer-address.controller.js';

// Services
import { CreateCustomerService } from './services/create-customer.service.js';
import { GetCustomersService } from './services/get-customers.service.js';
import { GetCustomerService } from './services/get-customer.service.js';
import { GetStorefrontCustomerService } from './services/get-storefront-customer.service.js';
import { UpdateCustomerService } from './services/update-customer.service.js';
import { UpdateCustomerProfileService } from './services/update-customer-profile.service.js';
import { DeleteCustomerService } from './services/delete-customer.service.js';
import { RestoreCustomerService } from './services/restore-customer.service.js';
import { CustomerAddressesService } from './services/customer-addresses.service.js';
import { GetCustomersSummaryService } from './services/get-customers-summary.service.js';

@Module({
  imports: [DatabaseModule, PassportModule],
  controllers: [
    CustomerController,
    StorefrontCustomerController,
    StorefrontCustomerAddressController,
  ],
  providers: [
    CustomerJwtStrategy,
    CustomerJwtAuthGuard,
    CreateCustomerService,
    GetCustomersService,
    GetCustomerService,
    GetStorefrontCustomerService,
    UpdateCustomerService,
    UpdateCustomerProfileService,
    DeleteCustomerService,
    RestoreCustomerService,
    CustomerAddressesService,
    GetCustomersSummaryService,
  ],
  exports: [
    CreateCustomerService,
    GetCustomersService,
    GetCustomerService,
    UpdateCustomerService,
    UpdateCustomerProfileService,
    DeleteCustomerService,
    RestoreCustomerService,
    GetStorefrontCustomerService,
    CustomerAddressesService,
  ],
})
export class CustomerModule {}
