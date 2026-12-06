import { timingSafeEqual } from 'node:crypto';
import { ForbiddenException, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';

/**
 * Routes appelées uniquement par le serveur de l'app web (en-tête « X-Internal-Secret »).
 * L'acheteur ne parle jamais directement à l'API : l'adresse IP transmise est donc fiable.
 */
@Injectable()
export class InternalGuard implements CanActivate {
  private readonly secret: string;

  constructor(config: ConfigService<Env, true>) {
    this.secret = config.get('INTERNAL_API_SECRET', { infer: true });
  }

  canActivate(context: ExecutionContext): boolean {
    if (!this.secret) {
      // En local sans secret : autorisé. En production, le secret est obligatoire.
      if (process.env.NODE_ENV !== 'production') return true;
      throw new ForbiddenException('Configuration incomplète.');
    }
    const req = context.switchToHttp().getRequest<{ headers: Record<string, string | string[] | undefined> }>();
    const given = req.headers['x-internal-secret'];
    const value = Buffer.from(Array.isArray(given) ? given[0] : (given ?? ''));
    const expected = Buffer.from(this.secret);
    if (value.length !== expected.length || !timingSafeEqual(value, expected)) throw new ForbiddenException();
    return true;
  }
}
