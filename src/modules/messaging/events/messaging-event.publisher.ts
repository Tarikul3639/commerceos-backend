import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { MessageContext } from '../core/types/message-context.type.js';
import type { TemplateVariables } from '../core/types/template-variables.type.js';
import type { MessageRecipient } from '../core/interfaces/recipient.interface.js';

export const MESSAGING_EVENTS = {
  USER_REGISTERED: 'messaging.user.registered',
  PASSWORD_RESET: 'messaging.password-reset',
  ORDER_CREATED: 'messaging.order.created',
  ORDER_UPDATED: 'messaging.order.updated',
  ORDER_CANCELLED: 'messaging.order.cancelled',
  PAYMENT_SUCCESSFUL: 'messaging.payment.successful',
  PAYMENT_FAILED: 'messaging.payment.failed',
  LOW_STOCK: 'messaging.inventory.low-stock',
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

/** Publishes business events without coupling domain modules to delivery logic. */
@Injectable()
export class MessagingEventPublisher {
  constructor(private readonly eventEmitter: EventEmitter2) {}

  userRegistered(event: MessagingNotificationEvent): void {
    this.eventEmitter.emit(MESSAGING_EVENTS.USER_REGISTERED, event);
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
}
