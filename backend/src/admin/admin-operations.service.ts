import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ClassType, Prisma, Role } from '@prisma/client';
import { SessionUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildFacultyScopeWhere,
  buildStudentScopeWhere,
  isDepartmentInScope,
  isSectionInDepartmentScope,
  normalizeDepartmentToken,
  requireDepartmentScope,
} from './department-scope.util';
import {
  CorrectAttendanceDto,
  CreateAcademicClassDto,
  CreateAcademicSessionDto,
  CreateBranchDto,
  CreateClassGroupDto,
  CreateDepartmentDto,
  CreateSubjectDto,
  CreateTimetableSlotDto,
  PublishTimetableDto,
  SetActiveStatusDto,
  TransferStudentDto,
  UpdateAcademicClassDto,
  UpdateAcademicSessionDto,
  UpdateBranchDto,
  UpdateClassGroupDto,
  UpdateDepartmentDto,
  UpdateFacultyAllocationDto,
  UpdateFacultyDto,
  UpdateStudentDto,
  UpdateSubjectDto,
  UpdateTimetableSlotStatusDto,
} from './dto/admin-modules.dto';

@Injectable()
export class AdminOperationsService {
  constructor(private readonly prisma: PrismaService) {}

  private assertSuperAdmin(actor?: SessionUser, message?: string) {
    if (!actor || actor.role === Role.DEPARTMENT_ADMIN) {
      throw new ForbiddenException(
        message || 'This operation requires Super Admin privileges',
      );
    }
  }

