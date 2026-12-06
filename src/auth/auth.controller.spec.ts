import {
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordResetService } from './password-reset.service';

describe('AuthController refresh cookie', () => {
  it.each([
    [new UnauthorizedException('Invalid token'), true],
    [new ServiceUnavailableException('Database unavailable'), false],
  ])(
    'handles %s without losing a session on server failure',
    async (error, clearsCookie) => {
      const auth = { refresh: jest.fn().mockRejectedValue(error) };
      const controller = new AuthController(
        auth as unknown as AuthService,
        {} as PasswordResetService,
        { get: () => 'production' } as unknown as ConfigService,
      );
      const res = { clearCookie: jest.fn() };
      await expect(
        controller.refresh(
          { cookies: { refresh_token: 'token' } } as unknown as Request,
          res as unknown as Response,
        ),
      ).rejects.toBe(error);
      expect(res.clearCookie).toHaveBeenCalledTimes(clearsCookie ? 1 : 0);
    },
  );
});
