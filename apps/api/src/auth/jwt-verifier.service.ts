import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { Env } from '../config/env.js';

export type AuthUser = {
  id: string;
  email: string | null;
  /** Rôle Supabase du jeton ("authenticated"). Le rôle applicatif est dans profiles.role. */
  role: string;
};

/**
 * Vérifie les jetons d'accès Supabase localement, avec la clé publique du projet
 * (JWKS, ES256). Aucune requête vers Supabase par appel : les clés sont mises en cache.
 */
@Injectable()
export class JwtVerifier {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;
  private readonly issuer: string;

  constructor(config: ConfigService<Env, true>) {
    const url = config.get('SUPABASE_URL', { infer: true });
    this.issuer = `${url}/auth/v1`;
    this.jwks = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`), {
      cacheMaxAge: 10 * 60 * 1000,
    });
  }

  /** Renvoie l'utilisateur si le jeton est valide, sinon lève une erreur. */
  async verify(token: string): Promise<AuthUser> {
    const { payload } = await jwtVerify(token, this.jwks, {
      issuer: this.issuer,
      audience: 'authenticated',
      algorithms: ['ES256', 'RS256'],
    });
    return toUser(payload);
  }
}

function toUser(payload: JWTPayload): AuthUser {
  if (!payload.sub) throw new Error('Jeton sans identifiant utilisateur');
  return {
    id: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    role: typeof payload.role === 'string' ? payload.role : 'authenticated',
  };
}
