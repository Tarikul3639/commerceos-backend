import type { MessageTemplate } from '../../core/interfaces/message-template.interface.js';
import { SYSTEM_LOW_STOCK_TEMPLATE } from './low-stock.template.js';
import { SYSTEM_ORDER_CANCELLED_TEMPLATE } from './order-cancelled.template.js';
import { SYSTEM_ORDER_CREATED_TEMPLATE } from './order-created.template.js';
import { SYSTEM_ORDER_UPDATED_TEMPLATE } from './order-updated.template.js';
import { SYSTEM_PAYMENT_FAILED_TEMPLATE } from './payment-failed.template.js';
import { SYSTEM_PAYMENT_SUCCESSFUL_TEMPLATE } from './payment-successful.template.js';
import { SYSTEM_RETURN_REQUESTED_TEMPLATE } from './return-requested.template.js';

/** Active reusable templates for staff-facing in-app notifications. */
export const SYSTEM_TEMPLATE_REGISTRY = {
  [SYSTEM_ORDER_CREATED_TEMPLATE.key]: SYSTEM_ORDER_CREATED_TEMPLATE,
  [SYSTEM_ORDER_UPDATED_TEMPLATE.key]: SYSTEM_ORDER_UPDATED_TEMPLATE,
  [SYSTEM_ORDER_CANCELLED_TEMPLATE.key]: SYSTEM_ORDER_CANCELLED_TEMPLATE,
  [SYSTEM_PAYMENT_SUCCESSFUL_TEMPLATE.key]: SYSTEM_PAYMENT_SUCCESSFUL_TEMPLATE,
  [SYSTEM_PAYMENT_FAILED_TEMPLATE.key]: SYSTEM_PAYMENT_FAILED_TEMPLATE,
  [SYSTEM_LOW_STOCK_TEMPLATE.key]: SYSTEM_LOW_STOCK_TEMPLATE,
  [SYSTEM_RETURN_REQUESTED_TEMPLATE.key]: SYSTEM_RETURN_REQUESTED_TEMPLATE,
} satisfies Record<string, MessageTemplate>;
