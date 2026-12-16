import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import Redis from 'ioredis';
import { SessionUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../redis/cache.service';
import { REDIS_CLIENT } from '../redis/redis.module';
import {
  buildFacultyScopeWhere,
  buildStudentScopeWhere,
  isDepartmentInScope,
  isSectionInDepartmentScope,
  isValidDepartmentScope,
  normalizeDepartmentToken,
  requireDepartmentScope,
} from './department-scope.util';
import { AssignFacultyDto } from './dto/assign-faculty.dto';
import {
  CreateCalendarEventDto,
  ListCalendarEventsQueryDto,
  UpdateCalendarEventDto,
} from './dto/calendar-event.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { ListAttendanceQueryDto } from './dto/list-attendance-query.dto';
import { ListFacultyQueryDto } from './dto/list-faculty-query.dto';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';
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
          departmentScope: true,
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

  async listFacultyAssignments(section?: string, actor?: SessionUser) {
    const scope = requireDepartmentScope(actor);
    const cleanSection = section?.trim();
    if (scope && cleanSection && !isSectionInDepartmentScope(cleanSection, scope)) {
      throw new ForbiddenException(
        `Section ${cleanSection} is outside your ${scope} department scope`,
      );
    }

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

    const scopedAssignments = scope
      ? assignments.filter(
          (a) =>
            isSectionInDepartmentScope(a.section, scope) &&
            isDepartmentInScope(a.faculty.department, scope),
        )
      : assignments;

    return {
      assignments: scopedAssignments.map((a) => ({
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
    actorOrAdminUserId: SessionUser | string,
    dto: AssignFacultyDto,
    ipAddress?: string,
  ) {
    const actor =
      typeof actorOrAdminUserId === 'string' ? undefined : actorOrAdminUserId;
    const adminUserId =
      typeof actorOrAdminUserId === 'string'
        ? actorOrAdminUserId
        : actorOrAdminUserId.userId;
    const scope = requireDepartmentScope(actor);

    if (scope && !isSectionInDepartmentScope(dto.section, scope)) {
      throw new ForbiddenException(
        `Section ${dto.section} is outside your ${scope} department scope`,
      );
    }

    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { employeeCode: dto.employeeCode },
    });
    if (!faculty) {
      throw new NotFoundException(`Faculty ${dto.employeeCode} not found`);
    }

    if (scope && !isDepartmentInScope(faculty.department, scope)) {
      throw new ForbiddenException(
        `Faculty ${dto.employeeCode} (${faculty.department}) is outside your ${scope} department scope`,
      );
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
    actorOrAdminUserId: SessionUser | string,
    dto: UpsertTimetableDto,
    ipAddress?: string,
  ) {
    const actor =
      typeof actorOrAdminUserId === 'string' ? undefined : actorOrAdminUserId;
    const adminUserId =
      typeof actorOrAdminUserId === 'string'
        ? actorOrAdminUserId
        : actorOrAdminUserId.userId;
    const scope = requireDepartmentScope(actor);

    if (scope && !isSectionInDepartmentScope(dto.section, scope)) {
      throw new ForbiddenException(
        `Section ${dto.section} is outside your ${scope} department scope`,
      );
    }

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
    actorOrAdminUserId: SessionUser | string,
    dto: CreateUserDto,
    ipAddress?: string,
  ) {
    const actor =
      typeof actorOrAdminUserId === 'string' ? undefined : actorOrAdminUserId;
    const adminUserId =
      typeof actorOrAdminUserId === 'string'
        ? actorOrAdminUserId
        : actorOrAdminUserId.userId;

    if (actor && actor.role === Role.DEPARTMENT_ADMIN) {
      throw new ForbiddenException(
        'Department administrators cannot provision or elevate user accounts',
      );
    }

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
    const departmentScope =
      dto.role === Role.DEPARTMENT_ADMIN
        ? normalizeDepartmentToken(dto.departmentScope)
        : null;
    if (
      dto.role === Role.DEPARTMENT_ADMIN &&
      (!departmentScope || !isValidDepartmentScope(departmentScope))
    ) {
      throw new BadRequestException(
        'Valid departmentScope (2-32 alphanumeric/underscore/hyphen chars) is required for DEPARTMENT_ADMIN users',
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
            departmentScope,
            isActive: true,
          },
          select: {
            id: true,
            email: true,
            role: true,
            departmentScope: true,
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
              departmentScope: created.departmentScope,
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
    actorOrAdminUserId: SessionUser | string,
    targetUserId: string,
    dto: UpdateUserStatusDto,
    ipAddress?: string,
  ) {
    const actor =
      typeof actorOrAdminUserId === 'string' ? undefined : actorOrAdminUserId;
    const adminUserId =
      typeof actorOrAdminUserId === 'string'
        ? actorOrAdminUserId
        : actorOrAdminUserId.userId;

    if (actor && actor.role === Role.DEPARTMENT_ADMIN) {
      throw new ForbiddenException(
        'Department administrators cannot modify user account status',
      );
    }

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

    if (
      existing.role === Role.SUPER_ADMIN &&
      existing.isActive &&
      !dto.isActive
    ) {
      const activeSuperAdmins = await this.prisma.user.count({
        where: { role: Role.SUPER_ADMIN, isActive: true },
      });
      if (activeSuperAdmins <= 1) {
        throw new BadRequestException(
          'Cannot deactivate the last active Super Admin account',
        );
      }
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

  private validateDateRange(
    startDate?: string,
    endDate?: string,
    maxDays = 366,
  ): { start?: Date; end?: Date } {
    const start = startDate ? new Date(startDate) : undefined;
    const end = endDate ? new Date(endDate) : undefined;
    if (start && Number.isNaN(start.getTime())) {
      throw new BadRequestException('Invalid startDate');
    }
    if (end && Number.isNaN(end.getTime())) {
      throw new BadRequestException('Invalid endDate');
    }
    if (start && end) {
      if (end < start) {
        throw new BadRequestException('endDate must not be earlier than startDate');
      }
      const diffDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays > maxDays) {
        throw new BadRequestException(
          `Date range must not exceed ${maxDays} days`,
        );
      }
    }
    return { start, end };
  }

  async getDashboard(actor?: SessionUser) {
    const scope = requireDepartmentScope(actor);
    const studentScopeWhere: Prisma.StudentProfileWhereInput = scope
      ? buildStudentScopeWhere(scope)
      : {};
    const facultyScopeWhere: Prisma.FacultyProfileWhereInput = scope
      ? buildFacultyScopeWhere(scope)
      : {};
    const attendanceWhere: Prisma.AttendanceSummaryWhereInput = scope
      ? { student: buildStudentScopeWhere(scope) }
      : {};
    const auditWhere: Prisma.AuditLogWhereInput =
      scope && actor ? { actorUserId: actor.userId } : {};

    const [
      totalStudents,
      activeStudents,
      inactiveStudents,
      totalFaculty,
      departmentGroups,
      attendanceAgg,
      recentActivity,
    ] = await Promise.all([
      this.prisma.studentProfile.count({ where: studentScopeWhere }),
      this.prisma.studentProfile.count({
        where: { ...studentScopeWhere, user: { isActive: true } },
      }),
      this.prisma.studentProfile.count({
        where: { ...studentScopeWhere, user: { isActive: false } },
      }),
      this.prisma.facultyProfile.count({ where: facultyScopeWhere }),
      scope
        ? Promise.resolve([{ department: scope }])
        : this.prisma.facultyProfile.groupBy({ by: ['department'] }),
      this.prisma.attendanceSummary.aggregate({
        where: attendanceWhere,
        _sum: { present: true, absent: true, total: true },
        _count: { _all: true },
      }),
      this.prisma.auditLog.findMany({
        where: auditWhere,
        take: 10,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          action: true,
          resource: true,
          resourceId: true,
          createdAt: true,
          actor: { select: { email: true, role: true } },
        },
      }),
    ]);

    const totalPresent = attendanceAgg._sum.present ?? 0;
    const totalAbsent = attendanceAgg._sum.absent ?? 0;
    const totalConducted = attendanceAgg._sum.total ?? 0;

    return {
      scope: scope ?? 'ALL',
      summary: {
        totalStudents,
        activeStudents,
        inactiveStudents,
        totalFaculty,
        totalDepartments: departmentGroups.length,
      },
      attendanceOverview: {
        totalRecords: attendanceAgg._count._all,
        totalPresent,
        totalAbsent,
        totalConducted,
        averagePercentage:
          totalConducted > 0
            ? Number(((totalPresent / totalConducted) * 100).toFixed(2))
            : 0,
      },
      recentActivity,
    };
  }

  async listStudents(query: ListStudentsQueryDto, actor?: SessionUser) {
    const scope = requireDepartmentScope(actor);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    if (scope && query.department?.trim()) {
      const requestedDept = normalizeDepartmentToken(query.department);
      if (requestedDept !== scope) {
        throw new ForbiddenException(
          `Department ${requestedDept} is outside your ${scope} department scope`,
        );
      }
    }
    if (
      scope &&
      query.section?.trim() &&
      !isSectionInDepartmentScope(query.section, scope)
    ) {
      throw new ForbiddenException(
        `Section ${query.section} is outside your ${scope} department scope`,
      );
    }

    const andFilters: Prisma.StudentProfileWhereInput[] = [];
    if (scope) {
      andFilters.push(buildStudentScopeWhere(scope));
    } else if (query.department?.trim()) {
      andFilters.push(buildStudentScopeWhere(query.department));
    }

    if (query.section?.trim()) {
      andFilters.push({
        section: { equals: query.section.trim(), mode: 'insensitive' },
      });
    }

    if (query.status === 'ACTIVE') {
      andFilters.push({ user: { isActive: true } });
    } else if (query.status === 'INACTIVE') {
      andFilters.push({ user: { isActive: false } });
    }

    const search = query.search?.trim();
    if (search) {
      andFilters.push({
        OR: [
          { rollNumber: { contains: search, mode: 'insensitive' } },
          { fullName: { contains: search, mode: 'insensitive' } },
          { section: { contains: search, mode: 'insensitive' } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
        ],
      });
    }

    const where: Prisma.StudentProfileWhereInput =
      andFilters.length > 0 ? { AND: andFilters } : {};

    const [data, total] = await Promise.all([
      this.prisma.studentProfile.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ section: 'asc' }, { rollNumber: 'asc' }],
        select: {
          id: true,
          rollNumber: true,
          fullName: true,
          section: true,
          labGroup: true,
          electiveCode: true,
          semester: true,
          session: true,
          classroom: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              isActive: true,
            },
          },
        },
      }),
      this.prisma.studentProfile.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async listFaculty(query: ListFacultyQueryDto, actor?: SessionUser) {
    const scope = requireDepartmentScope(actor);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    if (
      scope &&
      query.department?.trim() &&
      !isDepartmentInScope(query.department, scope)
    ) {
      throw new ForbiddenException(
        `Department ${query.department} is outside your ${scope} department scope`,
      );
    }

    const andFilters: Prisma.FacultyProfileWhereInput[] = [];
    if (scope) {
      andFilters.push(buildFacultyScopeWhere(scope));
    } else if (query.department?.trim()) {
      andFilters.push(buildFacultyScopeWhere(query.department));
    }

    if (query.status === 'ACTIVE') {
      andFilters.push({ user: { isActive: true } });
    } else if (query.status === 'INACTIVE') {
      andFilters.push({ user: { isActive: false } });
    }

    const search = query.search?.trim();
    if (search) {
      andFilters.push({
        OR: [
          { employeeCode: { contains: search, mode: 'insensitive' } },
          { fullName: { contains: search, mode: 'insensitive' } },
          { department: { contains: search, mode: 'insensitive' } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
        ],
      });
    }

    const where: Prisma.FacultyProfileWhereInput =
      andFilters.length > 0 ? { AND: andFilters } : {};

    const [data, total] = await Promise.all([
      this.prisma.facultyProfile.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ department: 'asc' }, { employeeCode: 'asc' }],
        select: {
          id: true,
          employeeCode: true,
          fullName: true,
          department: true,
          createdAt: true,
          user: {
            select: {
              id: true,
              email: true,
              role: true,
              departmentScope: true,
              isActive: true,
            },
          },
          _count: {
            select: { assignments: true },
          },
        },
      }),
      this.prisma.facultyProfile.count({ where }),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async listCalendarEvents(
    query: ListCalendarEventsQueryDto,
    actor?: SessionUser,
  ) {
    const scope = requireDepartmentScope(actor);
    const page = query.page ?? 1;
    const limit = query.limit ?? 50;
    const skip = (page - 1) * limit;
    const { start, end } = this.validateDateRange(
      query.startDate,
      query.endDate,
    );

    if (scope && query.department?.trim()) {
      const requested = normalizeDepartmentToken(query.department);
      if (requested !== scope) {
        throw new ForbiddenException(
          `Department ${requested} is outside your ${scope} department scope`,
        );
      }
    }

    const andFilters: Prisma.AcademicEventWhereInput[] = [];
    if (scope) {
      andFilters.push({
        status: 'PUBLISHED',
        OR: [{ departmentScope: null }, { departmentScope: scope }],
      });
    } else if (query.department?.trim()) {
      andFilters.push({
        departmentScope: normalizeDepartmentToken(query.department),
      });
    }

    if (query.category) {
      andFilters.push({ category: query.category });
    }

    if (start || end) {
      andFilters.push({
        eventDate: {
          ...(start ? { gte: start } : {}),
          ...(end ? { lte: end } : {}),
        },
      });
    }

    const where: Prisma.AcademicEventWhereInput =
      andFilters.length > 0 ? { AND: andFilters } : {};

    const [events, total] = await Promise.all([
      this.prisma.academicEvent.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ eventDate: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.academicEvent.count({ where }),
    ]);

    return {
      data: events.map((event) => ({
        ...event,
        readOnly: Boolean(scope),
      })),
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  async createCalendarEvent(
    actor: SessionUser,
    dto: CreateCalendarEventDto,
    ipAddress?: string,
  ) {
    if (actor.role === Role.DEPARTMENT_ADMIN) {
      throw new ForbiddenException(
        'Only Super Admin can manage the academic calendar',
      );
    }
    const eventDate = new Date(dto.eventDate);
    if (Number.isNaN(eventDate.getTime())) {
      throw new BadRequestException('Invalid eventDate');
    }

    const endDate = dto.endDate ? new Date(dto.endDate) : null;
    if (endDate) {
      if (Number.isNaN(endDate.getTime())) {
        throw new BadRequestException('Invalid endDate');
      }
      if (endDate <= eventDate) {
        throw new BadRequestException('endDate must be later than eventDate');
      }
    }

    let resolvedScope: string | null = null;
    if (dto.departmentScope !== undefined) {
      const normalized = normalizeDepartmentToken(dto.departmentScope);
      if (!isValidDepartmentScope(normalized)) {
        throw new BadRequestException('Invalid departmentScope');
      }
      resolvedScope = normalized;
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const event = await tx.academicEvent.create({
        data: {
          title: dto.title.trim(),
          description: dto.description?.trim() ?? null,
          category: dto.category ?? 'ACADEMIC',
          eventDate,
          endDate,
          location: dto.location?.trim() ?? null,
          departmentScope: resolvedScope,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.userId,
          action: 'ADMIN_CALENDAR_EVENT_CREATE',
          resource: 'AcademicEvent',
          resourceId: event.id,
          ipAddress,
          metadata: {
            title: event.title,
            category: event.category,
            departmentScope: event.departmentScope,
          },
        },
      });

      await tx.outboxEvent.create({
        data: {
          eventType: 'ACADEMIC_CALENDAR_UPDATED',
          payload: {
            eventId: event.id,
            action: 'CREATE',
            departmentScope: event.departmentScope,
          },
        },
      });

      return event;
    });

    await this.cache.del('erp:cache:calendar');
    return created;
  }

  async updateCalendarEvent(
    actor: SessionUser,
    id: string,
    dto: UpdateCalendarEventDto,
    ipAddress?: string,
  ) {
    if (actor.role === Role.DEPARTMENT_ADMIN) {
      throw new ForbiddenException(
        'Only Super Admin can manage the academic calendar',
      );
    }
    const existing = await this.prisma.academicEvent.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`AcademicEvent ${id} not found`);
    }

    const nextEventDate = dto.eventDate
      ? new Date(dto.eventDate)
      : existing.eventDate;
    if (Number.isNaN(nextEventDate.getTime())) {
      throw new BadRequestException('Invalid eventDate');
    }

    const nextEndDate =
      dto.endDate !== undefined ? new Date(dto.endDate) : existing.endDate;
    if (nextEndDate) {
      if (Number.isNaN(nextEndDate.getTime())) {
        throw new BadRequestException('Invalid endDate');
      }
      if (nextEndDate <= nextEventDate) {
        throw new BadRequestException('endDate must be later than eventDate');
      }
    }

    const nextDepartmentScope =
      dto.departmentScope !== undefined
        ? normalizeDepartmentToken(dto.departmentScope)
        : existing.departmentScope;

    const updated = await this.prisma.$transaction(async (tx) => {
      const event = await tx.academicEvent.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.eventDate !== undefined ? { eventDate: nextEventDate } : {}),
          ...(dto.endDate !== undefined ? { endDate: nextEndDate } : {}),
          ...(dto.location !== undefined
            ? { location: dto.location.trim() }
            : {}),
          departmentScope: nextDepartmentScope,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.userId,
          action: 'ADMIN_CALENDAR_EVENT_UPDATE',
          resource: 'AcademicEvent',
          resourceId: event.id,
          ipAddress,
          metadata: {
            title: event.title,
            departmentScope: event.departmentScope,
          },
        },
      });

      return event;
    });

    await this.cache.del('erp:cache:calendar');
    return updated;
  }

  async deleteCalendarEvent(
    actor: SessionUser,
    id: string,
    ipAddress?: string,
  ) {
    if (actor.role === Role.DEPARTMENT_ADMIN) {
      throw new ForbiddenException(
        'Only Super Admin can manage the academic calendar',
      );
    }
    const existing = await this.prisma.academicEvent.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`AcademicEvent ${id} not found`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.academicEvent.delete({ where: { id } });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.userId,
          action: 'ADMIN_CALENDAR_EVENT_DELETE',
          resource: 'AcademicEvent',
          resourceId: id,
          ipAddress,
          metadata: {
            title: existing.title,
            departmentScope: existing.departmentScope,
          },
        },
      });
    });

    await this.cache.del('erp:cache:calendar');
    return { deleted: true, id };
  }

  async setCalendarEventStatus(
    actor: SessionUser,
    id: string,
    status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED',
    ipAddress?: string,
  ) {
    if (actor.role === Role.DEPARTMENT_ADMIN) {
      throw new ForbiddenException(
        'Only Super Admin can manage the academic calendar',
      );
    }
    const existing = await this.prisma.academicEvent.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException(`AcademicEvent ${id} not found`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const event = await tx.academicEvent.update({
        where: { id },
        data: { status },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: actor.userId,
          action: 'ADMIN_CALENDAR_EVENT_STATUS',
          resource: 'AcademicEvent',
          resourceId: id,
          ipAddress,
          metadata: {
            previousStatus: existing.status,
            nextStatus: status,
          },
        },
      });

      return event;
    });

    await this.cache.del('erp:cache:calendar');
    return updated;
  }

  async listAttendanceOverview(
    query: ListAttendanceQueryDto,
    actor?: SessionUser,
  ) {
    const scope = requireDepartmentScope(actor);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    if (scope && query.department?.trim()) {
      const requestedDept = normalizeDepartmentToken(query.department);
      if (requestedDept !== scope) {
        throw new ForbiddenException(
          `Department ${requestedDept} is outside your ${scope} department scope`,
        );
      }
    }
    if (
      scope &&
      query.section?.trim() &&
      !isSectionInDepartmentScope(query.section, scope)
    ) {
      throw new ForbiddenException(
        `Section ${query.section} is outside your ${scope} department scope`,
      );
    }

    const { start, end } = this.validateDateRange(
      query.startDate,
      query.endDate,
    );

    const andFilters: Prisma.AttendanceSummaryWhereInput[] = [];
    if (scope) {
      andFilters.push({ student: buildStudentScopeWhere(scope) });
    } else if (query.department?.trim()) {
      andFilters.push({ student: buildStudentScopeWhere(query.department) });
    }

    if (query.section?.trim()) {
      andFilters.push({
        student: {
          section: { equals: query.section.trim(), mode: 'insensitive' },
        },
      });
    }
    if (query.studentId?.trim()) {
      andFilters.push({ studentId: query.studentId.trim() });
    }
    if (query.subjectId?.trim()) {
      andFilters.push({ subjectId: query.subjectId.trim() });
    }

    if (query.date) {
      const dayStart = new Date(query.date);
      if (Number.isNaN(dayStart.getTime())) {
        throw new BadRequestException('Invalid date');
      }
      dayStart.setUTCHours(0, 0, 0, 0);
      const dayEnd = new Date(dayStart);
      dayEnd.setUTCHours(23, 59, 59, 999);
      andFilters.push({ updatedAt: { gte: dayStart, lte: dayEnd } });
    } else if (start || end) {
      andFilters.push({
        updatedAt: {
          ...(start ? { gte: start } : {}),
          ...(end ? { lte: end } : {}),
        },
      });
    }

    const where: Prisma.AttendanceSummaryWhereInput =
      andFilters.length > 0 ? { AND: andFilters } : {};

    const [rows, total, agg] = await Promise.all([
      this.prisma.attendanceSummary.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          total: true,
          present: true,
          absent: true,
          exempt: true,
          verified: true,
          updatedAt: true,
          student: {
            select: {
              id: true,
              rollNumber: true,
              fullName: true,
              section: true,
            },
          },
          subject: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
      }),
      this.prisma.attendanceSummary.count({ where }),
      this.prisma.attendanceSummary.aggregate({
        where,
        _sum: { present: true, absent: true, total: true },
      }),
    ]);

    const totalPresent = agg._sum.present ?? 0;
    const totalAbsent = agg._sum.absent ?? 0;
    const totalConducted = agg._sum.total ?? 0;

    return {
      data: rows.map((row) => ({
        ...row,
        percentage:
          row.total > 0
            ? Number(((row.present / row.total) * 100).toFixed(2))
            : 0,
      })),
      summary: {
        totalRecords: total,
        totalPresent,
        totalAbsent,
        totalConducted,
        averagePercentage:
          totalConducted > 0
            ? Number(((totalPresent / totalConducted) * 100).toFixed(2))
            : 0,
      },
      meta: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }
}
