import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';

// Configs
import {
  appConfig,
  authConfig,
  bcryptConfig,
  cloudinaryConfig,
  corsConfig,
  databaseConfig,
  loggerConfig,
  mailConfig,
  swaggerConfig,
  stripeConfig,
  envValidationSchema,
} from './config/index.js';

// Modules
import { DatabaseModule } from './infrastructure/database/database.module.js';
import { CloudinaryModule } from './infrastructure/storage/cloudinary/cloudinary.module.js';
import { EmailModule } from './infrastructure/messaging/email/email.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/user.module.js';
import { CustomerModule } from './modules/customers/customer.module.js';
import { PermissionsModule } from './modules/permissions/permissions.module.js';

import { CatalogModule } from './modules/catalog/catalog.module.js';
import { SizeGuideModule } from './modules/size-guides/size-guide.module.js';

import { PurchaseModule } from './modules/purchases/purchase.module.js';
import { PurchaseReturnModule } from './modules/purchase-return/purchase-return.module.js';
import { SupplierModule } from './modules/suppliers/supplier.module.js';
import { OrderModule } from './modules/orders/order.module.js';
import { DocumentsModule } from './modules/documents/documents.module.js';
import { CartModule } from './modules/carts/cart.module.js';
import { WishlistModule } from './modules/wishlists/wishlist.module.js';
import { BannerModule } from './modules/banners/banner.module.js';
import { DiscountModule } from './modules/discounts/discount.module.js';

import { ActivityLogModule } from './modules/activity-logs/activity-log.module.js';
import { SettingsModule } from './modules/settings/settings.module.js';
import { AnnouncementModule } from './modules/announcement/announcement.module.js';
import { NotificationModule } from './modules/notifications/notification.module.js';
import { EmailModule as EmailLogsModule } from './modules/emails/email.module.js';
import { AuditModule } from './common/audit/audit.module.js';
import { AuditContextInterceptor } from './common/audit/audit-context.interceptor.js';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor.js';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor.js';

import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { AnalyticsModule } from './modules/analytics/analytics.module.js';
import { StockModule } from './modules/inventory/stocks/stock.module.js';
import { StockReservationModule } from './modules/stock-reservations/stock-reservation.module.js';
import { PaymentModule } from './modules/payments/payments.module.js';
import { CheckoutsModule } from './modules/checkouts/checkouts.module.js';
import { SearchModule } from './modules/search/search.module.js';
import { MessagingModule } from './modules/messaging/messaging.module.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    EventEmitterModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      expandVariables: true,
      validationSchema: envValidationSchema,
      envFilePath: [
        '.env',
        '.env.local',
        '.env.development.local',
        '.env.test.local',
        '.env.production.local',
      ],
      load: [
        appConfig,
        authConfig,
        bcryptConfig,
        cloudinaryConfig,
        corsConfig,
        databaseConfig,
        loggerConfig,
        mailConfig,
        swaggerConfig,
        stripeConfig,
      ],
    }),
    EmailModule,
    DatabaseModule,
    CloudinaryModule,

    DashboardModule,
    AnalyticsModule,
    StockModule,
    StockReservationModule,
    PaymentModule,
    CheckoutsModule,
    SearchModule,
    DocumentsModule,

    AuthModule,
    UsersModule,
    PermissionsModule,
    CustomerModule,

    CatalogModule,
    SizeGuideModule,

    PurchaseModule,
    PurchaseReturnModule,
    SupplierModule,
    OrderModule,
    CartModule,
    WishlistModule,

    BannerModule,
    DiscountModule,

    ActivityLogModule,
    SettingsModule,
    AnnouncementModule,
    NotificationModule,
    EmailLogsModule,
    MessagingModule,
    AuditModule,
  ],
  controllers: [],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useFactory: (configService: ConfigService) =>
        new TimeoutInterceptor(configService),
      inject: [ConfigService],
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditContextInterceptor,
    },
  ],
})
export class AppModule {}
