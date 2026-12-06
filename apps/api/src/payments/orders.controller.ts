import { Controller, ForbiddenException, HttpCode, HttpException, HttpStatus, NotFoundException, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthUser } from '../auth/jwt-verifier.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';
import { PaymentsService } from './payments.service.js';
import { RateLimiter } from './rate-limit.js';

const perOrder = new RateLimiter(1, 60_000);

/** Actions du vendeur sur ses commandes (connexion obligatoire). */
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly payments: PaymentsService,
    private readonly supabase: SupabaseService,
  ) {}

  @Post(':id/resend-access')
  @HttpCode(200)
  async resendAccess(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFoundException('Commande introuvable.');
    const db = this.supabase.admin;
    const { data: order } = await db.from('orders').select('store_id, status').eq('id', id).maybeSingle();
    if (!order) throw new NotFoundException('Commande introuvable.');
    const { data: member } = await db
      .from('store_members')
      .select('role')
      .eq('store_id', order.store_id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (!member) throw new ForbiddenException();
    if (order.status !== 'paid') throw new HttpException('Seules les commandes payées donnent un accès.', HttpStatus.UNPROCESSABLE_ENTITY);
    if (!perOrder.take(id)) throw new HttpException("E-mail déjà renvoyé il y a moins d'une minute.", HttpStatus.TOO_MANY_REQUESTS);

    const sent = await this.payments.resendBuyerAccess(id);
    if (!sent) throw new HttpException("L'e-mail n'a pas pu partir. Réessayez dans un instant.", HttpStatus.SERVICE_UNAVAILABLE);
    return { sent: true };
  }
}
