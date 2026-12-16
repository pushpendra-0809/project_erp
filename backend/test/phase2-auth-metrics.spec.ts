import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuditService } from '../src/audit/audit.service';
import { AuthService } from '../src/auth/auth.service';
import {
  LoginProtectionService,
  LoginRateLimitException,
} from '../src/auth/login-protection.service';
import { IS_METRICS_ENDPOINT_KEY } from '../src/common/decorators/metrics-endpoint.decorator';
import { IS_PUBLIC_KEY } from '../src/common/decorators/public.decorator';
import { ROLES_KEY } from '../src/common/decorators/roles.decorator';
import { AuthGuard } from '../src/common/guards/auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { MetricsController } from '../src/observability/metrics.controller';
import { PrismaService } from '../src/prisma/prisma.service';

function createHttpContext(options: {
  handler?: object;
  cls?: object;
  headers?: Record<string, string>;
  sessionUser?: { userId: string; email: string; role: Role };
  metricsAuthorized?: boolean;
}) {
  const req: Record<string, any> = {
    headers: options.headers ?? {},
    session: options.sessionUser ? { user: options.sessionUser } : {},
    metricsAuthorized: options.metricsAuthorized ?? false,
  };
  return {
    req,
    context: {
      getHandler: () => options.handler ?? {},
      getClass: () => options.cls ?? {},
      switchToHttp: () => ({
        getRequest: () => req,
      }),
    } as unknown as ExecutionContext,
  };
}

