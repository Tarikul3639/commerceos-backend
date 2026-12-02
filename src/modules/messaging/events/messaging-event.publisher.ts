import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { MessageContext } from '../core/types/message-context.type.js';
import type { TemplateVariables } from '../core/types/template-variables.type.js';
import type { MessageRecipient } from '../core/interfaces/recipient.interface.js';
import type { TemplateKey } from '../templates/registry/template.registry.js';

export const MESSAGING_EVENTS = {
  USER_REGISTERED: 'messaging.user.registered',
  USER_EMAIL_VERIFICATION_REQUESTED:
    'messaging.user-email-verification.requested',
  PASSWORD_RESET: 'messaging.password-reset',
  ORDER_CREATED: 'messaging.order.created',
  ORDER_UPDATED: 'messaging.order.updated',
  ORDER_CANCELLED: 'messaging.order.cancelled',
  PAYMENT_SUCCESSFUL: 'messaging.payment.successful',
  PAYMENT_FAILED: 'messaging.payment.failed',
  LOW_STOCK: 'messaging.inventory.low-stock',
  STOCK_OUT: 'messaging.inventory.stock-out',
  ORDER_RETURN_REQUESTED: 'messaging.order-return.requested',
  ORDER_RETURN_APPROVED: 'messaging.order-return.approved',
  ORDER_RETURN_REJECTED: 'messaging.order-return.rejected',
  ORDER_RETURN_COMPLETED: 'messaging.order-return.completed',
  REFUND_INITIATED: 'messaging.refund.initiated',
  REFUND_SUCCEEDED: 'messaging.refund.succeeded',
  REFUND_FAILED: 'messaging.refund.failed',
} as const;

export interface MessagingNotificationEvent {
  recipient: MessageRecipient;
  templateVariables: TemplateVariables;
  context?: MessageContext;
  idempotencyKey: string;
}

export interface OrderUpdatedEvent extends MessagingNotificationEvent {
  status: string;
}

export interface CustomerLifecycleNotificationEvent extends MessagingNotificationEvent {
  templateKey: TemplateKey;
}

/** Publishes business events without coupling domain modules to delivery logic. */
@Injectable()
export class MessagingEventPublisher {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  userRegistered(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.USER_REGISTERED, event);
  }

  userEmailVerificationRequested(
    event: CustomerLifecycleNotificationEvent,
  ): void {
    this.eventEmitter.emit(
      MESSAGING_EVENTS.USER_EMAIL_VERIFICATION_REQUESTED,
      event,
    );
  }

  passwordResetRequested(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.PASSWORD_RESET, event);
  }

  orderCreated(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.ORDER_CREATED, event);
  }

  orderUpdated(event: OrderUpdatedEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.ORDER_UPDATED, event);
  }

  orderCancelled(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.ORDER_CANCELLED, event);
  }

  paymentSuccessful(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.PAYMENT_SUCCESSFUL, event);
  }

  paymentFailed(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.PAYMENT_FAILED, event);
  }

  lowStock(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.LOW_STOCK, event);
  }

  stockOut(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.STOCK_OUT, event);
  }

  orderReturnRequested(event: CustomerLifecycleNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.ORDER_RETURN_REQUESTED, event);
  }

  orderReturnApproved(event: CustomerLifecycleNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.ORDER_RETURN_APPROVED, event);
  }

  orderReturnRejected(event: CustomerLifecycleNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.ORDER_RETURN_REJECTED, event);
  }

  orderReturnCompleted(event: CustomerLifecycleNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.ORDER_RETURN_COMPLETED, event);
  }

  refundInitiated(event: CustomerLifecycleNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.REFUND_INITIATED, event);
  }

  refundSucceeded(event: CustomerLifecycleNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.REFUND_SUCCEEDED, event);
  }

  refundFailed(event: CustomerLifecycleNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.REFUND_FAILED, event);
  }
}
