import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';
import { SYSTEM_LOW_STOCK_TEMPLATE } from './low-stock.template.js';
import { SYSTEM_STOCK_OUT_TEMPLATE } from './stock-out.template.js';
import { SYSTEM_ORDER_CANCELLED_TEMPLATE } from './order-cancelled.template.js';
import { SYSTEM_ORDER_CREATED_TEMPLATE } from './order-created.template.js';
import { SYSTEM_ORDER_UPDATED_TEMPLATE } from './order-updated.template.js';
import { SYSTEM_PAYMENT_FAILED_TEMPLATE } from './payment-failed.template.js';
import { SYSTEM_PAYMENT_SUCCESSFUL_TEMPLATE } from './payment-successful.template.js';
import { SYSTEM_RETURN_REQUESTED_TEMPLATE } from './return-requested.template.js';

/** Active reusable templates for staff-facing in-app notifications. */
export const SYSTEM_TEMPLATE_REGISTRY = {
  'system.orders.order-created': SYSTEM_ORDER_CREATED_TEMPLATE,
  'system.orders.order-updated': SYSTEM_ORDER_UPDATED_TEMPLATE,
  'system.orders.order-cancelled': SYSTEM_ORDER_CANCELLED_TEMPLATE,
  'system.payments.payment-successful': SYSTEM_PAYMENT_SUCCESSFUL_TEMPLATE,
  'system.payments.payment-failed': SYSTEM_PAYMENT_FAILED_TEMPLATE,
  'system.inventory.low-stock': SYSTEM_LOW_STOCK_TEMPLATE,
  'system.inventory.stock-out': SYSTEM_STOCK_OUT_TEMPLATE,
  'system.returns.return-requested': SYSTEM_RETURN_REQUESTED_TEMPLATE,
} satisfies Record<string, MessageTemplate>;
