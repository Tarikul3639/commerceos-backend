import {
  MessageChannel,
  MessagePriority,
  MessageStatus,
  MessageType,
  RecipientType,
} from '../../src/infrastructure/database/generated/prisma/client.js';
import { prisma } from './client.js';

const SEED_PREFIX = 'commerceos-email-test';

export async function seedEmails(): Promise<void> {
  console.log('🌱 Seeding Email message fixtures...');

  const staff = await prisma.user.findUnique({
    where: { email: 'admin@example.com' },
    select: { id: true },
  });
  if (!staff) {
    throw new Error(
      'Test staff user not found. Run the existing user seed first (admin@example.com).',
    );
  }

  const fixtures = [
    {
      id: SEED_PREFIX + '-welcome-sent',
      recipientEmail: 'rahim@example.com',
      subject: 'Welcome to CommerceOS Store',
      preview: 'Template: welcome-email',
      status: MessageStatus.SENT,
      attemptCount: 1,
      sentAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4),
      entityType: 'CUSTOMER',
      entityId: 'seed-customer-welcome',
      type: MessageType.AUTHENTICATION,
    },
    {
      id: SEED_PREFIX + '-order-confirmation-sent',
      recipientEmail: 'karim@example.com',
      subject: 'Your order has been confirmed',
      preview: 'Template: order-confirmation',
      status: MessageStatus.SENT,
      attemptCount: 1,
      sentAt: new Date(Date.now() - 1000 * 60 * 60 * 20),
      entityType: 'ORDER',
      entityId: 'seed-order-confirmation',
      type: MessageType.TRANSACTIONAL,
    },
    {
      id: SEED_PREFIX + '-verification-sent',
      recipientEmail: 'sadia@example.com',
      subject: 'Verify your email address',
      preview: 'Template: email-verification',
      status: MessageStatus.SENT,
      attemptCount: 1,
      sentAt: new Date(Date.now() - 1000 * 60 * 60 * 8),
      entityType: 'CUSTOMER',
      entityId: 'seed-customer-verification',
      type: MessageType.AUTHENTICATION,
    },
    {
      id: SEED_PREFIX + '-password-reset-failed',
      recipientEmail: 'nabila@example.com',
      subject: 'Password reset request',
      preview: 'Template: password-reset',
      status: MessageStatus.FAILED,
      attemptCount: 2,
      sentAt: null,
      entityType: 'CUSTOMER',
      entityId: 'seed-customer-password-reset',
      type: MessageType.AUTHENTICATION,
      lastError: 'Email delivery failed. Check server logs for diagnostics.',
    },
    {
      id: SEED_PREFIX + '-newsletter-pending',
      recipientEmail: 'test-recipient@example.com',
      subject: 'CommerceOS monthly update',
      preview: 'Template: monthly-update',
      status: MessageStatus.PENDING,
      attemptCount: 0,
      sentAt: null,
      entityType: null,
      entityId: null,
      type: MessageType.MARKETING,
    },
    {
      id: SEED_PREFIX + '-invoice-failed',
      recipientEmail: 'invoice-test@example.com',
      subject: 'Your order invoice',
      preview: 'Template: order-invoice',
      status: MessageStatus.FAILED,
      attemptCount: 1,
      sentAt: null,
      entityType: 'ORDER',
      entityId: 'seed-order-invoice',
      type: MessageType.TRANSACTIONAL,
      lastError: 'Email delivery failed. Check server logs for diagnostics.',
    },
  ] as const;

  for (const fixture of fixtures) {
    await prisma.message.upsert({
      where: { id: fixture.id },
      update: {
        channel: MessageChannel.EMAIL,
        type: fixture.type,
        priority: MessagePriority.NORMAL,
        recipientType: RecipientType.EXTERNAL,
        recipientEmail: fixture.recipientEmail,
        subject: fixture.subject,
        preview: fixture.preview,
        status: fixture.status,
        attemptCount: fixture.attemptCount,
        sentAt: fixture.sentAt,
        lastError: 'lastError' in fixture ? fixture.lastError : null,
        entityType: fixture.entityType,
        entityId: fixture.entityId,
        triggeredById: staff.id,
      },
      create: {
        ...fixture,
        channel: MessageChannel.EMAIL,
        priority: MessagePriority.NORMAL,
        recipientType: RecipientType.EXTERNAL,
        triggeredById: staff.id,
      },
    });
    console.log('  ✓ ' + fixture.status + ': ' + fixture.subject);
  }

  console.log('✅ Email message fixtures are ready.');
}
