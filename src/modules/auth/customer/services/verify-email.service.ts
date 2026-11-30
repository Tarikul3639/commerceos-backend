import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import ms, { type StringValue } from 'ms';

import {
  Prisma,
  CustomerStatus,
} from '../../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { CreateMessageService } from '../../../messaging/services/create-message.service.js';
import type { EmailTemplateKey } from '../../../messaging/templates/email/email-template.registry.js';
import { MessageChannel } from '../../../messaging/core/enums/message-channel.enum.js';
import { MessageType } from '../../../messaging/core/enums/message-type.enum.js';
import { RecipientType } from '../../../messaging/core/enums/recipient-type.enum.js';

import { CustomerTokenService } from './token.service.js';

@Injectable()
export class CustomerVerifyEmailService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly configService: ConfigService,
    private readonly tokenService: CustomerTokenService,
    private readonly createMessage: CreateMessageService,
  ) {}

  /**
   * Send a fresh email verification link only for an active, unverified customer.
   */
  async execute(customerId: string): Promise<void> {
    const customer = await this.prismaService.customer.findUnique({
      where: { id: customerId },
      select: {
        id: true,
        name: true,
        email: true,
        isVerified: true,
        status: true,
      },
    });

    if (!customer || customer.status !== CustomerStatus.ACTIVE) {
      throw new UnauthorizedException('Customer account is not active.');
    }

    if (customer.isVerified) {
      throw new BadRequestException('Customer is already verified.');
    }

    const token = this.tokenService.generateRandomToken();
    const tokenHash = this.tokenService.hashToken(token);
    const expiresIn = this.configService.getOrThrow<StringValue>(
      'auth.customer.emailVerificationExpiresIn',
    );
    const expiresAt = new Date(Date.now() + ms(expiresIn));

    await this.prismaService.$transaction(async (tx) => {
      await tx.customerEmailVerificationToken.updateMany({
        where: {
          customerId: customer.id,
          verifiedAt: null,
        },
        data: { verifiedAt: new Date() },
      });

      await tx.customerEmailVerificationToken.create({
        data: {
          tokenHash,
          expiresAt,
          customerId: customer.id,
        },
      });
    });

    const frontendUrl =
      this.configService.getOrThrow<string>('app.storefrontUrl');
    const verificationUrl = `${frontendUrl}/verify-email?token=${token}`;

    await this.createMessage.execute({
      channel: MessageChannel.EMAIL,
      type: MessageType.AUTHENTICATION,
      recipient: {
        type: RecipientType.CUSTOMER,
        id: customer.id,
        name: customer.name,
        email: customer.email,
      },
      templateKey: 'email.auth.verify-email' satisfies EmailTemplateKey,
      templateVariables: {
        appName: this.configService.getOrThrow<string>('app.name'),
        name: customer.name,
        verificationUrl,
        expireIn: expiresIn,
        year: new Date().getFullYear(),
      },
      context: { entityType: 'CUSTOMER', entityId: customer.id },
      idempotencyKey: `customer-email-verification:${customer.id}:${tokenHash}`,
    });
  }

  /**
   * Send a verification link using an email address without revealing
   * whether an account exists or is eligible for verification.
   */
  async executeByEmail(
    email: string,
  ): Promise<'EMAIL_SENT' | 'ALREADY_VERIFIED' | 'NOT_ELIGIBLE'> {
    const customer = await this.prismaService.customer.findUnique({
      where: { email },
      select: {
        id: true,
        isVerified: true,
        status: true,
      },
    });

    if (!customer || customer.status !== CustomerStatus.ACTIVE) {
      return 'NOT_ELIGIBLE';
    }

    if (customer.isVerified) {
      return 'ALREADY_VERIFIED';
    }

    await this.execute(customer.id);
    return 'EMAIL_SENT';
  }

  /**
   * Verify an email token once and only while its customer account remains active.
   */
  async verify(token: string): Promise<void> {
    const tokenHash = this.tokenService.hashToken(token);
    const now = new Date();

    const verificationToken =
      await this.prismaService.customerEmailVerificationToken.findUnique({
        where: { tokenHash },
        include: {
          customer: {
            select: {
              status: true,
              isVerified: true,
            },
          },
        },
      });

    if (
      !verificationToken ||
      verificationToken.verifiedAt ||
      verificationToken.expiresAt <= now ||
      verificationToken.customer.status !== CustomerStatus.ACTIVE ||
      verificationToken.customer.isVerified
    ) {
      throw new UnauthorizedException('Invalid or expired verification token.');
    }

    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.prismaService.$transaction(
          async (tx) => {
            const tokenUpdate =
              await tx.customerEmailVerificationToken.updateMany({
                where: {
                  id: verificationToken.id,
                  verifiedAt: null,
                  expiresAt: { gt: now },
                },
                data: { verifiedAt: now },
              });

            if (tokenUpdate.count === 0) {
              throw new UnauthorizedException(
                'Invalid or expired verification token.',
              );
            }

            const customerUpdate = await tx.customer.updateMany({
              where: {
                id: verificationToken.customerId,
                status: CustomerStatus.ACTIVE,
                deletedAt: null,
                isVerified: false,
              },
              data: { isVerified: true },
            });

            if (customerUpdate.count === 0) {
              throw new UnauthorizedException(
                'Customer account is not active.',
              );
            }
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );

        return;
      } catch (error) {
        const isWriteConflict =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034';

        if (!isWriteConflict || attempt === maxAttempts) {
          throw error;
        }

        // Concurrent verification requests can conflict; retry the transaction.
        await new Promise((resolve) => setTimeout(resolve, 25 * attempt));
      }
    }
  }
}
