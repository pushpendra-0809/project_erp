import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import { AuthGuard } from '../src/common/guards/auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { StudentController } from '../src/student/student.controller';
import { StudentService } from '../src/student/student.service';

function createMockContext(sessionUser?: {
  userId: string;
  email: string;
  role: Role;
}): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        session: sessionUser ? { user: sessionUser } : {},
      }),
    }),
  } as unknown as ExecutionContext;
}

describe('Security Guards & Student Isolation', () => {
  it('AuthGuard rejects unauthenticated requests with 401', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const guard = new AuthGuard(reflector);

    expect(() => guard.canActivate(createMockContext())).toThrow(
      UnauthorizedException,
    );
  });

  it('AuthGuard allows @Public() routes without a session', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(true),
    } as unknown as Reflector;
    const guard = new AuthGuard(reflector);

    expect(guard.canActivate(createMockContext())).toBe(true);
  });

  it('RolesGuard rejects FACULTY accessing STUDENT-only routes with 403', () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(false) // isPublic
        .mockReturnValueOnce([Role.STUDENT]), // requiredRoles
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const ctx = createMockContext({
      userId: 'fac-1',
      email: 'faculty@abes.ac.in',
      role: Role.FACULTY,
    });

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('RolesGuard allows STUDENT accessing STUDENT-only routes', () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(false)
        .mockReturnValueOnce([Role.STUDENT]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    const ctx = createMockContext({
      userId: 'stu-1',
      email: 'student@abes.ac.in',
      role: Role.STUDENT,
    });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('StudentController derives dashboard strictly from session userId', async () => {
    const mockGetDashboard = jest.fn().mockResolvedValue({ meta: { section: 'CSE-XX' } });
    const moduleRef = await Test.createTestingModule({
      controllers: [StudentController],
      providers: [
        {
          provide: StudentService,
          useValue: { getDashboardForUser: mockGetDashboard },
        },
      ],
    }).compile();

    const controller = moduleRef.get(StudentController);
    const result = await controller.getDashboard({
      userId: 'session-user-123',
      email: 'student@abes.ac.in',
      role: Role.STUDENT,
    });

    expect(mockGetDashboard).toHaveBeenCalledWith('session-user-123');
    expect(result).toEqual({ meta: { section: 'CSE-XX' } });
  });
});
