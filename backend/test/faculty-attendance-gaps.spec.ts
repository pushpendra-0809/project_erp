import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GetAttendanceSessionsQueryDto } from '../src/faculty/dto/get-attendance-sessions-query.dto';
import { SaveSessionAttendanceDto } from '../src/faculty/dto/save-session-attendance.dto';
import { FacultyService } from '../src/faculty/faculty.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { CacheService } from '../src/redis/cache.service';
import { StudentService } from '../src/student/student.service';

describe('Backend Attendance Gap Fixes (Session History & EXEMPT)', () => {
  describe('DTO validation', () => {
    it('accepts PRESENT, ABSENT, and EXEMPT statuses in SaveSessionAttendanceDto', async () => {
      const dto = plainToInstance(SaveSessionAttendanceDto, {
        section: 'CSE-XX',
        subjectCode: '25CS301',
        date: '2026-12-15',
        timeSlot: 'P1 • 08.50-09.40',
        records: [
          { studentRollNumber: '2025CSE001', status: 'PRESENT' },
          { studentRollNumber: '2025CSE002', status: 'ABSENT' },
          { studentRollNumber: '2025CSE003', status: 'EXEMPT' },
        ],
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('rejects unknown status in SaveSessionAttendanceDto', async () => {
      const dto = plainToInstance(SaveSessionAttendanceDto, {
        section: 'CSE-XX',
        subjectCode: '25CS301',
        date: '2026-12-15',
        timeSlot: 'P1 • 08.50-09.40',
        records: [{ studentRollNumber: '2025CSE001', status: 'LATE' }],
      });
      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
    });

    it('validates optional query filters in GetAttendanceSessionsQueryDto', async () => {
      const valid = plainToInstance(GetAttendanceSessionsQueryDto, {
        section: 'CSE-XX',
        subjectCode: '25CS301',
        dateFrom: '2026-12-01',
        dateTo: '2026-12-31',
        page: '1',
        limit: '20',
      });
      expect(await validate(valid)).toHaveLength(0);

      const invalid = plainToInstance(GetAttendanceSessionsQueryDto, {
        date: '15-12-2026',
        limit: '999',
      });
      const errs = await validate(invalid);
      expect(errs.map((e) => e.property)).toEqual(
        expect.arrayContaining(['date', 'limit']),
      );
    });
  });

  describe('FacultyService.getAttendanceSessions', () => {
    it('returns only sessions scoped to the logged-in faculty and applies filters', async () => {
      const findManyMock = jest.fn().mockResolvedValue([
        {
          id: 'sess-1',
          section: 'CSE-XX',
          sessionDate: '2026-12-14',
          timeSlot: 'P8 • 3.40-4.30',
          recordCount: 1,
          createdAt: new Date('2026-12-14T17:58:00.000Z'),
          subject: { code: '25CS301', name: 'OOP Paradigm' },
          records: [
            {
              status: 'EXEMPT',
              student: { rollNumber: '2025CSE001', fullName: 'Demo Student' },
            },
          ],
        },
      ]);

      const prisma = {
        facultyProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'fac-1',
            assignments: [
              {
                section: 'CSE-XX',
                subjectId: 'sub-1',
                subject: { id: 'sub-1', code: '25CS301', name: 'OOP Paradigm' },
              },
            ],
          }),
        },
        attendanceSession: {
          count: jest.fn().mockResolvedValue(1),
          findMany: findManyMock,
        },
      } as unknown as PrismaService;

      const service = new FacultyService(prisma);
      const res = await service.getAttendanceSessions('user-fac-1', {
        section: 'CSE-XX',
        subjectCode: '25CS301',
        dateFrom: '2026-12-01',
        dateTo: '2026-12-31',
      });

      expect(res.total).toBe(1);
      expect(res.sessions[0]).toMatchObject({
        sessionId: 'sess-1',
        section: 'CSE-XX',
        subjectCode: '25CS301',
        date: '2026-12-14',
        timeSlot: 'P8 • 3.40-4.30',
        immutable: true,
        records: [
          {
            studentRollNumber: '2025CSE001',
            studentName: 'Demo Student',
            status: 'EXEMPT',
          },
        ],
      });
      expect(findManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            facultyId: 'fac-1',
            sessionDate: { gte: '2026-12-01', lte: '2026-12-31' },
          }),
          orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
        }),
      );
    });

    it('denies cross-faculty access when requesting an unassigned section/subject', async () => {
      const prisma = {
        facultyProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'fac-2',
            assignments: [
              {
                section: 'CSE-YY',
                subjectId: 'sub-3',
                subject: { id: 'sub-3', code: '25CS303', name: 'ADS' },
              },
            ],
          }),
        },
      } as unknown as PrismaService;

      const service = new FacultyService(prisma);
      await expect(
        service.getAttendanceSessions('user-fac-2', {
          section: 'CSE-XX',
          subjectCode: '25CS301',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('rejects dateFrom > dateTo with BadRequestException', async () => {
      const service = new FacultyService({} as PrismaService);
      await expect(
        service.getAttendanceSessions('user-fac-1', {
          dateFrom: '2026-12-20',
          dateTo: '2026-12-10',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('FacultyService.saveSessionAttendance (EXEMPT & Duplicate Protection)', () => {
    function createMockPrisma(initialSummary: {
      total: number;
      present: number;
      absent: number;
      exempt: number;
    } | null, existingSession = false) {
      const upsertMock = jest.fn(async ({ update, create }) => ({
        total: initialSummary ? update.total : create.total,
        present: initialSummary ? update.present : create.present,
        absent: initialSummary ? update.absent : create.absent,
        exempt: initialSummary ? update.exempt : create.exempt,
      }));
      const createManyRecordsMock = jest.fn().mockResolvedValue({ count: 1 });

      const prisma = {
        facultyProfile: {
          findUnique: jest.fn().mockResolvedValue({ id: 'fac-1' }),
        },
        subject: {
          findUnique: jest.fn().mockResolvedValue({ id: 'sub-1', code: '25CS301' }),
        },
        facultyAssignment: {
          findUnique: jest.fn().mockResolvedValue({ id: 'assign-1' }),
        },
        studentProfile: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'stu-1', rollNumber: '2025CSE001', section: 'CSE-XX' },
          ]),
        },
        $transaction: jest.fn(async (cb) => {
          const tx = {
            $executeRaw: jest.fn().mockResolvedValue(1),
            attendanceSession: {
              findUnique: jest
                .fn()
                .mockResolvedValue(existingSession ? { id: 'existing-sess' } : null),
              create: jest.fn().mockResolvedValue({ id: 'sess-new' }),
            },
            attendanceSummary: {
              findUnique: jest.fn().mockResolvedValue(initialSummary),
              upsert: upsertMock,
            },
            attendanceSessionRecord: {
              createMany: createManyRecordsMock,
            },
            auditLog: { create: jest.fn() },
            outboxEvent: { create: jest.fn() },
          };
          return cb(tx);
        }),
      } as unknown as PrismaService;

      return { prisma, upsertMock, createManyRecordsMock };
    }

    it('persists an all-EXEMPT session without incrementing total, present, or absent', async () => {
      const { prisma, upsertMock, createManyRecordsMock } = createMockPrisma({
        total: 10,
        present: 8,
        absent: 2,
        exempt: 0,
      });
      const service = new FacultyService(prisma);

      const res = await service.saveSessionAttendance('user-fac-1', {
        section: 'CSE-XX',
        subjectCode: '25CS301',
        date: '2026-12-16',
        timeSlot: 'P2 • 09.40-10.30',
        records: [{ studentRollNumber: '2025CSE001', status: 'EXEMPT' }],
      });

      expect(upsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          update: {
            total: 10,
            present: 8,
            absent: 2,
            exempt: 1,
            verified: true,
          },
        }),
      );
      expect(createManyRecordsMock).toHaveBeenCalledWith({
        data: [{ sessionId: 'sess-new', studentId: 'stu-1', status: 'EXEMPT' }],
      });
      expect(res.records[0]).toMatchObject({
        rollNumber: '2025CSE001',
        status: 'EXEMPT',
        total: 10,
        present: 8,
        absent: 2,
        exempt: 1,
      });
    });

    it('rejects duplicate session submissions with ConflictException', async () => {
      const { prisma } = createMockPrisma(null, true);
      const service = new FacultyService(prisma);

      await expect(
        service.saveSessionAttendance('user-fac-1', {
          section: 'CSE-XX',
          subjectCode: '25CS301',
          date: '2026-12-16',
          timeSlot: 'P2 • 09.40-10.30',
          records: [{ studentRollNumber: '2025CSE001', status: 'EXEMPT' }],
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('StudentService attendance percentage excludes EXEMPT', () => {
    it('computes percentage as present / total while surfacing exempt count', async () => {
      const prisma = {
        studentProfile: {
          findUnique: jest.fn().mockResolvedValue({
            rollNumber: '2025CSE001',
            fullName: 'Demo Student',
            section: 'CSE-XX',
            labGroup: 'G1',
            electiveCode: '25VA301',
            semester: 'III',
            session: '2026-27 (ODD)',
            timetableEffectiveFrom: 'Sample',
            classroom: 'AB-101',
            attendanceRecords: [
              {
                total: 10,
                present: 8,
                absent: 2,
                exempt: 3,
                verified: true,
                subject: { code: '25CS301', name: 'OOP Paradigm' },
              },
            ],
            semesterResults: [],
          }),
        },
        timetableSlot: { findMany: jest.fn().mockResolvedValue([]) },
        academicEvent: { findMany: jest.fn().mockResolvedValue([]) },
      } as unknown as PrismaService;

      const cache = {
        getOrSet: jest.fn(async (_k, _ttl, fn) => fn()),
      } as unknown as CacheService;

      const studentService = new StudentService(prisma, cache);
      const dashboard = await studentService.getDashboardForUser('user-stu-1');

      expect(dashboard.attendance.headlinePercentage).toBe(80);
      expect(dashboard.attendance.calculatedSummary.totalLectures).toBe(10);
      expect(dashboard.attendance.subjects[0]).toMatchObject({
        code: '25CS301',
        total: 10,
        present: 8,
        absent: 2,
        exempt: 3,
        percentage: 80,
      });
    });
  });
});
