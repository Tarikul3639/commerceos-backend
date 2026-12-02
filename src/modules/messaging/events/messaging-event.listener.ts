import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  MESSAGING_EVENTS,
  type MessagingNotificationEvent,
  type OrderUpdatedEvent,
  type CustomerLifecycleNotificationEvent,
} from './messaging-event.publisher.js';
import { UserRegisteredHandler } from './handlers/user-registered.handler.js';
import { PasswordResetHandler } from './handlers/password-reset.handler.js';
import { OrderCreatedHandler } from './handlers/order-created.handler.js';
import { OrderUpdatedHandler } from './handlers/order-updated.handler.js';
import { OrderCancelledHandler } from './handlers/order-cancelled.handler.js';
import { PaymentSuccessfulHandler } from './handlers/payment-successful.handler.js';
import { PaymentFailedHandler } from './handlers/payment-failed.handler.js';
import { LowStockHandler } from './handlers/low-stock.handler.js';
import { StockOutHandler } from './handlers/stock-out.handler.js';
import { CustomerLifecycleNotificationHandler } from './handlers/customer-lifecycle-notification.handler.js';

/** Translates application events into channel-neutral Messaging use cases. */
@Injectable()
export class MessagingEventListener {
  constructor(
    private readonly userRegistered: UserRegisteredHandler,
    private readonly passwordReset: PasswordResetHandler,
    private readonly orderCreated: OrderCreatedHandler,
    private readonly orderUpdated: OrderUpdatedHandler,
    private readonly orderCancelled: OrderCancelledHandler,
    private readonly paymentSuccessful: PaymentSuccessfulHandler,
    private readonly paymentFailed: PaymentFailedHandler,
    private readonly lowStock: LowStockHandler,
    private readonly dispatchStockOut: StockOutHandler,
    private readonly customerLifecycle: CustomerLifecycleNotificationHandler,
  ) {}

  @OnEvent(MESSAGING_EVENTS.USER_REGISTERED, { async: true })
  onUserRegistered(event: MessagingNotificationEvent): Promise<void> {
    return this.userRegistered.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.USER_EMAIL_VERIFICATION_REQUESTED, { async: true })
  onUserEmailVerificationRequested(
    event: CustomerLifecycleNotificationEvent,
  ): Promise<void> {
    return this.customerLifecycle.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.PASSWORD_RESET, { async: true })
  onPasswordReset(event: MessagingNotificationEvent): Promise<void> {
    return this.passwordReset.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.ORDER_CREATED, { async: true })
  onOrderCreated(event: MessagingNotificationEvent): Promise<void> {
    return this.orderCreated.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.ORDER_UPDATED, { async: true })
  onOrderUpdated(event: OrderUpdatedEvent): Promise<void> {
    return this.orderUpdated.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.ORDER_CANCELLED, { async: true })
  onOrderCancelled(event: MessagingNotificationEvent): Promise<void> {
    return this.orderCancelled.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.PAYMENT_SUCCESSFUL, { async: true })
  onPaymentSuccessful(event: MessagingNotificationEvent): Promise<void> {
    return this.paymentSuccessful.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.PAYMENT_FAILED, { async: true })
  onPaymentFailed(event: MessagingNotificationEvent): Promise<void> {
    return this.paymentFailed.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.LOW_STOCK, { async: true })
  onLowStock(event: MessagingNotificationEvent): Promise<void> {
    return this.lowStock.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.STOCK_OUT, { async: true })
  onStockOut(event: MessagingNotificationEvent): Promise<void> {
    return this.dispatchStockOut.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.ORDER_RETURN_REQUESTED, { async: true })
  onOrderReturnRequested(
    event: CustomerLifecycleNotificationEvent,
  ): Promise<void> {
    return this.customerLifecycle.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.ORDER_RETURN_APPROVED, { async: true })
  onOrderReturnApproved(
    event: CustomerLifecycleNotificationEvent,
  ): Promise<void> {
    return this.customerLifecycle.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.ORDER_RETURN_REJECTED, { async: true })
  onOrderReturnRejected(
    event: CustomerLifecycleNotificationEvent,
  ): Promise<void> {
    return this.customerLifecycle.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.ORDER_RETURN_COMPLETED, { async: true })
  onOrderReturnCompleted(
    event: CustomerLifecycleNotificationEvent,
  ): Promise<void> {
    return this.customerLifecycle.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.REFUND_INITIATED, { async: true })
  onRefundInitiated(event: CustomerLifecycleNotificationEvent): Promise<void> {
    return this.customerLifecycle.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.REFUND_SUCCEEDED, { async: true })
  onRefundSucceeded(event: CustomerLifecycleNotificationEvent): Promise<void> {
    return this.customerLifecycle.execute(event);
  }

  @OnEvent(MESSAGING_EVENTS.REFUND_FAILED, { async: true })
  onRefundFailed(event: CustomerLifecycleNotificationEvent): Promise<void> {
    return this.customerLifecycle.execute(event);
  }
}
