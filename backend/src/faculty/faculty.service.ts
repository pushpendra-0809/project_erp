import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GetAttendanceSessionsQueryDto } from './dto/get-attendance-sessions-query.dto';
import { SaveSessionAttendanceDto } from './dto/save-session-attendance.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';
import { UpdateMarksDto } from './dto/update-marks.dto';

function isValidIsoCalendarDate(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

@Injectable()
export class FacultyService {
  constructor(private readonly prisma: PrismaService) {}

  async getFacultyDashboard(userId: string) {
    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { email: true, role: true } },
        assignments: {
          include: { subject: true },
          orderBy: [{ section: 'asc' }, { subject: { code: 'asc' } }],
        },
      },
    });

    if (!faculty) {
      throw new NotFoundException('Faculty profile not found');
    }

    return {
      employeeCode: faculty.employeeCode,
      fullName: faculty.fullName,
      email: faculty.user.email,
      department: faculty.department,
      assignments: faculty.assignments.map((a) => ({
        id: a.id,
        section: a.section,
        subjectCode: a.subject.code,
        subjectName: a.subject.name,
      })),
    };
  }

  private async verifyAssignment(
    userId: string,
    section: string,
    subjectCode: string,
  ) {
    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { userId },
    });
    if (!faculty) {
      throw new NotFoundException('Faculty profile not found');
    }

    const subject = await this.prisma.subject.findUnique({
      where: { code: subjectCode },
    });
    if (!subject) {
      throw new NotFoundException(`Subject ${subjectCode} not found`);
    }

    const assignment = await this.prisma.facultyAssignment.findUnique({
      where: {
        facultyId_subjectId_section: {
          facultyId: faculty.id,
          subjectId: subject.id,
          section,
        },
      },
    });

    if (!assignment) {
      throw new ForbiddenException(
        `Faculty is not assigned to ${subjectCode} for section ${section}`,
      );
    }

    return { faculty, subject, assignment };
  }

  async getAssignedStudents(
    userId: string,
    section: string,
    subjectCode: string,
  ) {
    const { subject } = await this.verifyAssignment(
      userId,
      section,
      subjectCode,
    );

    const students = await this.prisma.studentProfile.findMany({
      where: { section },
      include: {
        attendanceRecords: {
          where: { subjectId: subject.id },
        },
        semesterResults: {
          where: { isCurrent: true },
          include: {
            subjects: { where: { code: subjectCode } },
          },
        },
      },
      orderBy: { rollNumber: 'asc' },
    });

    return {
      section,
      subjectCode: subject.code,
      subjectName: subject.name,
      students: students.map((s) => ({
        rollNumber: s.rollNumber,
        fullName: s.fullName,
        attendance: s.attendanceRecords[0] ?? null,
        currentMarks: s.semesterResults[0]?.subjects[0] ?? null,
      })),
    };
  }

  async updateAttendance(
    userId: string,
    dto: UpdateAttendanceDto,
    ipAddress?: string,
  ) {
    if (dto.present + dto.absent !== dto.total) {
      throw new BadRequestException(
        'present + absent must equal total lectures',
      );
    }

    const student = await this.prisma.studentProfile.findUnique({
      where: { rollNumber: dto.studentRollNumber },
    });
    if (!student) {
      throw new NotFoundException(
        `Student ${dto.studentRollNumber} not found`,
      );
    }

    const { subject } = await this.verifyAssignment(
      userId,
      student.section,
      dto.subjectCode,
    );

    // Business change and audit record are committed in the same DB transaction.
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.attendanceSummary.findUnique({
        where: {
          studentId_subjectId: {
            studentId: student.id,
            subjectId: subject.id,
          },
        },
      });

      const updated = await tx.attendanceSummary.upsert({
        where: {
          studentId_subjectId: {
            studentId: student.id,
            subjectId: subject.id,
          },
        },
        update: {
          total: dto.total,
          present: dto.present,
          absent: dto.absent,
          verified: true,
        },
        create: {
          studentId: student.id,
          subjectId: subject.id,
          total: dto.total,
          present: dto.present,
          absent: dto.absent,
          verified: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'FACULTY_ATTENDANCE_UPDATE',
          resource: 'AttendanceSummary',
          resourceId: updated.id,
          ipAddress,
          metadata: {
            studentRollNumber: student.rollNumber,
            section: student.section,
            subjectCode: subject.code,
            previous: existing
              ? {
                  total: existing.total,
                  present: existing.present,
                  absent: existing.absent,
                }
              : null,
            next: {
              total: updated.total,
              present: updated.present,
              absent: updated.absent,
            },
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'ATTENDANCE_UPDATED',
          payload: {
            studentRollNumber: student.rollNumber,
            section: student.section,
            subjectCode: subject.code,
            total: updated.total,
            present: updated.present,
            absent: updated.absent,
          },
        },
      });

      return updated;
    });
  }

  async updateMarks(
    userId: string,
    dto: UpdateMarksDto,
    ipAddress?: string,
  ) {
    if (dto.obtained < 0) {
      throw new BadRequestException('obtained marks cannot be negative');
    }
    if (dto.max !== undefined && dto.obtained > dto.max) {
      throw new BadRequestException('obtained marks cannot exceed max marks');
    }

    const student = await this.prisma.studentProfile.findUnique({
      where: { rollNumber: dto.studentRollNumber },
    });
    if (!student) {
      throw new NotFoundException(
        `Student ${dto.studentRollNumber} not found`,
      );
    }

    const { subject } = await this.verifyAssignment(
      userId,
      student.section,
      dto.subjectCode,
    );

    return this.prisma.$transaction(async (tx) => {
      const semesterResult = await tx.semesterResult.findUnique({
        where: {
          studentId_semester: {
            studentId: student.id,
            semester: dto.semester,
          },
        },
        include: { subjects: true },
      });

      if (!semesterResult) {
        throw new NotFoundException(
          `Semester result (${dto.semester}) not found for ${dto.studentRollNumber}`,
        );
      }

      if (!semesterResult.isCurrent) {
        throw new BadRequestException(
          `Cannot modify marks for completed semester (${dto.semester})`,
        );
      }

      const existingSubjectResult = semesterResult.subjects.find(
        (s) => s.code === subject.code,
      );

      // Always derive maximum marks from authoritative DB records; never trust client-supplied max.
      const authoritativeMax =
        existingSubjectResult?.max ?? semesterResult.maxMarksPerSubject;
      if (!authoritativeMax || authoritativeMax <= 0) {
        throw new BadRequestException(
          'Authoritative maximum marks are not configured for this assessment',
        );
      }

      if (dto.obtained > authoritativeMax) {
        throw new BadRequestException(
          `obtained marks cannot exceed authoritative max marks (${authoritativeMax})`,
        );
      }

      const saved = existingSubjectResult
        ? await tx.subjectResult.update({
            where: { id: existingSubjectResult.id },
            data: { obtained: dto.obtained, max: authoritativeMax },
          })
        : await tx.subjectResult.create({
            data: {
              semesterResultId: semesterResult.id,
              code: subject.code,
              name: subject.name,
              obtained: dto.obtained,
              max: authoritativeMax,
            },
          });

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'FACULTY_MARKS_UPDATE',
          resource: 'SubjectResult',
          resourceId: saved.id,
          ipAddress,
          metadata: {
            studentRollNumber: student.rollNumber,
            section: student.section,
            semester: dto.semester,
            subjectCode: subject.code,
            previousObtained: existingSubjectResult?.obtained ?? null,
            nextObtained: saved.obtained,
            max: authoritativeMax,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'MARKS_UPDATED',
          payload: {
            studentRollNumber: student.rollNumber,
            section: student.section,
            semester: dto.semester,
            subjectCode: subject.code,
            obtained: saved.obtained,
            max: authoritativeMax,
          },
        },
      });

      return saved;
    });
  }

  async getFacultyTimetable(userId: string) {
    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { userId },
      include: {
        assignments: {
          include: { subject: true },
        },
      },
    });
    if (!faculty) {
      throw new NotFoundException('Faculty profile not found');
    }

    if (faculty.assignments.length === 0) {
      return { scheduleByDay: {} };
    }

    const slots = await this.prisma.timetableSlot.findMany({
      where: {
        OR: faculty.assignments.map((a) => ({
          section: a.section,
          subjectId: a.subjectId,
        })),
      },
      include: { subject: true },
      orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
    });

    const scheduleByDay: Record<
      string,
      Array<{
        period: number;
        time: string;
        code: string;
        subject: string;
        section: string;
        room: string;
        type: string;
      }>
    > = {};

    for (const slot of slots) {
      if (!scheduleByDay[slot.dayOfWeek]) {
        scheduleByDay[slot.dayOfWeek] = [];
      }
      scheduleByDay[slot.dayOfWeek].push({
        period: slot.periodNumber,
        time: slot.timeRange,
        code: slot.subject.code,
        subject: slot.subject.name,
        section: slot.section,
        room: slot.room,
        type: slot.type,
      });
    }

    return { scheduleByDay };
  }

  async getCalendarEvents() {
    const events = await this.prisma.academicEvent.findMany({
      where: { status: 'PUBLISHED' },
      orderBy: { eventDate: 'asc' },
    });
    return { events };
  }

  async getAttendanceSessions(
    userId: string,
    query: GetAttendanceSessionsQueryDto,
  ) {
    if (query.date && !isValidIsoCalendarDate(query.date)) {
      throw new BadRequestException('Invalid date; expected YYYY-MM-DD');
    }
    if (query.dateFrom && !isValidIsoCalendarDate(query.dateFrom)) {
      throw new BadRequestException('Invalid dateFrom; expected YYYY-MM-DD');
    }
    if (query.dateTo && !isValidIsoCalendarDate(query.dateTo)) {
      throw new BadRequestException('Invalid dateTo; expected YYYY-MM-DD');
    }
    if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo) {
      throw new BadRequestException('dateFrom cannot be after dateTo');
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 50;

    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { userId },
      include: {
        assignments: {
          include: { subject: { select: { id: true, code: true, name: true } } },
        },
      },
    });
    if (!faculty) {
      throw new NotFoundException('Faculty profile not found');
    }

    if (query.section && query.subjectCode) {
      const hasAssignment = faculty.assignments.some(
        (a) =>
          a.section === query.section && a.subject.code === query.subjectCode,
      );
      if (!hasAssignment) {
        throw new ForbiddenException(
          `Faculty is not assigned to ${query.subjectCode} for section ${query.section}`,
        );
      }
    }

    const matchingAssignments = faculty.assignments.filter((a) => {
      if (query.section && a.section !== query.section) return false;
      if (query.subjectCode && a.subject.code !== query.subjectCode) return false;
      return true;
    });

    if (matchingAssignments.length === 0) {
      return { sessions: [], total: 0, page, limit };
    }

    const sessionDateFilter: Prisma.StringFilter | string | undefined =
      query.date
        ? query.date
        : query.dateFrom || query.dateTo
          ? {
              ...(query.dateFrom ? { gte: query.dateFrom } : {}),
              ...(query.dateTo ? { lte: query.dateTo } : {}),
            }
          : undefined;

    const where: Prisma.AttendanceSessionWhereInput = {
      facultyId: faculty.id,
      OR: matchingAssignments.map((a) => ({
        section: a.section,
        subjectId: a.subjectId,
      })),
      ...(sessionDateFilter ? { sessionDate: sessionDateFilter } : {}),
    };

    const [total, rows] = await Promise.all([
      this.prisma.attendanceSession.count({ where }),
      this.prisma.attendanceSession.findMany({
        where,
        include: {
          subject: { select: { code: true, name: true } },
          records: {
            include: {
              student: { select: { rollNumber: true, fullName: true } },
            },
            orderBy: { student: { rollNumber: 'asc' } },
          },
        },
        orderBy: [{ sessionDate: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      sessions: rows.map((s) => ({
        sessionId: s.id,
        section: s.section,
        subjectCode: s.subject.code,
        subjectName: s.subject.name,
        date: s.sessionDate,
        timeSlot: s.timeSlot,
        recordCount: s.recordCount,
        immutable: true,
        createdAt: s.createdAt.toISOString(),
        records: s.records.map((r) => ({
          studentRollNumber: r.student.rollNumber,
          studentName: r.student.fullName,
          status: r.status,
        })),
      })),
      total,
      page,
      limit,
    };
  }

  async saveSessionAttendance(
    userId: string,
    dto: SaveSessionAttendanceDto,
    ipAddress?: string,
  ) {
    if (!isValidIsoCalendarDate(dto.date)) {
      throw new BadRequestException('Invalid calendar date; expected YYYY-MM-DD');
    }

    const rollNumbers = dto.records.map((r) => r.studentRollNumber);
    const uniqueRolls = new Set(rollNumbers);
    if (uniqueRolls.size !== rollNumbers.length) {
      throw new BadRequestException(
        'Duplicate student roll numbers are not allowed in a single session submission',
      );
    }

    const { faculty, subject } = await this.verifyAssignment(
      userId,
      dto.section,
      dto.subjectCode,
    );

    const students = await this.prisma.studentProfile.findMany({
      where: {
        rollNumber: { in: rollNumbers },
        section: dto.section,
      },
    });
    const studentByRoll = new Map(students.map((s) => [s.rollNumber, s]));
    if (studentByRoll.size !== uniqueRolls.size) {
      throw new ForbiddenException(
        'One or more students do not belong to the assigned section',
      );
    }

    const sessionKey = `${dto.section}:${subject.code}:${dto.date}:${dto.timeSlot}`;

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Serialize concurrent submissions and enforce DB unique constraint on (section, subjectId, sessionDate, timeSlot).
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${sessionKey}))`;

        const existingSession = await tx.attendanceSession.findUnique({
          where: {
            section_subjectId_sessionDate_timeSlot: {
              section: dto.section,
              subjectId: subject.id,
              sessionDate: dto.date,
              timeSlot: dto.timeSlot,
            },
          },
          select: { id: true },
        });
        if (existingSession) {
          throw new ConflictException(
            `Attendance for ${dto.section} ${subject.code} (${dto.date} ${dto.timeSlot}) has already been recorded`,
          );
        }

        const sessionRecord = await tx.attendanceSession.create({
          data: {
            section: dto.section,
            subjectId: subject.id,
            facultyId: faculty.id,
            sessionDate: dto.date,
            timeSlot: dto.timeSlot,
            recordCount: dto.records.length,
          },
        });

        const updatedRecords = [];
        const sessionRecordRows: Array<{
          sessionId: string;
          studentId: string;
          status: 'PRESENT' | 'ABSENT' | 'EXEMPT';
        }> = [];

        for (const rec of dto.records) {
          const student = studentByRoll.get(rec.studentRollNumber)!;
          const existing = await tx.attendanceSummary.findUnique({
            where: {
              studentId_subjectId: {
                studentId: student.id,
                subjectId: subject.id,
              },
            },
          });
          const isPresent = rec.status === 'PRESENT' ? 1 : 0;
          const isAbsent = rec.status === 'ABSENT' ? 1 : 0;
          const isExempt = rec.status === 'EXEMPT' ? 1 : 0;
          const total = (existing?.total ?? 0) + isPresent + isAbsent;
          const present = (existing?.present ?? 0) + isPresent;
          const absent = (existing?.absent ?? 0) + isAbsent;
          const exempt = (existing?.exempt ?? 0) + isExempt;

          const saved = await tx.attendanceSummary.upsert({
            where: {
              studentId_subjectId: {
                studentId: student.id,
                subjectId: subject.id,
              },
            },
            update: { total, present, absent, exempt, verified: true },
            create: {
              studentId: student.id,
              subjectId: subject.id,
              total,
              present,
              absent,
              exempt,
              verified: true,
            },
          });
          sessionRecordRows.push({
            sessionId: sessionRecord.id,
            studentId: student.id,
            status: rec.status,
          });
          updatedRecords.push({
            rollNumber: student.rollNumber,
            status: rec.status,
            total: saved.total,
            present: saved.present,
            absent: saved.absent,
            exempt: saved.exempt,
          });
        }

        await tx.attendanceSessionRecord.createMany({
          data: sessionRecordRows,
        });

        await tx.auditLog.create({
          data: {
            actorUserId: userId,
            action: 'FACULTY_SESSION_ATTENDANCE_SAVE',
            resource: 'AttendanceSession',
            resourceId: sessionRecord.id,
            ipAddress,
            metadata: {
              section: dto.section,
              subjectCode: subject.code,
              date: dto.date,
              timeSlot: dto.timeSlot,
              sessionKey,
              count: updatedRecords.length,
            },
          },
        });

        await tx.outboxEvent.create({
          data: {
            eventType: 'ATTENDANCE_SESSION_SAVED',
            payload: {
              sessionId: sessionRecord.id,
              section: dto.section,
              subjectCode: subject.code,
              date: dto.date,
              timeSlot: dto.timeSlot,
              count: updatedRecords.length,
            },
          },
        });

        return {
          sessionId: sessionRecord.id,
          section: dto.section,
          subjectCode: subject.code,
          updatedCount: updatedRecords.length,
          records: updatedRecords,
        };
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          `Attendance for ${dto.section} ${subject.code} (${dto.date} ${dto.timeSlot}) has already been recorded`,
        );
      }
      throw err;
    }
  }
}
