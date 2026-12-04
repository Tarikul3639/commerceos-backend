# CommerceOS Backend

Central REST API and business-logic service for the CommerceOS storefront and Admin dashboard.

## Stack

NestJS 11 · TypeScript · Prisma 7 · PostgreSQL · Redis 7 · BullMQ · JWT/Passport · Cloudinary · Stripe SDK · Nodemailer/Handlebars · Puppeteer

## Main modules

- **Identity & access:** staff/customer authentication, users, customers, permissions
- **Catalog:** products, images, options, variants, categories, brands and size guides
- **Shopping:** carts, wishlists, checkout and order lifecycle
- **Payments:** payment records, refunds, gateway configuration and Stripe hosted checkout/webhooks
- **Inventory:** stock, stock reservations and purchasing
- **Operations:** suppliers, purchase returns, order returns, analytics and dashboard
- **Engagement:** discounts, banners, announcements, notifications and messaging
- **Platform:** AI services, activity logs, settings, email and PDF documents

## Structure

- `src/modules/` — feature modules and application business logic
- `src/infrastructure/` — Prisma, Redis, Cloudinary, messaging and payment provider adapters
- `src/common/` — guards, decorators, interceptors and shared utilities
- `src/config/` — validated environment and integration configuration
- `prisma/models/` — split Prisma model definitions
- `prisma/migrations/` and `prisma/seed/` — database migrations and seed scripts

## API

Global API prefix and URI versioning are configured at bootstrap. Default route pattern: `/api/v1`. Swagger is mounted at `/api/docs` when enabled.

Staff and customer authentication are separate. Protected staff endpoints use JWT guards and permission checks; public storefront endpoints are explicitly exposed by their controllers.

## Development

```bash
pnpm install
pnpm start:dev
pnpm build
pnpm test
pnpm test:e2e
```

Default local API port: `5000` (environment-configurable).

## Important implementation boundaries

- Online checkout settlement is driven by verified, idempotent provider events; creating a checkout does not itself create a final order.
- Stripe is the currently implemented hosted-checkout provider. Do not assume bKash, Nagad, Rocket or SSLCommerz hosted checkout is ready.
- Coupon CRUD and checkout redemption are implemented: eligible codes are validated, usage capacity is reserved atomically, consumed on order finalization, and released when a pending checkout is cancelled or expires.
- Purchase receiving is blocked until purchase items can safely map to product variants; purchase returns therefore remain constrained by the inability to receive purchases through the normal workflow.
- Apply the required Prisma migrations and permission grants before using newly added guarded features.

See [checkout architecture](../CHECKOUT_ARCHITECTURE.md), [project architecture](../PROJECT_ARCHITECTURE.md) and [docs](../docs/README.md).
