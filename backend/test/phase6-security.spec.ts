import {
  BadRequestException,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CsrfOriginGuard } from '../src/common/guards/csrf-origin.guard';
import { FacultyService } from '../src/faculty/faculty.service';
import { PrismaService } from '../src/prisma/prisma.service';

function createHttpContext(
  method: string,
  headers: Record<string, string> = {},
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ method, headers }),
    }),
  } as unknown as ExecutionContext;
}

describe('Phase 6 Security: CSRF Origin & Transactional Faculty Isolation', () => {
  describe('CsrfOriginGuard', () => {
    const config = {
      getOrThrow: jest.fn().mockReturnValue('http://localhost:5173'),
    } as unknown as ConfigService;
    const guard = new CsrfOriginGuard(config);

    it('rejects cross-origin state-changing requests with 403', () => {
      expect(() =>
        guard.canActivate(
          createHttpContext('PATCH', { origin: 'https://evil.example' }),
        ),
      ).toThrow(ForbiddenException);
    });

    it('rejects sec-fetch-site: cross-site on POST requests with 403', () => {
      expect(() =>
        guard.canActivate(
          createHttpContext('POST', { 'sec-fetch-site': 'cross-site' }),
        ),
      ).toThrow(ForbiddenException);
    });

    it('allows state-changing requests from configured FRONTEND_ORIGIN', () => {
      expect(
        guard.canActivate(
          createHttpContext('PATCH', { origin: 'http://localhost:5173' }),
        ),
      ).toBe(true);
    });

    it('allows safe GET requests regardless of Origin', () => {
      expect(
        guard.canActivate(
          createHttpContext('GET', { origin: 'https://other.example' }),
        ),
      ).toBe(true);
    });
  });

  describe('FacultyService assignment enforcement & atomic audit transaction', () => {
    it('rejects attendance update when present + absent != total', async () => {
      const prisma = {} as unknown as PrismaService;
      const service = new FacultyService(prisma);

      await expect(
        service.updateAttendance('fac-1', {
          studentRollNumber: '2025CSE001',
          subjectCode: '25CS301',
          total: 30,
          present: 20,
          absent: 5,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects attendance update when faculty is not assigned to section/subject', async () => {
      const transactionMock = jest.fn();
      const prisma = {
        studentProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'stu-1',
            rollNumber: '2025CSE001',
            section: 'CSE-XX',
          }),
        },
        facultyProfile: {
          findUnique: jest.fn().mockResolvedValue({ id: 'fac-2' }),
        },
        subject: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 'sub-1', code: '25CS301' }),
        },
        facultyAssignment: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
        $transaction: transactionMock,
      } as unknown as PrismaService;

      const service = new FacultyService(prisma);

      await expect(
        service.updateAttendance('fac-user-2', {
          studentRollNumber: '2025CSE001',
          subjectCode: '25CS301',
          total: 30,
          present: 26,
          absent: 4,
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(transactionMock).not.toHaveBeenCalled();
    });

    it('commits attendance update and audit log inside the same transaction for assigned faculty', async () => {
      const txMock = {
        attendanceSummary: {
          findUnique: jest.fn().mockResolvedValue({
            total: 30,
            present: 25,
            absent: 5,
          }),
          upsert: jest.fn().mockResolvedValue({
            id: 'att-1',
            total: 31,
            present: 26,
            absent: 5,
            verified: true,
          }),
        },
        auditLog: {
          create: jest.fn().mockResolvedValue({ id: 'aud-1' }),
        },
        outboxEvent: {
          create: jest.fn().mockResolvedValue({ id: 'out-1' }),
        },
      };

      const prisma = {
        studentProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'stu-1',
            rollNumber: '2025CSE001',
            section: 'CSE-XX',
          }),
        },
        facultyProfile: {
          findUnique: jest.fn().mockResolvedValue({ id: 'fac-1' }),
        },
        subject: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ id: 'sub-1', code: '25CS301' }),
        },
        facultyAssignment: {
          findUnique: jest.fn().mockResolvedValue({ id: 'assign-1' }),
        },
        $transaction: jest
          .fn()
          .mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
            cb(txMock),
          ),
      } as unknown as PrismaService;

      const service = new FacultyService(prisma);
      const result = await service.updateAttendance(
        'fac-user-1',
        {
          studentRollNumber: '2025CSE001',
          subjectCode: '25CS301',
          total: 31,
          present: 26,
          absent: 5,
        },
        '127.0.0.1',
      );

      expect(result.present).toBe(26);
      expect(txMock.attendanceSummary.upsert).toHaveBeenCalledTimes(1);
      expect(txMock.auditLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            actorUserId: 'fac-user-1',
            action: 'FACULTY_ATTENDANCE_UPDATE',
            resource: 'AttendanceSummary',
            resourceId: 'att-1',
          }),
        }),
      );
    });

    it('rejects marks update when obtained > max', async () => {
      const prisma = {} as unknown as PrismaService;
      const service = new FacultyService(prisma);

      await expect(
        service.updateMarks('fac-1', {
          studentRollNumber: '2025CSE001',
          subjectCode: '25CS301',
          semester: 'Semester III',
          obtained: 16,
          max: 15,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
