import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/auth.guard.js';
import type { Env } from '../config/env.js';
import { InternalGuard } from './internal.guard.js';
import { PaymentsService, type CheckoutInput } from './payments.service.js';
import { RateLimiter } from './rate-limit.js';

const byIp = new RateLimiter(10, 10 * 60_000);
const byPhone = new RateLimiter(5, 10 * 60_000);

/** Paiement des acheteurs. Appelé par le serveur de l'app web, jamais par le navigateur. */
@Public()
@UseGuards(InternalGuard)
@Controller('checkout')
export class CheckoutController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Post()
  @HttpCode(200)
  async start(@Body() body: CheckoutInput) {
    const ip = body?.tracking?.ip ?? 'unknown';
    const phone = String(body?.phone ?? '').replace(/\D/g, '');
    if (!byIp.take(ip) || (phone && !byPhone.take(phone))) {
      throw new HttpException('Trop de tentatives. Patientez quelques minutes puis réessayez.', HttpStatus.TOO_MANY_REQUESTS);
    }
    return this.payments.start(body);
  }

  @Post('promo')
  @HttpCode(200)
  promo(@Body() body: { storeSlug?: string; productSlug?: string; code?: string }) {
    return this.payments.previewPromo(String(body?.storeSlug ?? ''), String(body?.productSlug ?? ''), String(body?.code ?? ''));
  }

  @Get('orders/:id')
  status(@Param('id') id: string, @Query('t') token: string) {
    return this.payments.status(id, token ?? '');
  }

  @Get('orders/:id/access')
  access(@Param('id') id: string, @Query('t') token: string) {
    return this.payments.access(id, token ?? '');
  }

  @Get('orders/:id/files/:fileId')
  async file(
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @Query('t') token: string,
    @Query('ip') ip?: string,
    @Query('ua') userAgent?: string,
  ) {
    const ttl = this.config.get('DOWNLOAD_LINK_TTL_SECONDS', { infer: true });
    return { url: await this.payments.downloadUrl(id, token ?? '', fileId, ttl, { ip, userAgent }) };
  }
}
