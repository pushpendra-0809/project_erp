import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
<<<<<<< HEAD
import { timingSafeEqual } from 'node:crypto';
=======
import { Role } from '@prisma/client';
import {
  isValidDepartmentScope,
} from '../../admin/department-scope.util';
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
import { PrismaService } from '../../prisma/prisma.service';
import { IS_METRICS_ENDPOINT_KEY } from '../decorators/metrics-endpoint.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  private hasValidMetricsBearerToken(authHeader?: string): boolean {
    if (typeof authHeader !== 'string') {
      return false;
    }
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) {
      return false;
    }
    const provided = match[1].trim();
    const expected =
      this.configService?.get<string>('METRICS_TOKEN') ??
      process.env.METRICS_TOKEN;
    if (!expected || expected.length < 32) {
      return false;
    }
    const providedBuf = Buffer.from(provided, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (providedBuf.length !== expectedBuf.length) {
      return false;
    }
    return timingSafeEqual(providedBuf, expectedBuf);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    request.metricsAuthorized = false;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const authHeader = request.headers?.authorization;
    if (typeof authHeader === 'string' && /^Bearer\s+/i.test(authHeader)) {
      const isMetricsEndpoint = this.reflector.getAllAndOverride<boolean>(
        IS_METRICS_ENDPOINT_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (isMetricsEndpoint && this.hasValidMetricsBearerToken(authHeader)) {
        request.metricsAuthorized = true;
        return true;
      }
    }

    const sessionUser = request.session?.user;
    if (!sessionUser?.userId) {
      throw new UnauthorizedException('Authentication required');
    }

    const dbUser = await this.prisma.user.findUnique({
      where: { id: sessionUser.userId },
<<<<<<< HEAD
      select: { isActive: true, role: true },
=======
      select: { isActive: true, role: true, departmentScope: true },
>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
    });

    if (!dbUser || !dbUser.isActive) {
      await new Promise<void>((resolve) => {
        if (typeof request.session?.destroy === 'function') {
          request.session.destroy(() => resolve());
        } else {
          resolve();
        }
      });
      throw new UnauthorizedException('Account is inactive');
    }

<<<<<<< HEAD
    // Keep session role aligned with the authoritative database role.
    if (dbUser.role) {
      sessionUser.role = dbUser.role;
    }

=======
    if (
      dbUser.role === Role.DEPARTMENT_ADMIN &&
      !isValidDepartmentScope(dbUser.departmentScope)
    ) {
      throw new ForbiddenException(
        'Department scope is missing or malformed for this administrator',
      );
    }

    request.session.user = {
      ...sessionUser,
      role: dbUser.role,
      departmentScope: dbUser.departmentScope ?? null,
    };

>>>>>>> 99f754f41b6fd301ad5c516342630d19f9950bd9
    return true;
  }
}
