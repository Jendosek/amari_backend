import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from '../../generated/prisma/client';
import { RequestWithUser } from '../auth-user';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: 'guard-test-secret' });
  const reflector = new Reflector();
  const guard = new JwtAuthGuard(jwt, reflector);

  function contextWithHeader(authorization?: string) {
    const request = {
      headers: authorization ? { authorization } : {},
    } as RequestWithUser;
    const ctx = {
      getHandler: () => function handler() { },
      getClass: () => class Controller { },
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { request, ctx };
  }

  const context = (payload: object) =>
    contextWithHeader(`Bearer ${jwt.sign(payload)}`);

  afterEach(() => jest.restoreAllMocks());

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
    await expect(guard.canActivate(ctx)).rejects.toThrow(
      'Invalid access token claims',
    );
    expect(request.user).toBeUndefined();
  });

  it('rejects a token signed with another secret', async () => {
    const foreign = new JwtService({ secret: 'another-secret' });
    const request = {
      headers: {
        authorization: `Bearer ${foreign.sign({ sub: 'user-1', role: Role.USER })}`,
      },
    } as RequestWithUser;
    const ctx = {
      getHandler: () => function handler() { },
      getClass: () => class Controller { },
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toThrow(
      'Access token is invalid or expired',
    );
  });
  describe('on @Public() routes', () => {
    beforeEach(() => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    });

    it('lets a guest in without a token', async () => {
      const { request, ctx } = contextWithHeader();
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(request.user).toBeUndefined();
    });

    it('adds the user when a valid token is sent', async () => {
      const { request, ctx } = context({ sub: 'user-1', role: Role.USER });
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(request.user).toEqual({ id: 'user-1', role: Role.USER });
    });

    it('treats an invalid token as a guest instead of 401', async () => {
      const { request, ctx } = contextWithHeader('Bearer broken.token.here');
      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(request.user).toBeUndefined();
    });
  });
});