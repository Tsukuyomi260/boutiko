import { Body, Controller, Get, HttpCode, HttpException, HttpStatus, Param, Post, Query, UseGuards } from '@nestjs/common';
import { Public } from '../auth/auth.guard.js';
import { InternalGuard } from '../payments/internal.guard.js';
import { RateLimiter } from '../payments/rate-limit.js';
import { ReviewsService, type ReviewInput } from './reviews.service.js';

const perOrder = new RateLimiter(10, 10 * 60_000);

/** Avis donnés depuis la page d'achat. Appelé par le serveur de l'app web, jamais par le navigateur. */
@Public()
@UseGuards(InternalGuard)
@Controller('checkout/orders/:id/reviews')
export class BuyerReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  async list(@Param('id') id: string, @Query('t') token: string) {
    return { reviews: await this.reviews.forOrder(id, token ?? '') };
  }

  @Post()
  @HttpCode(200)
  save(@Param('id') id: string, @Query('t') token: string, @Body() body: ReviewInput) {
    if (!perOrder.take(id)) {
      throw new HttpException('Trop de modifications. Patientez quelques minutes puis réessayez.', HttpStatus.TOO_MANY_REQUESTS);
    }
    return this.reviews.save(id, token ?? '', body ?? {});
  }
}
