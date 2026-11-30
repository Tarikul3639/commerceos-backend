# WhatsApp Cloud API setup

CommerceOS uses Meta WhatsApp Cloud API through the existing `MetaWhatsAppProvider`.

## 1. Configure credentials

Copy these values from Meta for the WhatsApp Business app and phone number:

```dotenv
META_WHATSAPP_ACCESS_TOKEN=
META_WHATSAPP_PHONE_NUMBER_ID=
META_WHATSAPP_GRAPH_API_VERSION=vXX.X
META_WHATSAPP_APP_SECRET=
META_WHATSAPP_VERIFY_TOKEN=
META_WHATSAPP_TEMPLATE_MAP=
```

Use a long-lived/system-user access token in production. Never commit real credentials.

## 2. Create and get approval for message templates

The application template definitions are provider-neutral drafts. Create equivalent templates in WhatsApp Manager, submit them for approval, and use the exact approved name and language code. A draft in the source registry is not proof of Meta approval.

For every map entry below, replace `approved_meta_name` with the exact approved template name and set the exact language code. The parameter array order must match the BODY placeholders in Meta WhatsApp Manager exactly.

| CommerceOS template key | Suggested Meta template name | Body parameter order |
|---|---|---|
| whatsapp.auth.welcome | account_welcome | name, appName, passwordSetupUrl, expireIn |
| whatsapp.auth.password-reset | password_reset | name, appName, resetPasswordUrl, expireIn |
| whatsapp.orders.order-confirmation | order_confirmation | customerName, orderNumber, total, appName |
| whatsapp.orders.order-processing | order_processing | customerName, orderNumber, orderUrl |
| whatsapp.orders.order-shipped | order_shipped | customerName, orderNumber |
| whatsapp.orders.order-delivered | order_delivered | customerName, orderNumber, deliveredDate, appName |
| whatsapp.orders.order-cancelled | order_cancelled | customerName, orderNumber, supportUrl |
| whatsapp.payments.payment-successful | payment_successful | amount, orderNumber, paymentDate, customerName |
| whatsapp.payments.payment-failed | payment_failed | customerName, amount, orderNumber, retryPaymentUrl |
| whatsapp.returns.return-requested | return_requested | customerName, returnNo, orderNumber, reason |
| whatsapp.returns.return-approved | return_approved | customerName, returnNo, orderNumber |
| whatsapp.returns.return-rejected | return_rejected | customerName, returnNo, orderNumber, rejectionReason |
| whatsapp.returns.return-completed | return_completed | customerName, returnNo, orderNumber |
| whatsapp.payments.refund-initiated | refund_initiated | customerName, refundId, orderNumber, amount, currency |
| whatsapp.payments.refund-successful | refund_successful | customerName, refundId, orderNumber, amount, currency |
| whatsapp.payments.refund-failed | refund_failed | customerName, refundId, orderNumber, amount, currency |
| whatsapp.inventory.low-stock | low_stock_alert | productName, sku, availableQuantity, threshold, productUrl |

## 3. Build the template map

Example structure (the names below are placeholders, not real approved templates):

```json
{
  "whatsapp.auth.welcome": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["name", "appName", "passwordSetupUrl", "expireIn"]
  },
  "whatsapp.auth.password-reset": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["name", "appName", "resetPasswordUrl", "expireIn"]
  },
  "whatsapp.orders.order-confirmation": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "orderNumber", "total", "appName"]
  },
  "whatsapp.orders.order-processing": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "orderNumber", "orderUrl"]
  },
  "whatsapp.orders.order-shipped": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "orderNumber"]
  },
  "whatsapp.orders.order-delivered": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "orderNumber", "deliveredDate", "appName"]
  },
  "whatsapp.orders.order-cancelled": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "orderNumber", "supportUrl"]
  },
  "whatsapp.payments.payment-successful": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["amount", "orderNumber", "paymentDate", "customerName"]
  },
  "whatsapp.payments.payment-failed": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "amount", "orderNumber", "retryPaymentUrl"]
  },
  "whatsapp.returns.return-requested": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "returnNo", "orderNumber", "reason"]
  },
  "whatsapp.returns.return-approved": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "returnNo", "orderNumber"]
  },
  "whatsapp.returns.return-rejected": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "returnNo", "orderNumber", "rejectionReason"]
  },
  "whatsapp.returns.return-completed": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "returnNo", "orderNumber"]
  },
  "whatsapp.payments.refund-initiated": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "refundId", "orderNumber", "amount", "currency"]
  },
  "whatsapp.payments.refund-successful": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "refundId", "orderNumber", "amount", "currency"]
  },
  "whatsapp.payments.refund-failed": {
    "name": "approved_meta_name",
    "language": "en_US",
    "bodyParameters": ["customerName", "refundId", "orderNumber", "amount", "currency"]
  }
}
```

Minify this JSON into the single-line `META_WHATSAPP_TEMPLATE_MAP` environment value. Use the real approved name and language for each entry; do not leave placeholder names in production.

## 4. Admin routing behaviour

WhatsApp is shown as an available event channel only when all three provider credentials (access token, phone number ID, Graph API version) and that event's exact template mapping are present. Event-level selection and the global WhatsApp switch are both enforced at dispatch time.

## 5. Recipient and policy requirements

Recipients need a valid phone number in international format. Meta requires appropriate WhatsApp opt-in before business-initiated messages. CommerceOS currently resolves phone numbers from the User/Customer record but does not yet store a dedicated WhatsApp opt-in/opt-out record. Capture and persist consent before enabling production sends to customers. Authentication messages should only be sent to the account holder's verified/consented number.

## 6. Not yet event-wired

The registry includes a phone-verification draft, but there is no phone-verification event producer in the current application flow. Low-stock now has a WhatsApp template and Admin event route; however, the current application has no inventory-side producer call for `MessagingEventPublisher.lowStock()`. The route can be configured, but an inventory threshold trigger must be connected before low-stock WhatsApp alerts can actually be sent.
