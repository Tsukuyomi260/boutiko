import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Env } from '../config/env.js';

/**
 * Accès Supabase côté serveur avec la clé secrète (contourne la RLS).
 * À n'utiliser qu'après avoir vérifié les droits de l'utilisateur dans l'API.
 */
@Injectable()
export class SupabaseService {
  readonly admin: SupabaseClient;

  constructor(config: ConfigService<Env, true>) {
    this.admin = createClient(
      config.get('SUPABASE_URL', { infer: true }),
      config.get('SUPABASE_SECRET_KEY', { infer: true }),
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
  }
}