  private async writeAudit(
    tx: Prisma.TransactionClient,
    actor: SessionUser | undefined,
    action: string,
    resource: string,
    resourceId: string | null,
    ipAddress?: string,
    metadata?: Record<string, unknown>,
  ) {
    await tx.auditLog.create({
      data: {
        actorUserId: actor?.userId ?? null,
        action,
        resource,
        resourceId,
        ipAddress,
        metadata: (metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  // --- DEPARTMENTS & BRANCHES ---

  async listDepartments(actor?: SessionUser) {
    const scope = requireDepartmentScope(actor);
    return this.prisma.department.findMany({
      where: scope ? { code: scope } : {},
      orderBy: { code: 'asc' },
    });
  }

  async createDepartment(
    actor: SessionUser,
    dto: CreateDepartmentDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(actor, 'Only Super Admin can create departments');
    const code = normalizeDepartmentToken(dto.code);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.department.create({
          data: {
            code,
            name: dto.name.trim(),
            description: dto.description?.trim() ?? '',
          },
        });
        await this.writeAudit(
          tx,
          actor,
          'ADMIN_DEPARTMENT_CREATE',
          'Department',
          created.id,
          ipAddress,
          { code: created.code, name: created.name },
        );
        return created;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(`Department ${code} already exists`);
      }
      throw err;
    }
  }

  async updateDepartment(
    actor: SessionUser,
    id: string,
    dto: UpdateDepartmentDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(actor, 'Only Super Admin can update departments');
    const existing = await this.prisma.department.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Department ${id} not found`);

    const code = dto.code ? normalizeDepartmentToken(dto.code) : existing.code;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.department.update({
          where: { id },
          data: {
            code,
            ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
            ...(dto.description !== undefined
              ? { description: dto.description.trim() }
              : {}),
          },
        });
        await this.writeAudit(
          tx,
          actor,
          'ADMIN_DEPARTMENT_UPDATE',
          'Department',
          id,
          ipAddress,
          { previousCode: existing.code, nextCode: updated.code },
        );
        return updated;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(`Department ${code} already exists`);
      }
      throw err;
    }
  }

  async setDepartmentStatus(
    actor: SessionUser,
    id: string,
    dto: SetActiveStatusDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(
      actor,
      'Only Super Admin can change department status',
    );
    const existing = await this.prisma.department.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Department ${id} not found`);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.department.update({
        where: { id },
        data: { isActive: dto.isActive },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_DEPARTMENT_STATUS',
        'Department',
        id,
        ipAddress,
        { previousIsActive: existing.isActive, nextIsActive: dto.isActive },
      );
      return updated;
    });
  }

  async listBranches(actor?: SessionUser, departmentId?: string) {
    const scope = requireDepartmentScope(actor);
    return this.prisma.branch.findMany({
      where: {
        ...(departmentId ? { departmentId } : {}),
        ...(scope ? { department: { code: scope } } : {}),
      },
      include: { department: { select: { code: true, name: true } } },
      orderBy: [{ code: 'asc' }],
    });
  }

  async createBranch(
    actor: SessionUser,
    dto: CreateBranchDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(actor, 'Only Super Admin can create branches');
    const dept = await this.prisma.department.findUnique({
      where: { id: dto.departmentId },
    });
    if (!dept) throw new NotFoundException('Department not found');

    const code = normalizeDepartmentToken(dto.code);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.branch.create({
          data: {
            departmentId: dto.departmentId,
            code,
            name: dto.name.trim(),
            durationYears: dto.durationYears ?? 4,
          },
        });
        await this.writeAudit(
          tx,
          actor,
          'ADMIN_BRANCH_CREATE',
          'Branch',
          created.id,
          ipAddress,
          { departmentCode: dept.code, code },
        );
        return created;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          `Branch ${code} already exists in ${dept.code}`,
        );
      }
      throw err;
    }
  }

  async updateBranch(
    actor: SessionUser,
    id: string,
    dto: UpdateBranchDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(actor, 'Only Super Admin can update branches');
    const existing = await this.prisma.branch.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Branch ${id} not found`);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.branch.update({
        where: { id },
        data: {
          ...(dto.code !== undefined
            ? { code: normalizeDepartmentToken(dto.code) }
            : {}),
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.durationYears !== undefined
            ? { durationYears: dto.durationYears }
            : {}),
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_BRANCH_UPDATE',
        'Branch',
        id,
        ipAddress,
        { code: updated.code },
      );
      return updated;
    });
  }

  async setBranchStatus(
    actor: SessionUser,
    id: string,
    dto: SetActiveStatusDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(actor, 'Only Super Admin can change branch status');
    const existing = await this.prisma.branch.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException(`Branch ${id} not found`);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.branch.update({
        where: { id },
        data: { isActive: dto.isActive },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_BRANCH_STATUS',
        'Branch',
        id,
        ipAddress,
        { isActive: dto.isActive },
      );
      return updated;
    });
  }

  // --- ACADEMIC SESSIONS, CLASSES & GROUPS ---

  async listAcademicSessions() {
    return this.prisma.academicSession.findMany({
      orderBy: [{ startYear: 'desc' }, { term: 'asc' }],
    });
  }

  async createAcademicSession(
    actor: SessionUser,
    dto: CreateAcademicSessionDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(
      actor,
      'Only Super Admin can manage academic sessions',
    );
    if (dto.endYear < dto.startYear) {
      throw new BadRequestException('endYear must be >= startYear');
    }
    if (dto.endDate <= dto.startDate) {
      throw new BadRequestException('endDate must be after startDate');
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.academicSession.create({
          data: {
            name: dto.name.trim(),
            startYear: dto.startYear,
            endYear: dto.endYear,
            term: dto.term,
            startDate: dto.startDate,
            endDate: dto.endDate,
          },
        });
        await this.writeAudit(
          tx,
          actor,
          'ADMIN_SESSION_CREATE',
          'AcademicSession',
          created.id,
          ipAddress,
          { name: created.name, term: created.term },
        );
        return created;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          `Academic session ${dto.name} (${dto.term}) already exists`,
        );
      }
      throw err;
    }
  }

  async updateAcademicSession(
    actor: SessionUser,
    id: string,
    dto: UpdateAcademicSessionDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(
      actor,
      'Only Super Admin can manage academic sessions',
    );
    const existing = await this.prisma.academicSession.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Academic session not found');

    const startYear = dto.startYear ?? existing.startYear;
    const endYear = dto.endYear ?? existing.endYear;
    if (endYear < startYear) {
      throw new BadRequestException('endYear must be >= startYear');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.academicSession.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          startYear,
          endYear,
          ...(dto.term !== undefined ? { term: dto.term } : {}),
          ...(dto.startDate !== undefined ? { startDate: dto.startDate } : {}),
          ...(dto.endDate !== undefined ? { endDate: dto.endDate } : {}),
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_SESSION_UPDATE',
        'AcademicSession',
        id,
        ipAddress,
        { name: updated.name },
      );
      return updated;
    });
  }

  async setAcademicSessionStatus(
    actor: SessionUser,
    id: string,
    dto: SetActiveStatusDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(
      actor,
      'Only Super Admin can change academic session status',
    );
    const existing = await this.prisma.academicSession.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Academic session not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.academicSession.update({
        where: { id },
        data: { isActive: dto.isActive },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_SESSION_STATUS',
        'AcademicSession',
        id,
        ipAddress,
        { isActive: dto.isActive },
      );
      return updated;
    });
  }

  async listClasses(actor?: SessionUser, sessionId?: string) {
    const scope = requireDepartmentScope(actor);
    return this.prisma.academicClass.findMany({
      where: {
        ...(sessionId ? { sessionId } : {}),
        ...(scope ? { departmentCode: scope } : {}),
      },
      include: {
        session: { select: { name: true, term: true } },
        groups: true,
      },
      orderBy: [{ semester: 'asc' }, { sectionCode: 'asc' }],
    });
  }

  async createClass(
    actor: SessionUser,
    dto: CreateAcademicClassDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const deptCode = normalizeDepartmentToken(dto.departmentCode);
    if (scope && deptCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot create classes outside ${scope}`,
      );
    }

    const session = await this.prisma.academicSession.findUnique({
      where: { id: dto.sessionId },
    });
    if (!session) throw new NotFoundException('Academic session not found');

    const sectionCode = dto.sectionCode.trim().toUpperCase();
    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.academicClass.create({
          data: {
            sessionId: dto.sessionId,
            departmentCode: deptCode,
            branchCode: normalizeDepartmentToken(dto.branchCode),
            academicYear: dto.academicYear,
            semester: dto.semester,
            sectionCode,
            displayName: dto.displayName?.trim() || sectionCode,
            coordinatorFacultyId: dto.coordinatorFacultyId ?? null,
            room: dto.room?.trim() ?? null,
          },
        });
        await this.writeAudit(
          tx,
          actor,
          'ADMIN_CLASS_CREATE',
          'AcademicClass',
          created.id,
          ipAddress,
          { sectionCode, departmentCode: deptCode },
        );
        return created;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          `Class ${sectionCode} already exists in this session`,
        );
      }
      throw err;
    }
  }

  async updateClass(
    actor: SessionUser,
    id: string,
    dto: UpdateAcademicClassDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.academicClass.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Class not found');
    if (scope && existing.departmentCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot modify classes outside ${scope}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.academicClass.update({
        where: { id },
        data: {
          ...(dto.academicYear !== undefined
            ? { academicYear: dto.academicYear }
            : {}),
          ...(dto.semester !== undefined ? { semester: dto.semester } : {}),
          ...(dto.displayName !== undefined
            ? { displayName: dto.displayName.trim() }
            : {}),
          ...(dto.coordinatorFacultyId !== undefined
            ? { coordinatorFacultyId: dto.coordinatorFacultyId || null }
            : {}),
          ...(dto.room !== undefined ? { room: dto.room.trim() || null } : {}),
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_CLASS_UPDATE',
        'AcademicClass',
        id,
        ipAddress,
        { sectionCode: updated.sectionCode },
      );
      return updated;
    });
  }

  async setClassStatus(
    actor: SessionUser,
    id: string,
    dto: SetActiveStatusDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.academicClass.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Class not found');
    if (scope && existing.departmentCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot modify classes outside ${scope}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.academicClass.update({
        where: { id },
        data: { isActive: dto.isActive },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_CLASS_STATUS',
        'AcademicClass',
        id,
        ipAddress,
        { isActive: dto.isActive },
      );
      return updated;
    });
  }

  async listGroups(actor?: SessionUser, classId?: string) {
    const scope = requireDepartmentScope(actor);
    return this.prisma.classGroup.findMany({
      where: {
        ...(classId ? { classId } : {}),
        ...(scope ? { academicClass: { departmentCode: scope } } : {}),
      },
      include: {
        academicClass: { select: { sectionCode: true, departmentCode: true } },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createGroup(
    actor: SessionUser,
    dto: CreateClassGroupDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const cls = await this.prisma.academicClass.findUnique({
      where: { id: dto.classId },
    });
    if (!cls) throw new NotFoundException('Class not found');
    if (scope && cls.departmentCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot manage groups outside ${scope}`,
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.classGroup.create({
          data: {
            classId: dto.classId,
            name: dto.name.trim(),
            capacity: dto.capacity ?? null,
          },
        });
        await this.writeAudit(
          tx,
          actor,
          'ADMIN_GROUP_CREATE',
          'ClassGroup',
          created.id,
          ipAddress,
          { classId: dto.classId, name: created.name },
        );
        return created;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          `Group ${dto.name} already exists in this class`,
        );
      }
      throw err;
    }
  }

  async updateGroup(
    actor: SessionUser,
    id: string,
    dto: UpdateClassGroupDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.classGroup.findUnique({
      where: { id },
      include: { academicClass: true },
    });
    if (!existing) throw new NotFoundException('Group not found');
    if (scope && existing.academicClass.departmentCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot modify groups outside ${scope}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.classGroup.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.capacity !== undefined ? { capacity: dto.capacity } : {}),
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_GROUP_UPDATE',
        'ClassGroup',
        id,
        ipAddress,
        { name: updated.name },
      );
      return updated;
    });
  }

  async setGroupStatus(
    actor: SessionUser,
    id: string,
    dto: SetActiveStatusDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.classGroup.findUnique({
      where: { id },
      include: { academicClass: true },
    });
    if (!existing) throw new NotFoundException('Group not found');
    if (scope && existing.academicClass.departmentCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot modify groups outside ${scope}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.classGroup.update({
        where: { id },
        data: { isActive: dto.isActive },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_GROUP_STATUS',
        'ClassGroup',
        id,
        ipAddress,
        { isActive: dto.isActive },
      );
      return updated;
    });
  }

  // --- SUBJECTS ---

  async listSubjects(actor?: SessionUser) {
    const scope = requireDepartmentScope(actor);
    return this.prisma.subject.findMany({
      where: scope ? { departmentCode: scope } : {},
      orderBy: [{ semester: 'asc' }, { code: 'asc' }],
    });
  }

  async createSubject(
    actor: SessionUser,
    dto: CreateSubjectDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const deptCode = normalizeDepartmentToken(dto.departmentCode);
    if (scope && deptCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot create subjects outside ${scope}`,
      );
    }
    const code = dto.code.trim().toUpperCase();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.subject.create({
          data: {
            code,
            name: dto.name.trim(),
            description: dto.description?.trim() ?? '',
            departmentCode: deptCode,
            branchCode: dto.branchCode
              ? normalizeDepartmentToken(dto.branchCode)
              : null,
            semester: dto.semester,
            credits: dto.credits,
            maxMarks: dto.maxMarks,
            subjectType: dto.subjectType,
            offeredSections: dto.offeredSections ?? [],
          },
        });
        await this.writeAudit(
          tx,
          actor,
          'ADMIN_SUBJECT_CREATE',
          'Subject',
          created.id,
          ipAddress,
          { code, departmentCode: deptCode },
        );
        return created;
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(`Subject ${code} already exists`);
      }
      throw err;
    }
  }

  async updateSubject(
    actor: SessionUser,
    id: string,
    dto: UpdateSubjectDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.subject.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Subject not found');
    if (scope && existing.departmentCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot modify subjects outside ${scope}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.subject.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() }
            : {}),
          ...(dto.branchCode !== undefined
            ? {
                branchCode: dto.branchCode
                  ? normalizeDepartmentToken(dto.branchCode)
                  : null,
              }
            : {}),
          ...(dto.semester !== undefined ? { semester: dto.semester } : {}),
          ...(dto.credits !== undefined ? { credits: dto.credits } : {}),
          ...(dto.maxMarks !== undefined ? { maxMarks: dto.maxMarks } : {}),
          ...(dto.subjectType !== undefined
            ? { subjectType: dto.subjectType }
            : {}),
          ...(dto.offeredSections !== undefined
            ? { offeredSections: dto.offeredSections }
            : {}),
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_SUBJECT_UPDATE',
        'Subject',
        id,
        ipAddress,
        { code: updated.code },
      );
      return updated;
    });
  }

  async setSubjectStatus(
    actor: SessionUser,
    id: string,
    dto: SetActiveStatusDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.subject.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Subject not found');
    if (scope && existing.departmentCode !== scope) {
      throw new ForbiddenException(
        `Department Admin cannot modify subjects outside ${scope}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.subject.update({
        where: { id },
        data: { isActive: dto.isActive },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_SUBJECT_STATUS',
        'Subject',
        id,
        ipAddress,
        { isActive: dto.isActive },
      );
      return updated;
    });
  }

  // --- FACULTY & STUDENT MUTATIONS ---

  async getFacultyById(actor: SessionUser, id: string) {
    const scope = requireDepartmentScope(actor);
    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, isActive: true } },
        assignments: { include: { subject: true } },
      },
    });
    if (!faculty) throw new NotFoundException('Faculty not found');
    if (scope && !isDepartmentInScope(faculty.department, scope)) {
      throw new ForbiddenException(
        `Faculty ${faculty.employeeCode} is outside your ${scope} department scope`,
      );
    }
    return faculty;
  }

  async updateFaculty(
    actor: SessionUser,
    id: string,
    dto: UpdateFacultyDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.facultyProfile.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Faculty not found');
    if (scope && !isDepartmentInScope(existing.department, scope)) {
      throw new ForbiddenException(
        `Cannot modify faculty outside your ${scope} department scope`,
      );
    }
    if (
      scope &&
      dto.department &&
      !isDepartmentInScope(dto.department, scope)
    ) {
      throw new ForbiddenException(
        `Cannot move faculty outside your ${scope} department scope`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.facultyProfile.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined
            ? { fullName: dto.fullName.trim() }
            : {}),
          ...(dto.department !== undefined
            ? { department: dto.department.trim() }
            : {}),
          ...(dto.designation !== undefined
            ? { designation: dto.designation.trim() || null }
            : {}),
          ...(dto.qualification !== undefined
            ? { qualification: dto.qualification.trim() || null }
            : {}),
          ...(dto.phone !== undefined
            ? { phone: dto.phone.trim() || null }
            : {}),
          ...(dto.officeRoom !== undefined
            ? { officeRoom: dto.officeRoom.trim() || null }
            : {}),
          ...(dto.joiningDate !== undefined
            ? { joiningDate: dto.joiningDate.trim() || null }
            : {}),
          ...(dto.employmentType !== undefined
            ? { employmentType: dto.employmentType }
            : {}),
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_FACULTY_UPDATE',
        'FacultyProfile',
        id,
        ipAddress,
        { employeeCode: existing.employeeCode },
      );
      return updated;
    });
  }

  async setFacultyStatus(
    actor: SessionUser,
    id: string,
    dto: SetActiveStatusDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.facultyProfile.findUnique({
      where: { id },
      include: { user: { select: { id: true, isActive: true } } },
    });
    if (!existing) throw new NotFoundException('Faculty not found');
    if (scope && !isDepartmentInScope(existing.department, scope)) {
      throw new ForbiddenException(
        `Cannot modify faculty outside your ${scope} department scope`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: existing.userId },
        data: { isActive: dto.isActive },
        select: { id: true, isActive: true },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_FACULTY_STATUS',
        'FacultyProfile',
        id,
        ipAddress,
        { previousIsActive: existing.user.isActive, nextIsActive: dto.isActive },
      );
      return { id, userId: user.id, isActive: user.isActive };
    });
  }

  async getStudentById(actor: SessionUser, id: string) {
    const scope = requireDepartmentScope(actor);
    const student = await this.prisma.studentProfile.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, isActive: true } },
        attendanceRecords: { include: { subject: true } },
      },
    });
    if (!student) throw new NotFoundException('Student not found');
    if (scope && !isSectionInDepartmentScope(student.section, scope)) {
      throw new ForbiddenException(
        `Student ${student.rollNumber} is outside your ${scope} department scope`,
      );
    }
    return student;
  }

  async updateStudent(
    actor: SessionUser,
    id: string,
    dto: UpdateStudentDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.studentProfile.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Student not found');
    if (scope && !isSectionInDepartmentScope(existing.section, scope)) {
      throw new ForbiddenException(
        `Cannot modify student outside your ${scope} department scope`,
      );
    }
    if (
      scope &&
      dto.section &&
      !isSectionInDepartmentScope(dto.section, scope)
    ) {
      throw new ForbiddenException(
        `Target section ${dto.section} is outside your ${scope} department scope`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.studentProfile.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined
            ? { fullName: dto.fullName.trim() }
            : {}),
          ...(dto.section !== undefined ? { section: dto.section.trim() } : {}),
          ...(dto.labGroup !== undefined
            ? { labGroup: dto.labGroup.trim() }
            : {}),
          ...(dto.electiveCode !== undefined
            ? { electiveCode: dto.electiveCode.trim() }
            : {}),
          ...(dto.semester !== undefined
            ? { semester: dto.semester.trim() }
            : {}),
          ...(dto.session !== undefined ? { session: dto.session.trim() } : {}),
          ...(dto.classroom !== undefined
            ? { classroom: dto.classroom.trim() }
            : {}),
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_STUDENT_UPDATE',
        'StudentProfile',
        id,
        ipAddress,
        { rollNumber: existing.rollNumber },
      );
      return updated;
    });
  }

  async setStudentStatus(
    actor: SessionUser,
    id: string,
    dto: SetActiveStatusDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.studentProfile.findUnique({
      where: { id },
      include: { user: { select: { id: true, isActive: true } } },
    });
    if (!existing) throw new NotFoundException('Student not found');
    if (scope && !isSectionInDepartmentScope(existing.section, scope)) {
      throw new ForbiddenException(
        `Cannot modify student outside your ${scope} department scope`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: existing.userId },
        data: { isActive: dto.isActive },
        select: { id: true, isActive: true },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_STUDENT_STATUS',
        'StudentProfile',
        id,
        ipAddress,
        { previousIsActive: existing.user.isActive, nextIsActive: dto.isActive },
      );
      return { id, userId: user.id, isActive: user.isActive };
    });
  }

  async transferStudent(
    actor: SessionUser,
    id: string,
    dto: TransferStudentDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.studentProfile.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Student not found');
    if (scope && !isSectionInDepartmentScope(existing.section, scope)) {
      throw new ForbiddenException(
        `Cannot transfer student outside your ${scope} department scope`,
      );
    }
    if (scope && !isSectionInDepartmentScope(dto.toSection, scope)) {
      throw new ForbiddenException(
        `Target section ${dto.toSection} is outside your ${scope} department scope`,
      );
    }

    const toGroup = dto.toGroup?.trim() || existing.labGroup;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.studentProfile.update({
        where: { id },
        data: {
          section: dto.toSection.trim(),
          labGroup: toGroup,
        },
      });
      const transfer = await tx.studentTransfer.create({
        data: {
          studentId: id,
          fromSection: existing.section,
          toSection: updated.section,
          fromGroup: existing.labGroup,
          toGroup,
          reason: dto.reason.trim(),
          transferredByUserId: actor.userId,
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_STUDENT_TRANSFER',
        'StudentProfile',
        id,
        ipAddress,
        {
          rollNumber: existing.rollNumber,
          fromSection: existing.section,
          toSection: updated.section,
          reason: dto.reason.trim(),
        },
      );
      return { student: updated, transfer };
    });
  }

  // --- ALLOCATIONS ---

  async updateFacultyAllocation(
    actor: SessionUser,
    id: string,
    dto: UpdateFacultyAllocationDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.facultyAssignment.findUnique({
      where: { id },
      include: { faculty: true, subject: true },
    });
    if (!existing) throw new NotFoundException('Allocation not found');
    if (
      scope &&
      (!isDepartmentInScope(existing.faculty.department, scope) ||
        !isSectionInDepartmentScope(existing.section, scope))
    ) {
      throw new ForbiddenException(
        `Cannot modify allocations outside ${scope}`,
      );
    }
    if (
      scope &&
      dto.section &&
      !isSectionInDepartmentScope(dto.section, scope)
    ) {
      throw new ForbiddenException(
        `Target section ${dto.section} is outside ${scope}`,
      );
    }

    const nextSection = dto.section?.trim() || existing.section;
    const nextGroup = dto.groupName?.trim() || existing.groupName;

    // Check All-vs-group conflicts for same section & subject
    if (dto.section !== undefined || dto.groupName !== undefined) {
      const siblings = await this.prisma.facultyAssignment.findMany({
        where: {
          id: { not: id },
          section: nextSection,
          subjectId: existing.subjectId,
          isActive: true,
        },
      });
      for (const s of siblings) {
        if (
          s.groupName === nextGroup ||
          s.groupName === 'All' ||
          nextGroup === 'All'
        ) {
          throw new ConflictException(
            `Conflicting active allocation exists for ${existing.subject.code} in ${nextSection} (${s.groupName})`,
          );
        }
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.facultyAssignment.update({
        where: { id },
        data: {
          section: nextSection,
          groupName: nextGroup,
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_ALLOCATION_UPDATE',
        'FacultyAssignment',
        id,
        ipAddress,
        { section: nextSection, groupName: nextGroup, isActive: updated.isActive },
      );
      return updated;
    });
  }

  async deleteFacultyAllocation(
    actor: SessionUser,
    id: string,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.facultyAssignment.findUnique({
      where: { id },
      include: { faculty: true, subject: true },
    });
    if (!existing) throw new NotFoundException('Allocation not found');
    if (scope && !isSectionInDepartmentScope(existing.section, scope)) {
      throw new ForbiddenException(
        `Cannot delete allocations outside ${scope}`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.facultyAssignment.delete({ where: { id } });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_ALLOCATION_DELETE',
        'FacultyAssignment',
        id,
        ipAddress,
        { section: existing.section, subjectCode: existing.subject.code },
      );
      return { deleted: true, id };
    });
  }

  // --- CENTRAL TIMETABLE ---

  async listTimetableSlots(
    actor: SessionUser,
    filters: { section?: string; dayOfWeek?: string; status?: string },
  ) {
    const scope = requireDepartmentScope(actor);
    if (
      scope &&
      filters.section &&
      !isSectionInDepartmentScope(filters.section, scope)
    ) {
      throw new ForbiddenException(
        `Section ${filters.section} is outside your ${scope} department scope`,
      );
    }

    const slots = await this.prisma.timetableSlot.findMany({
      where: {
        ...(scope
          ? {
              OR: [
                { section: { equals: scope, mode: 'insensitive' } },
                { section: { startsWith: `${scope}-`, mode: 'insensitive' } },
              ],
            }
          : {}),
        ...(filters.section ? { section: filters.section.trim() } : {}),
        ...(filters.dayOfWeek ? { dayOfWeek: filters.dayOfWeek.trim() } : {}),
        ...(scope
          ? { status: 'PUBLISHED' }
          : filters.status
            ? { status: filters.status }
            : {}),
      },
      include: { subject: { select: { code: true, name: true } } },
      orderBy: [{ section: 'asc' }, { dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
    });

    return slots.map((s) => ({
      ...s,
      subjectCode: s.subject.code,
      subjectName: s.subject.name,
    }));
  }

  async upsertLegacyTimetableSlot(
    actor: SessionUser,
    dto: {
      section: string;
      dayOfWeek: string;
      periodNumber: number;
      timeRange: string;
      subjectCode: string;
      facultyName: string;
      room: string;
      type: ClassType;
    },
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(
      actor,
      'Only Super Admin can create or modify the central timetable',
    );
    const existing = await this.prisma.timetableSlot.findUnique({
      where: {
        section_dayOfWeek_periodNumber: {
          section: dto.section,
          dayOfWeek: dto.dayOfWeek,
          periodNumber: dto.periodNumber,
        },
      },
      select: { id: true },
    });
    return this.createOrUpdateTimetableSlot(
      actor,
      {
        section: dto.section,
        dayOfWeek: dto.dayOfWeek,
        periodNumber: dto.periodNumber,
        timeRange: dto.timeRange,
        subjectCode: dto.subjectCode,
        facultyName: dto.facultyName,
        room: dto.room,
        type: dto.type,
        status: existing ? undefined : 'PUBLISHED',
      },
      existing?.id,
      ipAddress,
    );
  }

  async createOrUpdateTimetableSlot(
    actor: SessionUser,
    dto: CreateTimetableSlotDto,
    slotId?: string,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(
      actor,
      'Only Super Admin can create or modify the central timetable',
    );
    const subject = await this.prisma.subject.findUnique({
      where: { code: dto.subjectCode },
    });
    if (!subject) {
      throw new NotFoundException(`Subject ${dto.subjectCode} not found`);
    }

    const groupName = dto.groupName?.trim() || 'All';

    // Conflict checks: faculty overlap, room overlap, section/group overlap
    const samePeriodSlots = await this.prisma.timetableSlot.findMany({
      where: {
        dayOfWeek: dto.dayOfWeek,
        periodNumber: dto.periodNumber,
        ...(slotId ? { id: { not: slotId } } : {}),
      },
    });

    for (const s of samePeriodSlots) {
      if (s.facultyName.toLowerCase() === dto.facultyName.toLowerCase()) {
        throw new ConflictException(
          `Faculty conflict: ${dto.facultyName} is already scheduled in ${s.section} for ${dto.dayOfWeek} P${dto.periodNumber}`,
        );
      }
      if (s.room.toLowerCase() === dto.room.toLowerCase()) {
        throw new ConflictException(
          `Room conflict: ${dto.room} is already occupied by ${s.section} for ${dto.dayOfWeek} P${dto.periodNumber}`,
        );
      }
      if (
        s.section === dto.section &&
        (s.groupName === groupName ||
          s.groupName === 'All' ||
          groupName === 'All')
      ) {
        throw new ConflictException(
          `Class conflict: ${dto.section} (${s.groupName}) already has a slot at ${dto.dayOfWeek} P${dto.periodNumber}`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const saved = slotId
        ? await tx.timetableSlot.update({
            where: { id: slotId },
            data: {
              section: dto.section,
              groupName,
              dayOfWeek: dto.dayOfWeek,
              periodNumber: dto.periodNumber,
              timeRange: dto.timeRange,
              subjectId: subject.id,
              facultyName: dto.facultyName,
              room: dto.room,
              type: (dto.type as ClassType) || ClassType.THEORY,
              ...(dto.status ? { status: dto.status } : {}),
            },
          })
        : await tx.timetableSlot.create({
            data: {
              section: dto.section,
              groupName,
              dayOfWeek: dto.dayOfWeek,
              periodNumber: dto.periodNumber,
              timeRange: dto.timeRange,
              subjectId: subject.id,
              facultyName: dto.facultyName,
              room: dto.room,
              type: (dto.type as ClassType) || ClassType.THEORY,
              status: dto.status || 'DRAFT',
            },
          });

      await this.writeAudit(
        tx,
        actor,
        slotId ? 'ADMIN_TIMETABLE_UPDATE' : 'ADMIN_TIMETABLE_CREATE',
        'TimetableSlot',
        saved.id,
        ipAddress,
        {
          section: saved.section,
          dayOfWeek: saved.dayOfWeek,
          periodNumber: saved.periodNumber,
          room: saved.room,
        },
      );
      return saved;
    });
  }

  async setTimetableSlotStatus(
    actor: SessionUser,
    id: string,
    dto: UpdateTimetableSlotStatusDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(
      actor,
      'Only Super Admin can change timetable slot status',
    );
    const existing = await this.prisma.timetableSlot.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Timetable slot not found');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.timetableSlot.update({
        where: { id },
        data: { status: dto.status },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_TIMETABLE_STATUS',
        'TimetableSlot',
        id,
        ipAddress,
        { status: dto.status },
      );
      return updated;
    });
  }

  async publishTimetable(
    actor: SessionUser,
    dto: PublishTimetableDto,
    ipAddress?: string,
  ) {
    this.assertSuperAdmin(
      actor,
      'Only Super Admin can publish the central timetable',
    );

    return this.prisma.$transaction(async (tx) => {
      const count = await tx.timetableVersion.count();
      const whereClause: Prisma.TimetableSlotWhereInput = dto.section
        ? { section: dto.section }
        : {};
      const updated = await tx.timetableSlot.updateMany({
        where: whereClause,
        data: { status: 'PUBLISHED' },
      });
      const version = await tx.timetableVersion.create({
        data: {
          versionNumber: count + 1,
          label: dto.label?.trim() || `Published v${count + 1}`,
          publishedByUserId: actor.userId,
          slotCount: updated.count,
        },
      });
      await this.writeAudit(
        tx,
        actor,
        'ADMIN_TIMETABLE_PUBLISH',
        'TimetableVersion',
        version.id,
        ipAddress,
        { versionNumber: version.versionNumber, slotCount: updated.count },
      );
      return version;
    });
  }

  async listTimetableVersions() {
    return this.prisma.timetableVersion.findMany({
      orderBy: { versionNumber: 'desc' },
    });
  }

  // --- ATTENDANCE CORRECTIONS ---

  async correctAttendance(
    actor: SessionUser,
    attendanceSummaryId: string,
    dto: CorrectAttendanceDto,
    ipAddress?: string,
  ) {
    const scope = requireDepartmentScope(actor);
    const existing = await this.prisma.attendanceSummary.findUnique({
      where: { id: attendanceSummaryId },
      include: { student: true, subject: true },
    });
    if (!existing) {
      throw new NotFoundException('Attendance record not found');
    }
    if (
      scope &&
      !isSectionInDepartmentScope(existing.student.section, scope)
    ) {
      throw new ForbiddenException(
        `Cannot correct attendance outside your ${scope} department scope`,
      );
    }

    const nextExempt = dto.exempt ?? existing.exempt;
    const nextTotal = dto.present + dto.absent; // EXEMPT is excluded from denominator

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.attendanceSummary.update({
        where: { id: attendanceSummaryId },
        data: {
          present: dto.present,
          absent: dto.absent,
          exempt: nextExempt,
          total: nextTotal,
          verified: true,
        },
      });

      const correction = await tx.attendanceCorrection.create({
        data: {
          attendanceSummaryId,
          studentId: existing.studentId,
          subjectId: existing.subjectId,
          previousPresent: existing.present,
          previousAbsent: existing.absent,
          previousTotal: existing.total,
          previousExempt: existing.exempt,
          nextPresent: updated.present,
          nextAbsent: updated.absent,
          nextTotal: updated.total,
          nextExempt: updated.exempt,
          reason: dto.reason.trim(),
          correctedByUserId: actor.userId,
        },
      });

      await this.writeAudit(
        tx,
        actor,
        'ADMIN_ATTENDANCE_CORRECTION',
        'AttendanceSummary',
        attendanceSummaryId,
        ipAddress,
        {
          rollNumber: existing.student.rollNumber,
          subjectCode: existing.subject.code,
          reason: dto.reason.trim(),
          previous: {
            present: existing.present,
            absent: existing.absent,
            exempt: existing.exempt,
            total: existing.total,
          },
          next: {
            present: updated.present,
            absent: updated.absent,
            exempt: updated.exempt,
            total: updated.total,
          },
        },
      );

      return { record: updated, correction };
    });
  }

  async listAttendanceCorrections(actor: SessionUser) {
    const scope = requireDepartmentScope(actor);
    const corrections = await this.prisma.attendanceCorrection.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    if (!scope || corrections.length === 0) return corrections;

    const students = await this.prisma.studentProfile.findMany({
      where: {
        id: { in: corrections.map((c) => c.studentId) },
        ...buildStudentScopeWhere(scope),
      },
      select: { id: true },
    });
    const allowedIds = new Set(students.map((s) => s.id));
    return corrections.filter((c) => allowedIds.has(c.studentId));
  }

  // --- REPORTS ---

  async getReportsSummary(actor?: SessionUser) {
    const scope = requireDepartmentScope(actor);
    const studentWhere: Prisma.StudentProfileWhereInput = scope
      ? buildStudentScopeWhere(scope)
      : {};
    const facultyWhere: Prisma.FacultyProfileWhereInput = scope
      ? buildFacultyScopeWhere(scope)
      : {};
    const attendanceWhere: Prisma.AttendanceSummaryWhereInput = scope
      ? { student: buildStudentScopeWhere(scope) }
      : {};
    const subjectWhere: Prisma.SubjectWhereInput = scope
      ? { departmentCode: scope }
      : {};
    const classWhere: Prisma.AcademicClassWhereInput = scope
      ? { departmentCode: scope }
      : {};

    const [
      totalStudents,
      activeStudents,
      totalFaculty,
      totalSubjects,
      totalClasses,
      totalAllocations,
      attendanceAgg,
    ] = await Promise.all([
      this.prisma.studentProfile.count({ where: studentWhere }),
      this.prisma.studentProfile.count({
        where: { ...studentWhere, user: { isActive: true } },
      }),
      this.prisma.facultyProfile.count({ where: facultyWhere }),
      this.prisma.subject.count({ where: subjectWhere }),
      this.prisma.academicClass.count({ where: classWhere }),
      this.prisma.facultyAssignment.count({
        where: scope ? { faculty: facultyWhere } : {},
      }),
      this.prisma.attendanceSummary.aggregate({
        where: attendanceWhere,
        _sum: { present: true, absent: true, total: true, exempt: true },
      }),
    ]);

    const present = attendanceAgg._sum.present ?? 0;
    const absent = attendanceAgg._sum.absent ?? 0;
    const conducted = attendanceAgg._sum.total ?? 0;
    const exempt = attendanceAgg._sum.exempt ?? 0;

    return {
      scope: scope ?? 'ALL',
      students: { total: totalStudents, active: activeStudents },
      faculty: { total: totalFaculty },
      academic: { subjects: totalSubjects, classes: totalClasses },
      allocations: { total: totalAllocations },
      attendance: {
        present,
        absent,
        exempt,
        conducted,
        averagePercentage:
          conducted > 0 ? Number(((present / conducted) * 100).toFixed(2)) : 0,
      },
    };
  }
}
