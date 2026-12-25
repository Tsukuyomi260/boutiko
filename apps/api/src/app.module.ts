import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { JwtVerifier } from './auth/jwt-verifier.service.js';
import { validateEnv } from './config/env.js';
import { MeController } from './me/me.controller.js';
import { EmailService } from './notifications/email.service.js';
import { MetaCapiService } from './notifications/meta-capi.service.js';
import { CheckoutController } from './payments/checkout.controller.js';
import { InternalGuard } from './payments/internal.guard.js';
import { OrdersController } from './payments/orders.controller.js';
import { MoneyFusionClient } from './moneyfusion/moneyfusion.client.js';
import { MoneyFusionWebhookController } from './payments/moneyfusion-webhook.controller.js';
import { PaymentReconciler } from './payments/payment-reconciler.js';
import { PaymentsService } from './payments/payments.service.js';
import { SaspayWebhookController } from './payments/saspay-webhook.controller.js';
import { SaspayClient } from './saspay/saspay.client.js';
import { PayoutNotifyController } from './telegram/payout-notify.controller.js';
import { TelegramWebhookController } from './telegram/telegram-webhook.controller.js';
import { TelegramService } from './telegram/telegram.service.js';
import { BuyerReviewsController } from './reviews/buyer-reviews.controller.js';
import { ReviewInviter } from './reviews/review-inviter.js';
import { ReviewsController } from './reviews/reviews.controller.js';
import { ReviewsService } from './reviews/reviews.service.js';
import { SupabaseService } from './supabase/supabase.service.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'api',
    }),
  ],
  controllers: [AppController, MeController, CheckoutController, SaspayWebhookController, MoneyFusionWebhookController, OrdersController, BuyerReviewsController, ReviewsController, TelegramWebhookController, PayoutNotifyController],
  providers: [
    JwtVerifier,
    SupabaseService,
    SaspayClient,
    MoneyFusionClient,
    TelegramService,
    EmailService,
    MetaCapiService,
    PaymentsService,
    PaymentReconciler,
    ReviewsService,
    ReviewInviter,
    InternalGuard,
    // Toutes les routes exigent une connexion, sauf celles marquées @Public().
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
