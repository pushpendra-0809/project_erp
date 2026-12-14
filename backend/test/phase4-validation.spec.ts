import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { GetAuditLogsQueryDto } from '../src/admin/dto/get-audit-logs-query.dto';
import { ListFacultyAssignmentsQueryDto } from '../src/admin/dto/list-faculty-assignments-query.dto';
import { ListUsersQueryDto } from '../src/admin/dto/list-users-query.dto';
import { SaveSessionAttendanceDto } from '../src/faculty/dto/save-session-attendance.dto';
import { UpdateAttendanceDto } from '../src/faculty/dto/update-attendance.dto';
import { UpdateMarksDto } from '../src/faculty/dto/update-marks.dto';
import { FacultyService } from '../src/faculty/faculty.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Phase 4: Input Validation, Authoritative Marks & Attendance Constraints', () => {
  describe('DTO validation rules', () => {
    it('rejects negative values and non-integers in UpdateAttendanceDto and UpdateMarksDto', async () => {
      const badAttendance = plainToInstance(UpdateAttendanceDto, {
        studentRollNumber: '2025CSE001',
        subjectCode: '25CS301',
        total: -1,
        present: -1,
        absent: 0,
      });
      const attErrors = await validate(badAttendance);
      expect(attErrors.map((e) => e.property)).toEqual(
        expect.arrayContaining(['total', 'present']),
      );

      const badMarks = plainToInstance(UpdateMarksDto, {
        studentRollNumber: '2025CSE001',
        subjectCode: '25CS301',
        semester: 'Semester III',
        obtained: -5,
        max: 0,
      });
      const marksErrors = await validate(badMarks);
      expect(marksErrors.map((e) => e.property)).toEqual(
        expect.arrayContaining(['obtained', 'max']),
      );
    });

    it('requires valid YYYY-MM-DD date and non-empty timeSlot on SaveSessionAttendanceDto', async () => {
      const missingDateTime = plainToInstance(SaveSessionAttendanceDto, {
        section: 'CSE-XX',
        subjectCode: '25CS301',
        records: [{ studentRollNumber: '2025CSE001', status: 'PRESENT' }],
      });
      const missingErrors = await validate(missingDateTime);
      expect(missingErrors.map((e) => e.property)).toEqual(
        expect.arrayContaining(['date', 'timeSlot']),
      );

      const badFormat = plainToInstance(SaveSessionAttendanceDto, {
        section: 'CSE-XX',
        subjectCode: '25CS301',
        date: '14-12-2026',
        timeSlot: '  ',
        records: [{ studentRollNumber: '2025CSE001', status: 'PRESENT' }],
      });
      const formatErrors = await validate(badFormat);
      expect(formatErrors.map((e) => e.property)).toEqual(
        expect.arrayContaining(['date', 'timeSlot']),
      );
    });

    it('rejects invalid pagination inputs on GetAuditLogsQueryDto, ListUsersQueryDto, and ListFacultyAssignmentsQueryDto', async () => {
      const badAudit = plainToInstance(GetAuditLogsQueryDto, {
        limit: '-10',
        page: '0',
      });
      const auditErrors = await validate(badAudit);
      expect(auditErrors.map((e) => e.property)).toEqual(
        expect.arrayContaining(['limit', 'page']),
      );

      const overLimitAudit = plainToInstance(GetAuditLogsQueryDto, {
        limit: '500',
      });
      expect((await validate(overLimitAudit)).map((e) => e.property)).toContain(
        'limit',
      );

      const nonNumericUsers = plainToInstance(ListUsersQueryDto, {
        limit: 'abc',
        page: '1.5',
      });
      const userErrors = await validate(nonNumericUsers);
      expect(userErrors.map((e) => e.property)).toEqual(
        expect.arrayContaining(['limit', 'page']),
      );

      const emptySection = plainToInstance(ListFacultyAssignmentsQueryDto, {
        section: '   ',
      });
      expect((await validate(emptySection)).map((e) => e.property)).toContain(
        'section',
      );
    });
  });

  describe('FacultyService authoritative marks & duplicate attendance rules', () => {
    it('ignores client-supplied max and rejects obtained > authoritative DB max', async () => {
      const updateMock = jest.fn();
      const txMock = {
        semesterResult: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'sem-3',
            isCurrent: true,
            maxMarksPerSubject: 15,
            subjects: [{ id: 'sub-res-1', code: '25CS301', max: 15, obtained: 12 }],
          }),
        },
        subjectResult: { update: updateMock, create: jest.fn() },
        auditLog: { create: jest.fn() },
        outboxEvent: { create: jest.fn() },
      };

      const prisma = {
        studentProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'stu-1',
            rollNumber: '2025CSE001',
            section: 'CSE-XX',
          }),
        },
        facultyProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'fac-1' }) },
        subject: {
          findUnique: jest.fn().mockResolvedValue({ id: 'sub-1', code: '25CS301', name: 'OOP' }),
        },
        facultyAssignment: {
          findUnique: jest.fn().mockResolvedValue({ id: 'assign-1' }),
        },
        $transaction: jest
          .fn()
          .mockImplementation(async (cb: (tx: typeof txMock) => unknown) => cb(txMock)),
      } as unknown as PrismaService;

      const service = new FacultyService(prisma);

      // Client tries to inflate max=100 to enter obtained=25 -> rejected against DB max=15
      await expect(
        service.updateMarks('fac-user-1', {
          studentRollNumber: '2025CSE001',
          subjectCode: '25CS301',
          semester: 'Semester III',
          obtained: 25,
          max: 100,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(updateMock).not.toHaveBeenCalled();

      // Client sends obtained=14 with tampered max=999 -> DB still writes authoritative max=15
      updateMock.mockResolvedValue({ id: 'sub-res-1', obtained: 14, max: 15 });
      await service.updateMarks('fac-user-1', {
        studentRollNumber: '2025CSE001',
        subjectCode: '25CS301',
        semester: 'Semester III',
        obtained: 14,
        max: 999,
      });
      expect(updateMock).toHaveBeenCalledWith({
        where: { id: 'sub-res-1' },
        data: { obtained: 14, max: 15 },
      });
    });

    it('rejects impossible calendar dates and duplicate student roll numbers in session attendance', async () => {
      const prisma = {} as unknown as PrismaService;
      const service = new FacultyService(prisma);

      await expect(
        service.saveSessionAttendance('fac-1', {
          section: 'CSE-XX',
          subjectCode: '25CS301',
          date: '2026-02-31',
          timeSlot: 'P1 • 08.50-09.40',
          records: [{ studentRollNumber: '2025CSE001', status: 'PRESENT' }],
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.saveSessionAttendance('fac-1', {
          section: 'CSE-XX',
          subjectCode: '25CS301',
          date: '2026-12-14',
          timeSlot: 'P1 • 08.50-09.40',
          records: [
            { studentRollNumber: '2025CSE001', status: 'PRESENT' },
            { studentRollNumber: '2025CSE001', status: 'PRESENT' },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('maps Prisma P2002 unique violation on AttendanceSession to ConflictException', async () => {
      const p2002 = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on AttendanceSession',
        { code: 'P2002', clientVersion: '6.19.3' },
      );

      const prisma = {
        facultyProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'fac-1' }) },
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
        $transaction: jest.fn().mockRejectedValue(p2002),
      } as unknown as PrismaService;

      const service = new FacultyService(prisma);
      await expect(
        service.saveSessionAttendance('fac-1', {
          section: 'CSE-XX',
          subjectCode: '25CS301',
          date: '2026-12-14',
          timeSlot: 'P1 • 08.50-09.40',
          records: [{ studentRollNumber: '2025CSE001', status: 'PRESENT' }],
        }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
