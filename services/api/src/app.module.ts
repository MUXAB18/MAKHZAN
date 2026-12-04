import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.js';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';
import { AppConfigModule } from './config/app-config.module.js';
import { AppConfigService } from './config/app-config.service.js';
import { PrismaModule } from './database/prisma.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { BusinessMembersModule } from './modules/business-members/business-members.module.js';
import { BusinessVerificationModule } from './modules/business-verification/business-verification.module.js';
import { BusinessesModule } from './modules/businesses/businesses.module.js';
import { BuyersModule } from './modules/buyers/buyers.module.js';
import { StorageModule } from './modules/storage/storage.module.js';
import { SuppliersModule } from './modules/suppliers/suppliers.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { AuthorizationGuard } from './modules/auth/guards/authorization.guard.js';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard.js';
import { EmailModule } from './modules/email/email.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { ChatModule } from './modules/chat/chat.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { QuotationsModule } from './modules/quotations/quotations.module.js';
import { MeModule } from './modules/me/me.module.js';

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    AuditModule,
    EmailModule,
    // Default: 120 requests/minute/IP for every route; auth routes tighten this with @Throttle.
    // In-memory counters: use a shared store (Redis) before running more than one API instance.
    ThrottlerModule.forRootAsync({
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: 120 }],
        skipIf: () => !config.get('RATE_LIMIT_ENABLED'),
      }),
    }),
    AuthModule,
    StorageModule,
    AdminModule,
    MeModule,
    BusinessesModule,
    BusinessMembersModule,
    BuyersModule,
    SuppliersModule,
    BusinessVerificationModule,
    NotificationsModule,
    ProductsModule,
    QuotationsModule,
    OrdersModule,
    ChatModule,
    HealthModule,
  ],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    // Guard order matters: rate limit -> authenticate -> authorize.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: AuthorizationGuard },
  ],
})
export class AppModule {}
