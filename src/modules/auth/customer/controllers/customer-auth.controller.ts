import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';

import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';

import { CurrentCustomer } from '../../../../common/decorators/current-customer.decorator.js';
import { CUSTOMER_REFRESH_TOKEN_COOKIE } from '../../../../common/constants/cookie.constants.js';
import { CustomerJwtAuthGuard } from '../../../../common/guards/customer-jwt-auth.guard.js';
import { CookieUtil } from '../../../../common/utils/cookie.util.js';

// DTOs
import { LoginDto } from '../dto/requests/login.dto.js';
import { RegisterDto } from '../dto/requests/register.dto.js';
import { ChangePasswordDto } from '../dto/requests/change-password.dto.js';
import { DeleteAccountDto } from '../dto/requests/delete-account.dto.js';
import { ForgotPasswordDto } from '../dto/requests/forgot-password.dto.js';
import { ResetPasswordDto } from '../dto/requests/reset-password.dto.js';
import { VerifyEmailDto } from '../dto/requests/verify-email.dto.js';
import { ResendVerificationEmailDto } from '../dto/requests/resend-verification-email.dto.js';

// Services
import { CustomerRegisterService } from '../services/register.service.js';
import { CustomerLoginService } from '../services/login.service.js';
import { CustomerLogoutService } from '../services/logout.service.js';
import { CustomerLogoutAllService } from '../services/logout-all.service.js';
import { CustomerChangePasswordService } from '../services/change-password.service.js';
import { CustomerForgotPasswordService } from '../services/forgot-password.service.js';
import { CustomerResetPasswordService } from '../services/reset-password.service.js';
import { CustomerVerifyEmailService } from '../services/verify-email.service.js';
import { CustomerDeleteAccountService } from '../services/delete-account.service.js';

@ApiTags('Customer Authentication')
@Controller('auth/customer')
export class CustomerAuthController {
  constructor(
    private readonly configService: ConfigService,

    private readonly registerService: CustomerRegisterService,
    private readonly loginService: CustomerLoginService,

    private readonly logoutService: CustomerLogoutService,
    private readonly logoutAllService: CustomerLogoutAllService,

    private readonly changePasswordService: CustomerChangePasswordService,
    private readonly forgotPasswordService: CustomerForgotPasswordService,
    private readonly resetPasswordService: CustomerResetPasswordService,
    private readonly verifyEmailService: CustomerVerifyEmailService,
    private readonly deleteAccountService: CustomerDeleteAccountService,
  ) {}

  /**
   * Register customer
   */

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto) {
    const customerId = await this.registerService.execute(registerDto);
    await this.verifyEmailService.execute(customerId);

    return {
      message:
        'Registration successful. Please check your email to verify your account.',
    };
  }

  /**
   * Login customer
   */

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() loginDto: LoginDto,

    @Req() request: Request,

    @Res({ passthrough: true })
    response: Response,
  ) {
    const result = await this.loginService.execute(
      loginDto,
      request.headers['user-agent'],
      request.ip,
    );

    CookieUtil.setCustomerAccessToken(
      response,
      result.accessToken,
      this.configService,
    );

    CookieUtil.setCustomerRefreshToken(
      response,
      result.refreshToken,
      this.configService,
    );

    return {
      message: 'Login successful',
    };
  }

  /**
   * Logout customer from current device
   */

  @UseGuards(CustomerJwtAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CurrentCustomer('id')
    customerId: string,

    @Req() request: Request,

    @Res({ passthrough: true })
    response: Response,
  ): Promise<void> {
    const refreshToken = request.cookies?.[CUSTOMER_REFRESH_TOKEN_COOKIE] as
      string | undefined;

    if (refreshToken) {
      await this.logoutService.execute(customerId, refreshToken);
    }

    CookieUtil.clearCustomerAuthCookies(response, this.configService);
  }

  /**
   * Logout customer from all devices
   */

  @UseGuards(CustomerJwtAuthGuard)
  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logoutAll(
    @CurrentCustomer('id')
    customerId: string,

    @Res({ passthrough: true })
    response: Response,
  ): Promise<void> {
    await this.logoutAllService.execute(customerId);

    CookieUtil.clearCustomerAuthCookies(response, this.configService);
  }

  /**
   * Change customer password
   */
  @UseGuards(CustomerJwtAuthGuard)
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentCustomer('id')
    customerId: string,

    @Body()
    dto: ChangePasswordDto,

    @Res({ passthrough: true }) response: Response,
  ) {
    await this.changePasswordService.execute(customerId, dto);
    CookieUtil.clearCustomerAuthCookies(response, this.configService);

    return {
      message: 'Password changed successfully',
    };
  }

  /**
   * Soft-delete the authenticated customer's account.
   */
  @UseGuards(CustomerJwtAuthGuard)
  @Post('delete-account')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAccount(
    @CurrentCustomer('id') customerId: string,
    @Body() dto: DeleteAccountDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.deleteAccountService.execute(customerId, dto);
    CookieUtil.clearCustomerAuthCookies(response, this.configService);
  }

  /**
   * Send password reset email
   */

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(
    @Body()
    dto: ForgotPasswordDto,
  ) {
    await this.forgotPasswordService.execute(dto);

    return {
      message:
        'If an account exists with this email, a password reset link has been sent.',
    };
  }

  /**
   * Reset customer password
   */

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async resetPassword(
    @Body()
    dto: ResetPasswordDto,
  ) {
    await this.resetPasswordService.execute(dto);

    return {
      message: 'Password reset successfully',
    };
  }

  /**
   * Verify customer email
   */

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body()
    verifyEmailDto: VerifyEmailDto,
  ) {
    await this.verifyEmailService.verify(verifyEmailDto.token);

    return {
      message: 'Email verified successfully',
    };
  }

  /**
   * Resend verification email
   */
  @Post('resend-verification-email')
  @HttpCode(HttpStatus.OK)
  async resendVerificationEmail(@Body() dto: ResendVerificationEmailDto) {
    const status = await this.verifyEmailService.executeByEmail(dto.email);

    return {
      status,
      message:
        status === 'ALREADY_VERIFIED'
          ? 'This email address is already verified.'
          : 'If an account can be verified with this email, a verification link has been sent.',
    };
  }
}
