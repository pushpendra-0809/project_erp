import { Injectable, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { SessionUser } from '../common/decorators/current-user.decorator';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async validateUser(
    email: string,
    password: string,
    ipAddress?: string,
  ): Promise<SessionUser> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        role: true,
        departmentScope: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      await this.audit.log({
        action: 'AUTH_LOGIN_FAILED',
        resource: 'User',
        metadata: { email: normalizedEmail, reason: 'invalid_or_inactive' },
        ipAddress,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await argon2.verify(user.passwordHash, password);
    if (!passwordMatches) {
      await this.audit.log({
        actorUserId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        resource: 'User',
        resourceId: user.id,
        metadata: { reason: 'bad_password' },
        ipAddress,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    await this.audit.log({
      actorUserId: user.id,
      action: 'AUTH_LOGIN_SUCCESS',
      resource: 'User',
      resourceId: user.id,
      ipAddress,
    });

    return {
      userId: user.id,
      email: user.email,
      role: user.role,
      departmentScope: user.departmentScope ?? null,
    };
  }

  async recordLogout(userId: string, ipAddress?: string): Promise<void> {
    await this.audit.log({
      actorUserId: userId,
      action: 'AUTH_LOGOUT',
      resource: 'User',
      resourceId: userId,
      ipAddress,
    });
  }
}
