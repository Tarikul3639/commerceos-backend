import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Patch,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';

import { CloudinaryService } from '../../../infrastructure/storage/cloudinary/services/cloudinary.service.js';
import { CloudinaryUploadSignatureDto } from '../../../infrastructure/storage/cloudinary/dto/responses/cloudinary-upload-signature.dto.js';

import { CurrentCustomer } from '../../../common/decorators/current-customer.decorator.js';
import { CustomerJwtAuthGuard } from '../../../common/guards/customer-jwt-auth.guard.js';

import { UpdateCustomerProfileDto } from '../dto/requests/update-customer-profile.dto.js';
import { GetStorefrontCustomerService } from '../services/get-storefront-customer.service.js';
import { UpdateCustomerProfileService } from '../services/update-customer-profile.service.js';

@ApiTags('Storefront Customer')
@Controller('auth/customer')
@UseGuards(CustomerJwtAuthGuard)
export class StorefrontCustomerController {
  constructor(
    private readonly getStorefrontCustomerService: GetStorefrontCustomerService,
    private readonly updateCustomerProfileService: UpdateCustomerProfileService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  /**
   * Generate a customer-scoped Cloudinary signature for profile avatar uploads.
   */
  @Get('upload-signature')
  @Header('Cache-Control', 'no-store, private')
  @Header('Pragma', 'no-cache')
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Successfully generated customer avatar upload signature',
    type: CloudinaryUploadSignatureDto,
  })
  uploadSignature(@CurrentCustomer('id') customerId: string) {
    return this.cloudinaryService.generateCustomerUploadSignature(customerId);
  }

  /**
   * Get the authenticated storefront customer's profile.
   */
  @Get('me')
  @HttpCode(HttpStatus.OK)
  async me(@CurrentCustomer('id') customerId: string) {
    return {
      data: await this.getStorefrontCustomerService.execute(customerId),
    };
  }

  /**
   * Update the authenticated storefront customer's profile.
   */
  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  async updateProfile(
    @CurrentCustomer('id') customerId: string,
    @Body() dto: UpdateCustomerProfileDto,
  ) {
    const customer = await this.updateCustomerProfileService.execute(
      customerId,
      dto,
    );

    return {
      message: 'Profile updated successfully',
      data: customer,
    };
  }
}
