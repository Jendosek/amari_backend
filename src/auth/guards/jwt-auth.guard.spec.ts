import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../../generated/prisma/client';
import { RequestWithUser } from '../auth-user';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: 'guard-test-secret' });
  const guard = new JwtAuthGuard(jwt, new Reflector());

  function context(payload: object) {
    const request = {
      headers: { authorization: `Bearer ${jwt.sign(payload)}` },
    } as RequestWithUser;
    const ctx = {
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { request, ctx };
  }

  it('accepts a signed token with valid user claims', async () => {
    const { request, ctx } = context({ sub: 'user-1', role: Role.USER });
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'user-1', role: Role.USER });
  });

  it.each([
    {},
    { sub: '', role: Role.USER },
    { sub: 123, role: Role.USER },
    { sub: 'user-1' },
    { sub: 'user-1', role: 'SUPERADMIN' },
  ])('rejects signed tokens with invalid claims: %j', async (payload) => {
    const { request, ctx } = context(payload);
    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    expect(request.user).toBeUndefined();
  });
});
