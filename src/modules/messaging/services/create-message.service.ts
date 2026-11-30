import { Injectable } from '@nestjs/common';
import {
  Prisma,
  MessageStatus as PrismaMessageStatus,
} from '../../../infrastructure/database/generated/prisma/client.js';
import { PrismaService } from '../../../infrastructure/database/prisma.service.js';
import {
  MESSAGING_DEFAULTS,
  MESSAGING_IDEMPOTENCY,
} from '../core/constants/messaging.constants.js';
import {
  IdempotencyConflictError,
  InvalidMessageError,
  MessageChannelDisabledError,
  MessagePreferenceDisabledError,
} from '../core/errors/messaging.errors.js';
import type { MessagePayload } from '../core/interfaces/message-payload.interface.js';
import { MessagePreferenceService } from './message-preference.service.js';
import { ResolveRecipientService } from './resolve-recipient.service.js';

/**
 * Validates, deduplicates, and persists outbound messages.
 * The persisted Message row is picked up asynchronously by the outbox worker.
 */
@Injectable()
export class CreateMessageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resolveRecipient: ResolveRecipientService,
    private readonly preferences: MessagePreferenceService,
  ) {}

  /** Fails before any token or message side effects when a channel is globally disabled. */
  async assertChannelEnabled(
    channel: MessagePayload['channel'],
    message?: string,
  ): Promise<void> {
    if (!(await this.preferences.isChannelEnabled(channel))) {
      throw new MessageChannelDisabledError(channel, message);
    }
  }

  async execute(
    payload: MessagePayload,
    options?: { suppressedReason?: string },
  ) {
    if (
      payload.idempotencyKey &&
      payload.idempotencyKey.length > MESSAGING_IDEMPOTENCY.maxKeyLength
    ) {
      throw new InvalidMessageError('The idempotency key is too long.');
    }
    if (!payload.channel || !payload.type || !payload.recipient) {
      throw new InvalidMessageError(
        'Message channel, type and recipient are required.',
      );
    }

    if (!options?.suppressedReason) {
      await this.assertChannelEnabled(payload.channel);
    }

    const recipient = await this.resolveRecipient.execute(
      payload.recipient,
      payload.channel,
    );
    const normalized = { ...payload, recipient };
    if (
      !options?.suppressedReason &&
      !(await this.preferences.isEnabled(normalized))
    ) {
      throw new MessagePreferenceDisabledError(payload.channel, recipient.id);
    }

    if (payload.idempotencyKey) {
      const existing = await this.prisma.message.findUnique({
        where: { idempotencyKey: payload.idempotencyKey },
      });
      if (existing) {
        const samePayload =
          String(existing.channel) === String(payload.channel) &&
          String(existing.type) === String(payload.type) &&
          existing.recipientId === (recipient.id ?? null) &&
          existing.recipientEmail === (recipient.email ?? null) &&
          existing.recipientPhone === (recipient.phone ?? null) &&
          String(existing.recipientType) === String(recipient.type) &&
          existing.recipientName === (recipient.name ?? null) &&
          existing.recipientExternalId === (recipient.externalId ?? null) &&
          existing.templateKey === (payload.templateKey ?? null) &&
          existing.subject === (payload.subject ?? null) &&
          existing.text === (payload.text ?? null) &&
          existing.html === (payload.html ?? null) &&
          String(existing.priority) ===
            String(payload.priority ?? MESSAGING_DEFAULTS.priority) &&
          (existing.scheduledAt?.getTime() ?? null) ===
            (payload.scheduledAt?.getTime() ?? null) &&
          JSON.stringify(existing.templateVariables ?? null) ===
            JSON.stringify(payload.templateVariables ?? null) &&
          JSON.stringify(existing.context ?? null) ===
            JSON.stringify(payload.context ?? null) &&
          JSON.stringify(existing.metadata ?? null) ===
            JSON.stringify(payload.metadata ?? null);
        if (!samePayload) {
          throw new IdempotencyConflictError(payload.idempotencyKey);
        }
        return existing;
      }
    }

    const scheduled = Boolean(
      payload.scheduledAt && payload.scheduledAt > new Date(),
    );
    return this.prisma.message.create({
      data: {
        channel: payload.channel,
        type: payload.type,
        priority: payload.priority ?? MESSAGING_DEFAULTS.priority,
        status: options?.suppressedReason
          ? PrismaMessageStatus.CANCELLED
          : scheduled
            ? PrismaMessageStatus.QUEUED
            : PrismaMessageStatus.PENDING,
        lastError: options?.suppressedReason,
        recipientType: recipient.type,
        recipientId: recipient.id,
        recipientName: recipient.name,
        recipientEmail: recipient.email,
        recipientPhone: recipient.phone,
        recipientExternalId: recipient.externalId,
        templateKey: payload.templateKey,
        templateVariables: payload.templateVariables
          ? (JSON.parse(
              JSON.stringify(payload.templateVariables),
            ) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        subject: payload.subject,
        link: payload.link,
        preview: payload.templateKey
          ? 'Template: ' + payload.templateKey
          : (payload.text ?? payload.html ?? '')
              .replace(/<[^>]*>/g, '')
              .slice(0, 240),
        text: payload.text,
        html: payload.html,
        idempotencyKey: payload.idempotencyKey,
        maxAttempts: MESSAGING_DEFAULTS.maxAttempts,
        scheduledAt: payload.scheduledAt,
        context: payload.context
          ? (JSON.parse(
              JSON.stringify(payload.context),
            ) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        metadata: payload.metadata
          ? (JSON.parse(
              JSON.stringify(payload.metadata),
            ) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        entityType: payload.context?.entityType,
        entityId: payload.context?.entityId,
        triggeredById: payload.context?.triggeredById,
      },
    });
  }
}
