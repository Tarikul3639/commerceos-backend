import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';
import { CustomerAddressDto } from '../dto/requests/customer-address.dto.js';
import { CustomerAddressesService } from '../services/customer-addresses.service.js';

@ApiTags('Storefront Customer Addresses')
@Controller('auth/customer/addresses')
@UseGuards(CustomerJwtAuthGuard)
export class StorefrontCustomerAddressController {
  constructor(private readonly addressesService: CustomerAddressesService) {}

  @Get()
  async list(@CurrentCustomer('id') customerId: string) {
    return { data: await this.addressesService.list(customerId) };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentCustomer('id') customerId: string,
    @Body() dto: CustomerAddressDto,
  ) {
    return {
      message: 'Address added successfully',
      data: await this.addressesService.create(customerId, dto),
    };
  }

  @Patch(':id')
  async update(
    @CurrentCustomer('id') customerId: string,
    @Param('id') addressId: string,
    @Body() dto: CustomerAddressDto,
  ) {
    return {
      message: 'Address updated successfully',
      data: await this.addressesService.update(customerId, addressId, dto),
    };
  }

  @Patch(':id/default')
  async setDefault(
    @CurrentCustomer('id') customerId: string,
    @Param('id') addressId: string,
  ) {
    return {
      message: 'Default address updated successfully',
      data: await this.addressesService.setDefault(customerId, addressId),
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(
    @CurrentCustomer('id') customerId: string,
    @Param('id') addressId: string,
  ) {
    return {
      message: 'Address removed successfully',
      data: await this.addressesService.remove(customerId, addressId),
    };
  }
}
