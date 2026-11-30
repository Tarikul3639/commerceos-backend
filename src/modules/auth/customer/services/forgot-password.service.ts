import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { CustomerStatus } from '../../../../infrastructure/database/generated/prisma/enums.js';
import { MessagingEventPublisher } from '../../../messaging/events/messaging-event.publisher.js';
import { MESSAGE_CONTEXT_EVENT_NAMES } from '../../../messaging/core/constants/message-context-event.constants.js';
import { MessageChannel } from '../../../messaging/core/enums/message-channel.enum.js';
import { CreateMessageService } from '../../../messaging/services/create-message.service.js';
import { NotificationEventSettingsService } from '../../../messaging/management/services/notification-event-settings.service.js';
import { RecipientType } from '../../../messaging/core/enums/recipient-type.enum.js';
import { ForgotPasswordDto } from '../dto/requests/forgot-password.dto.js';
import { CustomerTokenService } from './token.service.js';
import ms, { StringValue } from 'ms';

@Injectable()
export class CustomerForgotPasswordService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly configService: ConfigService,
    private readonly tokenService: CustomerTokenService,
    private readonly messagingEvents: MessagingEventPublisher,
    private readonly createMessage: CreateMessageService,
    private readonly notificationSettings: NotificationEventSettingsService,
  ) {}

  async execute(dto: ForgotPasswordDto): Promise<void> {
    // Check before looking up the account or rotating any existing reset token.
    const unavailableMessage =
      'Password reset is temporarily unavailable. Please try again later.';
    await this.createMessage.assertChannelEnabled(
      MessageChannel.EMAIL,
      unavailableMessage,
    );
    await this.notificationSettings.assertChannelEnabled(
      'auth.password-reset',
      MessageChannel.EMAIL,
      unavailableMessage,
    );
    const customer = await this.prismaService.customer.findUnique({
      where: { email: dto.email },
      select: { id: true, name: true, email: true, status: true },
    });

    if (!customer || customer.status !== CustomerStatus.ACTIVE) return;

    const token = this.tokenService.generateRandomToken();
    const expiresIn = this.configService.getOrThrow<StringValue>(
      'auth.customer.passwordResetExpiresIn',
    );
    const expiresAt = new Date(Date.now() + ms(expiresIn));
    const tokenHash = this.tokenService.hashToken(token);

    await this.prismaService.$transaction(async (tx) => {
      await tx.customerPasswordResetToken.updateMany({
        where: { customerId: customer.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.customerPasswordResetToken.create({
        data: { tokenHash, expiresAt, customerId: customer.id },
      });
    });

    const frontendUrl =
      this.configService.getOrThrow<string>('app.storefrontUrl');
    const resetPasswordUrl = `${frontendUrl}/reset-password?token=${token}`;

    this.messagingEvents.passwordResetRequested({
      recipient: {
        type: RecipientType.CUSTOMER,
        id: customer.id,
        name: customer.name,
        email: customer.email,
      },
      templateVariables: {
        appName: this.configService.getOrThrow<string>('app.name'),
        name: customer.name,
        resetPasswordUrl,
        expireIn: expiresIn,
        year: new Date().getFullYear(),
      },
      context: {
        eventName:
          MESSAGE_CONTEXT_EVENT_NAMES.CUSTOMER_PASSWORD_RESET_REQUESTED,
        entityType: 'Customer',
        entityId: customer.id,
        metadata: { resetTokenExpiresAt: expiresAt.toISOString() },
      },
      idempotencyKey: `customer-password-reset:${customer.id}:${tokenHash}`,
    });
  }
}
