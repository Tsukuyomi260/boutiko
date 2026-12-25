import { Body, Controller, ForbiddenException, HttpCode, HttpException, HttpStatus, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthUser } from '../auth/jwt-verifier.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { ReviewsService } from './reviews.service.js';

/** Actions du vendeur sur les avis (connexion obligatoire). */
@Controller('reviews')
export class ReviewsController {
  constructor(
    private readonly reviews: ReviewsService,
    private readonly supabase: SupabaseService,
  ) {}

  /** « Demander un avis » : un e-mail à chaque client qui n'a pas encore donné le sien. */
  @Post('ask')
  @HttpCode(200)
  async ask(@CurrentUser() user: AuthUser, @Body() body: { storeId?: string }) {
    const { data: member } = await this.supabase.admin
      .from('store_members')
      .select('role')
      .eq('store_id', String(body?.storeId ?? ''))
      .eq('user_id', user.id)
      .maybeSingle();
    if (!member) throw new ForbiddenException();

    const result = await this.reviews.inviteStore(String(body.storeId));
    if (!result.sent && result.failed) {
      throw new HttpException("Les e-mails n'ont pas pu partir. Réessayez dans un instant.", HttpStatus.SERVICE_UNAVAILABLE);
    }
    if (!result.sent && result.limited) {
      throw new HttpException("La limite d'e-mails du jour est atteinte. Réessayez demain.", HttpStatus.TOO_MANY_REQUESTS);
    }
    return { sent: result.sent, left: result.left, limited: result.limited };
  }
}
