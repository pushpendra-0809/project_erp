import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import Redis from 'ioredis';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../redis/cache.service';
import { REDIS_CLIENT } from '../redis/redis.module';
import { AssignFacultyDto } from './dto/assign-faculty.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';
import { UpsertTimetableDto } from './dto/upsert-timetable.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    @Inject(REDIS_CLIENT) private readonly redis?: Redis,
  ) {}

  async getAuditLogs(limit = 50, action?: string, resource?: string, page = 1) {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    const safePage = Math.min(Math.max(page, 1), 1000);
    const skip = (safePage - 1) * safeLimit;
    const where: Prisma.AuditLogWhereInput = {};
    if (action?.trim()) {
      where.action = action.trim().slice(0, 64);
    }
    if (resource?.trim()) {
      where.resource = resource.trim().slice(0, 64);
    }

    const logs = await this.prisma.auditLog.findMany({
      where,
      skip,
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

  async listUsers(query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.UserWhereInput = {};
    if (query.role) {
      where.role = query.role;
    }
    if (search) {
      where.OR = [
        { email: { contains: search, mode: 'insensitive' } },
        {
          studentProfile: {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { rollNumber: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
        {
          facultyProfile: {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' } },
              { employeeCode: { contains: search, mode: 'insensitive' } },
            ],
          },
        },
      ];
    }

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          studentProfile: {
            select: { rollNumber: true, fullName: true, section: true },
          },
          facultyProfile: {
            select: { employeeCode: true, fullName: true, department: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { users, total, page, limit };
  }

  async listFacultyAssignments(section?: string) {
    const cleanSection = section?.trim();
    const assignments = await this.prisma.facultyAssignment.findMany({
      where: cleanSection ? { section: cleanSection.slice(0, 32) } : undefined,
      orderBy: [{ section: 'asc' }, { subject: { code: 'asc' } }],
      include: {
        faculty: {
          select: { employeeCode: true, fullName: true, department: true },
        },
        subject: {
          select: { code: true, name: true },
        },
      },
    });

    return {
      assignments: assignments.map((a) => ({
        id: a.id,
        section: a.section,
        employeeCode: a.faculty.employeeCode,
        facultyName: a.faculty.fullName,
        department: a.faculty.department,
        subjectCode: a.subject.code,
        subjectName: a.subject.name,
      })),
    };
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

  async createUser(
    adminUserId: string,
    dto: CreateUserDto,
    ipAddress?: string,
  ) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException(`User ${email} already exists`);
    }

    if (dto.role === Role.STUDENT && !dto.rollNumber) {
      throw new BadRequestException('rollNumber is required for STUDENT users');
    }
    if (dto.role === Role.FACULTY && !dto.employeeCode) {
      throw new BadRequestException(
        'employeeCode is required for FACULTY users',
      );
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email,
            passwordHash,
            role: dto.role,
            isActive: true,
          },
          select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        });

        if (dto.role === Role.STUDENT) {
          await tx.studentProfile.create({
            data: {
              userId: created.id,
              rollNumber: dto.rollNumber!,
              fullName: dto.fullName,
              section: dto.section ?? 'CSE-XX',
              labGroup: dto.labGroup ?? 'G1',
              electiveCode: dto.electiveCode ?? 'CS-E1',
              semester: dto.semester ?? 'III',
              session: dto.session ?? '2026-27',
              timetableEffectiveFrom: '2026-08-01',
              classroom: dto.classroom ?? 'AB-101',
            },
          });
        } else if (dto.role === Role.FACULTY) {
          await tx.facultyProfile.create({
            data: {
              userId: created.id,
              employeeCode: dto.employeeCode!,
              fullName: dto.fullName,
              department: dto.department ?? 'Computer Science & Engineering',
            },
          });
        }

        await tx.auditLog.create({
          data: {
            actorUserId: adminUserId,
            action: 'ADMIN_USER_CREATE',
            resource: 'User',
            resourceId: created.id,
            ipAddress,
            metadata: {
              email: created.email,
              role: created.role,
            },
          },
        });

        return created;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'A user or profile with the provided identifier already exists',
        );
      }
      throw err;
    }
  }

  async updateUserStatus(
    adminUserId: string,
    targetUserId: string,
    dto: UpdateUserStatusDto,
    ipAddress?: string,
  ) {
    if (targetUserId === adminUserId && !dto.isActive) {
      throw new BadRequestException('Cannot deactivate your own admin account');
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, email: true, role: true, isActive: true },
    });
    if (!existing) {
      throw new NotFoundException(`User ${targetUserId} not found`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: targetUserId },
        data: { isActive: dto.isActive },
        select: { id: true, email: true, role: true, isActive: true },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: adminUserId,
          action: 'ADMIN_USER_STATUS_UPDATE',
          resource: 'User',
          resourceId: user.id,
          ipAddress,
          metadata: {
            email: user.email,
            role: user.role,
            previousIsActive: existing.isActive,
            nextIsActive: user.isActive,
          },
        },
      });

      return user;
    });

    if (!dto.isActive && this.redis) {
      const idxKey = `erp:user_sess:${targetUserId}`;
      try {
        const sessionIds = await this.redis.smembers(idxKey);
        if (sessionIds.length > 0) {
          const keysToDelete = sessionIds.flatMap((sid) => [
            `erp:sess:${sid}`,
            `erp:test:sess:${sid}`,
          ]);
          await this.redis.del(...keysToDelete);
        }
        await this.redis.del(idxKey);
      } catch {
        // AuthGuard also enforces User.isActive authoritatively in PostgreSQL.
      }
    }

    return updated;
  }
}
