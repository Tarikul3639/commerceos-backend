import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import ms, { type StringValue } from 'ms';
import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { UserStatus } from '../../../../infrastructure/database/generated/prisma/client.js';
import { MessagingEventPublisher } from '../../../messaging/events/messaging-event.publisher.js';
import { RecipientType } from '../../../messaging/core/enums/recipient-type.enum.js';
import { TokenService } from './token.service.js';

@Injectable()
export class ForgotPasswordService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly configService: ConfigService,
    private readonly tokenService: TokenService,
    private readonly messagingEvents: MessagingEventPublisher,
  ) {}

  /** Send a reset link only to active users without revealing account existence. */
  async execute(email: string): Promise<void> {
    const user = await this.prismaService.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, status: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) return;

    const token = this.tokenService.generateRandomToken();
    const expiresIn = this.configService.getOrThrow<StringValue>(
      'auth.user.passwordResetExpiresIn',
    );
    const expiresAt = new Date(Date.now() + ms(expiresIn));
    const tokenHash = this.tokenService.hashToken(token);

    await this.prismaService.$transaction(async (tx) => {
      await tx.userPasswordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.userPasswordResetToken.create({
        data: { tokenHash, expiresAt, userId: user.id },
      });
    });

    const frontendUrl =
      this.configService.getOrThrow<string>('app.frontendUrl');
    const resetPasswordUrl = `${frontendUrl}/reset-password?token=${token}`;

    this.messagingEvents.passwordResetRequested({
      recipient: {
        type: RecipientType.USER,
        id: user.id,
        name: user.name,
        email: user.email,
      },
      templateVariables: {
        appName: this.configService.getOrThrow<string>('app.name'),
        name: user.name,
        resetPasswordUrl,
        expireIn: expiresIn,
        year: new Date().getFullYear(),
      },
      context: {
        eventName: 'user.password-reset-requested',
        entityType: 'User',
        entityId: user.id,
      },
      idempotencyKey: `user-password-reset:${user.id}:${tokenHash}`,
    });
  }
}
