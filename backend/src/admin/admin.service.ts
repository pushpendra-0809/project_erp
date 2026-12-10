import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../redis/cache.service';
import { AssignFacultyDto } from './dto/assign-faculty.dto';
import { UpsertTimetableDto } from './dto/upsert-timetable.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
  ) {}

  async getAuditLogs(limit = 50) {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const logs = await this.prisma.auditLog.findMany({
      take: safeLimit,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: {
          select: { email: true, role: true },
        },
      },
    });

    return { logs };
  }

  async assignFaculty(
    adminUserId: string,
    dto: AssignFacultyDto,
    ipAddress?: string,
  ) {
    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { employeeCode: dto.employeeCode },
    });
    if (!faculty) {
      throw new NotFoundException(`Faculty ${dto.employeeCode} not found`);
    }

    const subject = await this.prisma.subject.findUnique({
      where: { code: dto.subjectCode },
    });
    if (!subject) {
      throw new NotFoundException(`Subject ${dto.subjectCode} not found`);
    }

    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.facultyAssignment.upsert({
        where: {
          facultyId_subjectId_section: {
            facultyId: faculty.id,
            subjectId: subject.id,
            section: dto.section,
          },
        },
        update: {},
        create: {
          facultyId: faculty.id,
          subjectId: subject.id,
          section: dto.section,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: adminUserId,
          action: 'ADMIN_FACULTY_ASSIGNMENT_CREATE',
          resource: 'FacultyAssignment',
          resourceId: assignment.id,
          ipAddress,
          metadata: {
            employeeCode: faculty.employeeCode,
            subjectCode: subject.code,
            section: dto.section,
          },
        },
      });

      return assignment;
    });
  }

  async upsertTimetableSlot(
    adminUserId: string,
    dto: UpsertTimetableDto,
    ipAddress?: string,
  ) {
    const subject = await this.prisma.subject.findUnique({
      where: { code: dto.subjectCode },
    });
    if (!subject) {
      throw new NotFoundException(`Subject ${dto.subjectCode} not found`);
    }

    return this.prisma.$transaction(async (tx) => {
      const slot = await tx.timetableSlot.upsert({
        where: {
          section_dayOfWeek_periodNumber: {
            section: dto.section,
            dayOfWeek: dto.dayOfWeek,
            periodNumber: dto.periodNumber,
          },
        },
        update: {
          timeRange: dto.timeRange,
          subjectId: subject.id,
          facultyName: dto.facultyName,
          room: dto.room,
          type: dto.type,
        },
        create: {
          section: dto.section,
          dayOfWeek: dto.dayOfWeek,
          periodNumber: dto.periodNumber,
          timeRange: dto.timeRange,
          subjectId: subject.id,
          facultyName: dto.facultyName,
          room: dto.room,
          type: dto.type,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: adminUserId,
          action: 'ADMIN_TIMETABLE_UPSERT',
          resource: 'TimetableSlot',
          resourceId: slot.id,
          ipAddress,
          metadata: {
            section: dto.section,
            dayOfWeek: dto.dayOfWeek,
            periodNumber: dto.periodNumber,
            subjectCode: subject.code,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'TIMETABLE_UPSERTED',
          payload: {
            section: dto.section,
            dayOfWeek: dto.dayOfWeek,
            periodNumber: dto.periodNumber,
            subjectCode: subject.code,
          },
        },
      });

      return slot;
    }).then(async (slot) => {
      await this.cache.del(`erp:cache:timetable:${dto.section}`);
      return slot;
    });
  }
}