describe('Phase 2: Login Brute-Force Protection & Metrics Security', () => {
  describe('LoginProtectionService (in-memory fallback & normalized account tracking)', () => {
    it('blocks after 5 failed attempts from the same IP and allows after cooldown expires', async () => {
      const service = new LoginProtectionService(undefined);
      const ip = '198.51.100.10';

      for (let i = 0; i < 5; i += 1) {
        await expect(
          service.assertAndConsumeAttempt(`user${i}@abes.ac.in`, ip),
        ).resolves.toBeDefined();
      }

      await expect(
        service.assertAndConsumeAttempt('user5@abes.ac.in', ip),
      ).rejects.toThrow(LoginRateLimitException);

      // Simulate cooldown expiry by advancing Date.now past the temporary lock.
      const originalNow = Date.now;
      Date.now = () => originalNow() + 65_000;
      try {
        await expect(
          service.assertAndConsumeAttempt('user5@abes.ac.in', ip),
        ).resolves.toBeDefined();
      } finally {
        Date.now = originalNow;
      }
    });

    it('blocks account brute-force across rotating IPs using normalized email', async () => {
      const service = new LoginProtectionService(undefined);

      for (let i = 1; i <= 5; i += 1) {
        const emailVariant =
          i % 2 === 0 ? '  Target.User@ABES.AC.IN ' : 'target.user@abes.ac.in';
        await expect(
          service.assertAndConsumeAttempt(
            emailVariant.trim().toLowerCase(),
            `203.0.113.${i}`,
          ),
        ).resolves.toBeDefined();
      }

      // 6th attempt from a brand-new IP still triggers the account cooldown.
      await expect(
        service.assertAndConsumeAttempt('target.user@abes.ac.in', '203.0.113.99'),
      ).rejects.toThrow(LoginRateLimitException);
    });

    it('resets account failure counter on successful login without wiping unrelated IP failures', async () => {
      const service = new LoginProtectionService(undefined);
      const sharedIp = '198.51.100.25';

      // 3 failures on victim@abes.ac.in from sharedIp
      for (let i = 0; i < 3; i += 1) {
        await service.assertAndConsumeAttempt('victim@abes.ac.in', sharedIp);
      }

      // Attacker logs into own account from same sharedIp (consumes 4th IP slot, then refunds 1 -> back to 3)
      await service.assertAndConsumeAttempt('attacker@abes.ac.in', sharedIp);
      await service.resetOnSuccess('attacker@abes.ac.in', sharedIp);

      // Only 2 more IP failures remain (not 5!) before sharedIp hits cooldown.
      await service.assertAndConsumeAttempt('other1@abes.ac.in', sharedIp);
      await service.assertAndConsumeAttempt('other2@abes.ac.in', sharedIp);
      await expect(
        service.assertAndConsumeAttempt('other3@abes.ac.in', sharedIp),
      ).rejects.toThrow(LoginRateLimitException);

      // Victim logs in from a clean IP and succeeds -> victim account counter resets.
      await service.assertAndConsumeAttempt('victim@abes.ac.in', '203.0.113.50');
      await service.resetOnSuccess('victim@abes.ac.in', '203.0.113.50');
      for (let i = 0; i < 5; i += 1) {
        await expect(
          service.assertAndConsumeAttempt('victim@abes.ac.in', `203.0.113.${60 + i}`),
        ).resolves.toBeDefined();
      }
    });
  });

  describe('AuthService generic errors & counter reset', () => {
    it('returns identical generic error for unknown email and wrong password, and resets on success', async () => {
      const validHash = await argon2.hash('CorrectPassword@2026', {
        type: argon2.argon2id,
      });
      const prisma = {
        user: {
          findUnique: jest.fn().mockImplementation(async ({ where }) => {
            if (where.email === 'student@abes.ac.in') {
              return {
                id: 'stu-1',
                email: 'student@abes.ac.in',
                passwordHash: validHash,
                role: Role.STUDENT,
                isActive: true,
              };
            }
            return null;
          }),
        },
      } as unknown as PrismaService;
      const audit = { log: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;
      const protection = new LoginProtectionService(undefined);
      const resetSpy = jest.spyOn(protection, 'resetOnSuccess');

      const authService = new AuthService(prisma, audit, protection);

      await expect(
        authService.validateUser('nonexistent@abes.ac.in', 'WrongPass123', '10.0.0.1'),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));

      await expect(
        authService.validateUser('student@abes.ac.in', 'WrongPass123', '10.0.0.2'),
      ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));

      const okUser = await authService.validateUser(
        ' Student@ABES.ac.in ',
        'CorrectPassword@2026',
        '10.0.0.2',
      );
      expect(okUser.userId).toBe('stu-1');
      expect(resetSpy).toHaveBeenCalledWith('student@abes.ac.in', '10.0.0.2');
    });
  });

  describe('MetricsController authorization', () => {
    const validToken = 'prod_metrics_token_at_least_32_characters_long_12345';

    it('does not mark MetricsController as @Public() and requires ADMIN or valid METRICS_TOKEN', async () => {
      const reflector = new Reflector();
      const handler = MetricsController.prototype.getPrometheusMetrics;

      expect(
        reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [handler, MetricsController]),
      ).toBeFalsy();
      expect(
        reflector.getAllAndOverride<boolean>(IS_METRICS_ENDPOINT_KEY, [
          handler,
          MetricsController,
        ]),
      ).toBe(true);
      expect(
        reflector.getAllAndOverride<Role[]>(ROLES_KEY, [handler, MetricsController]),
      ).toEqual([Role.ADMIN, Role.SUPER_ADMIN]);

      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({ isActive: true, role: Role.STUDENT }),
        },
      } as unknown as PrismaService;
      const config = {
        get: jest.fn().mockReturnValue(validToken),
      } as unknown as ConfigService;

      const authGuard = new AuthGuard(reflector, prisma, config);
      const rolesGuard = new RolesGuard(reflector);

      // 1. Unauthenticated request rejected with 401
      const unauth = createHttpContext({ handler, cls: MetricsController });
      await expect(authGuard.canActivate(unauth.context)).rejects.toThrow(
        UnauthorizedException,
      );

      // 2. Wrong Bearer token rejected with 401
      const badBearer = createHttpContext({
        handler,
        cls: MetricsController,
        headers: { authorization: 'Bearer wrong-token' },
      });
      await expect(authGuard.canActivate(badBearer.context)).rejects.toThrow(
        UnauthorizedException,
      );

      // 3. Valid METRICS_TOKEN on non-metrics route rejected with 401
      const nonMetrics = createHttpContext({
        handler: () => undefined,
        cls: class DummyAdmin {},
        headers: { authorization: `Bearer ${validToken}` },
      });
      await expect(authGuard.canActivate(nonMetrics.context)).rejects.toThrow(
        UnauthorizedException,
      );

      // 4. Valid METRICS_TOKEN on MetricsController passes AuthGuard & RolesGuard
      const validBearer = createHttpContext({
        handler,
        cls: MetricsController,
        headers: { authorization: `Bearer ${validToken}` },
      });
      await expect(authGuard.canActivate(validBearer.context)).resolves.toBe(true);
      expect(validBearer.req.metricsAuthorized).toBe(true);
      expect(rolesGuard.canActivate(validBearer.context)).toBe(true);

      // 5. Authenticated STUDENT rejected by RolesGuard with 403
      const studentCtx = createHttpContext({
        handler,
        cls: MetricsController,
        sessionUser: {
          userId: 'stu-1',
          email: 'student@abes.ac.in',
          role: Role.STUDENT,
        },
      });
      await expect(authGuard.canActivate(studentCtx.context)).resolves.toBe(true);
      expect(() => rolesGuard.canActivate(studentCtx.context)).toThrow(
        ForbiddenException,
      );
    });
  });
});
