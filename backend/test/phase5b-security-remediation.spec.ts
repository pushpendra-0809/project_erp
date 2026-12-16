import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClassType, Role } from '@prisma/client';
import { assertSafeSeedEnvironment } from '../prisma/seed';
import { AdminOperationsService } from '../src/admin/admin-operations.service';
import { AdminController } from '../src/admin/admin.controller';
import { ROLES_KEY } from '../src/common/decorators/roles.decorator';
import { AuthGuard } from '../src/common/guards/auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { MetricsController } from '../src/observability/metrics.controller';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 5B: Security & Authentication Remediation', () => {
  const superAdmin = {
    userId: 'super-1',
    email: 'superadmin@abes.ac.in',
    role: Role.SUPER_ADMIN,
    departmentScope: null,
  };
  const cseAdmin = {
    userId: 'dept-cse-1',
    email: 'deptadmin.cse@abes.ac.in',
    role: Role.DEPARTMENT_ADMIN,
    departmentScope: 'CSE',
  };

  describe('FIND-01 — AuthGuard in-place session synchronization', () => {
    it('updates sessionUser.role and departmentScope in place from DB while preserving existing fields', async () => {
      const reflector = {
        getAllAndOverride: jest.fn().mockReturnValue(false),
      } as unknown as Reflector;
      const prisma = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            isActive: true,
            role: Role.DEPARTMENT_ADMIN,
            departmentScope: 'CSE',
          }),
        },
      } as unknown as PrismaService;

      const guard = new AuthGuard(reflector, prisma);
      const sessionUser = {
        userId: 'u-1',
        email: 'changed@abes.ac.in',
        role: Role.SUPER_ADMIN,
        departmentScope: null as string | null,
      };
      const ctx = {
        getHandler: () => () => undefined,
        getClass: () => class Dummy {},
        switchToHttp: () => ({
          getRequest: () => ({ headers: {}, session: { user: sessionUser } }),
        }),
      } as never;

      await expect(guard.canActivate(ctx)).resolves.toBe(true);
      expect(sessionUser.role).toBe(Role.DEPARTMENT_ADMIN);
      expect(sessionUser.departmentScope).toBe('CSE');
      expect(sessionUser.email).toBe('changed@abes.ac.in');
    });
  });

  describe('FIND-04 — Legacy PUT /api/admin/timetable conflict & RBAC enforcement', () => {
    it('routes PUT /api/admin/timetable through AdminOperationsService and enforces Super Admin + conflict checks', async () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        AdminController.prototype.upsertTimetable,
      ) as Role[];
      expect(roles).toEqual(expect.arrayContaining([Role.ADMIN, Role.SUPER_ADMIN]));
      expect(roles).not.toContain(Role.DEPARTMENT_ADMIN);

      const prisma = {
        timetableSlot: {
          findUnique: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'slot-1',
              section: 'CSE-XX',
              groupName: 'All',
              dayOfWeek: 'Monday',
              periodNumber: 1,
              facultyName: 'Faculty A',
              room: 'AB-101',
            },
          ]),
        },
        subject: {
          findUnique: jest.fn().mockResolvedValue({ id: 'sub-1', code: '25CS301' }),
        },
      } as unknown as PrismaService;

      const ops = new AdminOperationsService(prisma);

      await expect(
        ops.upsertLegacyTimetableSlot(cseAdmin, {
          section: 'CSE-XX',
          dayOfWeek: 'Monday',
          periodNumber: 1,
          timeRange: '08.50-09.40',
          subjectCode: '25CS301',
          facultyName: 'Faculty B',
          room: 'AB-202',
          type: ClassType.THEORY,
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        ops.upsertLegacyTimetableSlot(superAdmin, {
          section: 'CSE-YY',
          dayOfWeek: 'Monday',
          periodNumber: 1,
          timeRange: '08.50-09.40',
          subjectCode: '25CS301',
          facultyName: 'Faculty A',
          room: 'AB-202',
          type: ClassType.THEORY,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('FIND-05 — MetricsController authorization', () => {
    it('permits ADMIN, SUPER_ADMIN, and METRICS_TOKEN while blocking DEPARTMENT_ADMIN, FACULTY, and STUDENT', () => {
      const guard = new RolesGuard(new Reflector());
      const makeCtx = (role: Role, metricsAuthorized = false) =>
        ({
          getHandler: () => MetricsController.prototype.getPrometheusMetrics,
          getClass: () => MetricsController,
          switchToHttp: () => ({
            getRequest: () => ({
              metricsAuthorized,
              session: { user: { userId: 'u', role } },
            }),
          }),
        }) as never;

      expect(guard.canActivate(makeCtx(Role.ADMIN))).toBe(true);
      expect(guard.canActivate(makeCtx(Role.SUPER_ADMIN))).toBe(true);
      expect(guard.canActivate(makeCtx(Role.STUDENT, true))).toBe(true);
      expect(() => guard.canActivate(makeCtx(Role.DEPARTMENT_ADMIN))).toThrow(
        ForbiddenException,
      );
      expect(() => guard.canActivate(makeCtx(Role.FACULTY))).toThrow(
        ForbiddenException,
      );
      expect(() => guard.canActivate(makeCtx(Role.STUDENT))).toThrow(
        ForbiddenException,
      );
    });
  });

  describe('FIND-08 — Production seed guard', () => {
    it('throws immediately when NODE_ENV=production and allows development/test', () => {
      expect(() => assertSafeSeedEnvironment('production')).toThrow(
        /NODE_ENV=production/,
      );
      expect(() => assertSafeSeedEnvironment('development')).not.toThrow();
      expect(() => assertSafeSeedEnvironment('test')).not.toThrow();
    });
  });
});
