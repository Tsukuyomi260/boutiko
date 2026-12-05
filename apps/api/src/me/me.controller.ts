import { Controller, Get, InternalServerErrorException } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import type { AuthUser } from '../auth/jwt-verifier.service.js';
import { SupabaseService } from '../supabase/supabase.service.js';

type StoreSummary = { id: string; slug: string; name: string; role: string };

@Controller('me')
export class MeController {
  constructor(private readonly supabase: SupabaseService) {}

  /** Profil de l'utilisateur connecté et ses boutiques. */
  @Get()
  async me(@CurrentUser() user: AuthUser) {
    const db = this.supabase.admin;

    const [profile, memberships] = await Promise.all([
      db
        .from('profiles')
        .select('id, email, full_name, phone, avatar_url, locale, role')
        .eq('id', user.id)
        .maybeSingle(),
      db.from('store_members').select('role, stores ( id, slug, name )').eq('user_id', user.id),
    ]);

    if (profile.error || memberships.error) {
      throw new InternalServerErrorException('Impossible de charger votre compte.');
    }

    const stores: StoreSummary[] = (memberships.data ?? []).flatMap((m) => {
      const s = m.stores as unknown as { id: string; slug: string; name: string } | null;
      return s ? [{ ...s, role: m.role as string }] : [];
    });

    return {
      id: user.id,
      email: user.email,
      profile: profile.data,
      stores,
      /** Pas encore de boutique → l'app web envoie vers la création guidée. */
      needsOnboarding: stores.length === 0,
    };
  }
}
