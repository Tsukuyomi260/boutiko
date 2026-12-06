import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule, ObserveInstrument } from './app.module.js';
import type { Env } from './config/env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
    // Corps brut conservé : la signature des webhooks SasPay se vérifie dessus.
    rawBody: true,
  });
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  // Seules les origines déclarées (app web) peuvent appeler l'API depuis un navigateur.
  app.enableCors({
    origin: config.get('WEB_ORIGINS', { infer: true }),
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type', 'Idempotency-Key'],
    maxAge: 600,
  });

  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
