import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard, type AuthenticatedRequest } from './auth.guard.js';
import type { AuthUser, JwtVerifier } from './jwt-verifier.service.js';

const user: AuthUser = { id: 'user-1', email: 'awa@example.com', role: 'authenticated' };

function contextFor(request: AuthenticatedRequest): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('AuthGuard', () => {
  const verify = vi.fn<(token: string) => Promise<AuthUser>>();
  const getAllAndOverride = vi.fn();
  const reflector = { getAllAndOverride } as unknown as Reflector;
  const guard = new AuthGuard(reflector, { verify } as unknown as JwtVerifier);

  beforeEach(() => {
    verify.mockReset();
    getAllAndOverride.mockReturnValue(false);
  });

  it('lets public routes through without a token', async () => {
    getAllAndOverride.mockReturnValue(true);
    await expect(guard.canActivate(contextFor({ headers: {} }))).resolves.toBe(true);
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects a request without an Authorization header', async () => {
    await expect(guard.canActivate(contextFor({ headers: {} }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects a non-Bearer scheme', async () => {
    const ctx = contextFor({ headers: { authorization: 'Basic abc' } });
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects a token the verifier refuses', async () => {
    verify.mockRejectedValue(new Error('bad signature'));
    const ctx = contextFor({ headers: { authorization: 'Bearer forged' } });
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the verified user to the request', async () => {
    verify.mockResolvedValue(user);
    const request: AuthenticatedRequest = { headers: { authorization: 'Bearer good-token' } };
    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(verify).toHaveBeenCalledWith('good-token');
    expect(request.user).toEqual(user);
  });
});
