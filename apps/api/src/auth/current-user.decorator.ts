import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from './auth.guard.js';
import type { AuthUser } from './jwt-verifier.service.js';

/** Injecte l'utilisateur vérifié par l'AuthGuard : `@CurrentUser() user: AuthUser`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      // Ne devrait pas arriver : la garde globale rejette avant.
      throw new Error('CurrentUser utilisé sur une route publique');
    }
    return request.user;
  },
);
