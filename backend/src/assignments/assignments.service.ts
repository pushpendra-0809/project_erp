import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssignmentStatus,
  Role,
  SubmissionStatus,
} from '@prisma/client';
import * as fs from 'node:fs';
import { PrismaService } from '../prisma/prisma.service';
import {
  sanitizeDownloadFilename,
  UploadedBinaryFile,
  ValidatedAssignmentFile,
  validateUploadedAssignmentFile,
} from './assignment-file-validator';
import { AssignmentStorageService } from './assignment-storage.service';
import { CreateAssignmentDto } from './dto/create-assignment.dto';
import { EvaluateSubmissionDto } from './dto/evaluate-submission.dto';
import { UpdateAssignmentDto } from './dto/update-assignment.dto';

function computeGrade(obtained: number, max: number): string | null {
  if (!Number.isFinite(obtained) || max <= 0) return null;
  const pct = (obtained / max) * 100;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'F';
}

function serializeFileMeta(
  file?: {
    id: string;
    originalName: string;
    mimeType: string;
    fileType: string;
    sizeBytes: number;
  } | null,
) {
  if (!file) return null;
  return {
    fileId: file.id,
    fileName: file.originalName,
    mimeType: file.mimeType,
    fileType: file.fileType,
    sizeBytes: file.sizeBytes,
  };
}

@Injectable()
export class AssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: AssignmentStorageService,
  ) {}

  private async verifyFacultyOwnership(
    userId: string,
    section: string,
    subjectCode: string,
  ) {
    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { userId },
      include: { user: { select: { email: true } } },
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

    return { faculty, subject };
  }

  private async verifyFacultyAccessToAssignment(
    userId: string,
    assignmentId: string,
  ) {
    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { userId },
    });
    if (!faculty) {
      throw new NotFoundException('Faculty profile not found');
    }

    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: {
        subject: true,
        faculty: true,
        attachmentFile: true,
        submissions: {
          include: {
            student: true,
            currentFile: true,
          },
        },
      },
    });
    if (!assignment) {
      throw new NotFoundException('Assignment not found');
    }

    const facultyAssignment = await this.prisma.facultyAssignment.findUnique({
      where: {
        facultyId_subjectId_section: {
          facultyId: faculty.id,
          subjectId: assignment.subjectId,
          section: assignment.section,
        },
      },
    });
    if (!facultyAssignment) {
      throw new ForbiddenException(
        'Faculty is not authorized for this assignment section/subject',
      );
    }

    return { faculty, assignment };
  }

  private formatFacultyAssignment(asgn: {
    id: string;
    title: string;
    description: string;
    instructions: string;
    section: string;
    group: string;
    deadline: Date;
    maxMarks: number;
    status: AssignmentStatus;
    allowResubmission: boolean;
    allowLateSubmission: boolean;
    evaluationsLocked: boolean;
    evaluationsPublishedAt: Date | null;
    publishedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    subject: { code: string; name: string };
    faculty: { fullName: string };
    attachmentFile?: {
      id: string;
      originalName: string;
      mimeType: string;
      fileType: string;
      sizeBytes: number;
    } | null;
  }) {
    return {
      id: asgn.id,
      title: asgn.title,
      description: asgn.description,
      instructions: asgn.instructions,
      section: asgn.section,
      group: asgn.group,
      subjectCode: asgn.subject.code,
      subjectName: asgn.subject.name,
      facultyName: asgn.faculty.fullName,
      deadline: asgn.deadline.toISOString(),
      maxMarks: asgn.maxMarks,
      status: asgn.status === AssignmentStatus.PUBLISHED ? 'published' : 'draft',
      allowResubmission: asgn.allowResubmission,
      allowLateSubmission: asgn.allowLateSubmission,
      evaluationsLocked: asgn.evaluationsLocked,
      evaluationsPublishedAt: asgn.evaluationsPublishedAt?.toISOString() ?? null,
      attachment: serializeFileMeta(asgn.attachmentFile),
      createdAt: asgn.createdAt.toISOString(),
      updatedAt: asgn.updatedAt.toISOString(),
      publishedAt: asgn.publishedAt?.toISOString() ?? null,
    };
  }

  private formatSubmissionForFaculty(
    sub: {
      id: string;
      assignmentId: string;
      status: SubmissionStatus;
      submittedAt: Date | null;
      isLate: boolean;
      attemptCount: number;
      obtainedMarks: number | null;
      grade: string | null;
      feedback: string;
      evaluationPublished: boolean;
      evaluatedAt: Date | null;
      student: { rollNumber: string; fullName: string; section: string };
      currentFile?: {
        id: string;
        originalName: string;
        mimeType: string;
        fileType: string;
        sizeBytes: number;
      } | null;
    },
    assignment: { maxMarks: number; subject: { code: string } },
  ) {
    return {
      id: sub.id,
      assignmentId: sub.assignmentId,
      studentRollNumber: sub.student.rollNumber,
      studentName: sub.student.fullName,
      section: sub.student.section,
      subjectCode: assignment.subject.code,
      status: sub.status.toLowerCase(),
      submittedAt: sub.submittedAt?.toISOString() ?? null,
      isLate: sub.isLate,
      attemptCount: sub.attemptCount,
      file: serializeFileMeta(sub.currentFile),
      evaluation: {
        obtainedMarks: sub.obtainedMarks,
        maxMarks: assignment.maxMarks,
        grade: sub.grade,
        feedback: sub.feedback,
        evaluationPublished: sub.evaluationPublished,
        evaluatedAt: sub.evaluatedAt?.toISOString() ?? null,
      },
    };
  }

  async getFacultyAssignments(userId: string) {
    const faculty = await this.prisma.facultyProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { email: true } },
        assignments: {
          include: { subject: true },
          orderBy: [{ section: 'asc' }, { subject: { code: 'asc' } }],
        },
      },
    });
    if (!faculty) {
      throw new NotFoundException('Faculty profile not found');
    }

    const facultyAssignments = faculty.assignments.map((a) => ({
      id: a.id,
      section: a.section,
      subjectCode: a.subject.code,
      subjectName: a.subject.name,
    }));

    if (faculty.assignments.length === 0) {
      return {
        profile: {
          employeeCode: faculty.employeeCode,
          fullName: faculty.fullName,
          email: faculty.user.email,
          department: faculty.department,
        },
        facultyAssignments: [],
        rosters: {},
        assignments: [],
        submissions: [],
      };
    }

    const uniqueSections = [...new Set(faculty.assignments.map((a) => a.section))];
    const [students, dbAssignments] = await Promise.all([
      this.prisma.studentProfile.findMany({
        where: { section: { in: uniqueSections } },
        orderBy: { rollNumber: 'asc' },
        select: { rollNumber: true, fullName: true, section: true },
      }),
      this.prisma.assignment.findMany({
        where: {
          OR: faculty.assignments.map((a) => ({
            section: a.section,
            subjectId: a.subjectId,
          })),
        },
        include: {
          subject: true,
          faculty: true,
          attachmentFile: true,
          submissions: {
            include: {
              student: true,
              currentFile: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const studentsBySection = new Map<
      string,
      Array<{ rollNumber: string; fullName: string }>
    >();
    for (const s of students) {
      const list = studentsBySection.get(s.section) ?? [];
      list.push({ rollNumber: s.rollNumber, fullName: s.fullName });
      studentsBySection.set(s.section, list);
    }

    const rosters: Record<string, Array<{ rollNumber: string; fullName: string }>> = {};
    for (const fa of facultyAssignments) {
      rosters[`${fa.section}::${fa.subjectCode}`] =
        studentsBySection.get(fa.section) ?? [];
    }

    const formattedAssignments = dbAssignments.map((a) =>
      this.formatFacultyAssignment(a),
    );
    const formattedSubmissions = dbAssignments.flatMap((a) =>
      a.submissions.map((sub) => this.formatSubmissionForFaculty(sub, a)),
    );

    return {
      profile: {
        employeeCode: faculty.employeeCode,
        fullName: faculty.fullName,
        email: faculty.user.email,
        department: faculty.department,
      },
      facultyAssignments,
      rosters,
      assignments: formattedAssignments,
      submissions: formattedSubmissions,
    };
  }

  async createAssignment(
    userId: string,
    dto: CreateAssignmentDto,
    uploadedFile?: UploadedBinaryFile,
    ipAddress?: string,
  ) {
    const deadlineDate = new Date(dto.deadline);
    if (Number.isNaN(deadlineDate.getTime())) {
      throw new BadRequestException('Invalid deadline timestamp');
    }
    if (deadlineDate.getTime() <= Date.now()) {
      throw new BadRequestException('Assignment deadline must be in the future');
    }

    const { faculty, subject } = await this.verifyFacultyOwnership(
      userId,
      dto.section,
      dto.subjectCode,
    );

    let validatedFile: ValidatedAssignmentFile | null = null;
    if (uploadedFile) {
      validatedFile = validateUploadedAssignmentFile(uploadedFile);
    }

    let storageKey: string | null = null;
    if (validatedFile) {
      storageKey = await this.storage.saveValidatedFile(validatedFile);
    }

    const status =
      dto.status === 'published'
        ? AssignmentStatus.PUBLISHED
        : AssignmentStatus.DRAFT;

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        let attachmentFileId: string | null = null;
        if (validatedFile && storageKey) {
          const fileRecord = await tx.assignmentFile.create({
            data: {
              storageKey,
              originalName: validatedFile.sanitizedName,
              mimeType: validatedFile.mimeType,
              fileType: validatedFile.fileType,
              sizeBytes: validatedFile.sizeBytes,
              sha256: validatedFile.sha256,
              uploadedByUserId: userId,
            },
          });
          attachmentFileId = fileRecord.id;
        }

        const assignment = await tx.assignment.create({
          data: {
            title: dto.title,
            description: dto.description ?? '',
            instructions: dto.instructions ?? '',
            section: dto.section,
            group: dto.group ?? 'All',
            subjectId: subject.id,
            facultyId: faculty.id,
            deadline: deadlineDate,
            maxMarks: dto.maxMarks,
            status,
            allowResubmission: dto.allowResubmission ?? true,
            allowLateSubmission: dto.allowLateSubmission ?? true,
            publishedAt: status === AssignmentStatus.PUBLISHED ? new Date() : null,
            attachmentFileId,
          },
          include: {
            subject: true,
            faculty: true,
            attachmentFile: true,
          },
        });

        await tx.auditLog.create({
          data: {
            actorUserId: userId,
            action: 'FACULTY_ASSIGNMENT_CREATE',
            resource: 'Assignment',
            resourceId: assignment.id,
            ipAddress,
            metadata: {
              section: assignment.section,
              subjectCode: subject.code,
              status: assignment.status,
              hasAttachment: Boolean(attachmentFileId),
            },
          },
        });

        return assignment;
      });

      return this.formatFacultyAssignment(created);
    } catch (err) {
      if (storageKey) {
        await this.storage.deleteStoredFile(storageKey);
      }
      throw err;
    }
  }

  async updateAssignment(
    userId: string,
    assignmentId: string,
    dto: UpdateAssignmentDto,
    uploadedFile?: UploadedBinaryFile,
    ipAddress?: string,
  ) {
    const { assignment: existing } = await this.verifyFacultyAccessToAssignment(
      userId,
      assignmentId,
    );

    const hasSubmissions = existing.submissions.some((s) => s.submittedAt !== null);
    if (existing.status === AssignmentStatus.PUBLISHED && hasSubmissions) {
      if (
        (dto.section && dto.section !== existing.section) ||
        (dto.subjectCode && dto.subjectCode !== existing.subject.code)
      ) {
        throw new BadRequestException(
          'Cannot change class or subject of a published assignment that has submissions',
        );
      }
      if (dto.maxMarks !== undefined && dto.maxMarks < existing.maxMarks) {
        throw new BadRequestException(
          `Cannot reduce maximum marks below ${existing.maxMarks} after submissions exist`,
        );
      }
      if (dto.status === 'draft') {
        throw new BadRequestException(
          'Cannot revert a published assignment with submissions back to draft',
        );
      }
    }

    const nextSection = dto.section ?? existing.section;
    const nextSubjectCode = dto.subjectCode ?? existing.subject.code;
    const { subject: targetSubject } = await this.verifyFacultyOwnership(
      userId,
      nextSection,
      nextSubjectCode,
    );

    let nextDeadline = existing.deadline;
    if (dto.deadline !== undefined) {
      const parsed = new Date(dto.deadline);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('Invalid deadline timestamp');
      }
      nextDeadline = parsed;
    }

    let validatedFile: ValidatedAssignmentFile | null = null;
    if (uploadedFile) {
      validatedFile = validateUploadedAssignmentFile(uploadedFile);
    }

    let newStorageKey: string | null = null;
    if (validatedFile) {
      newStorageKey = await this.storage.saveValidatedFile(validatedFile);
    }

    const previousAttachmentStorageKey = existing.attachmentFile?.storageKey ?? null;
    const previousAttachmentId = existing.attachmentFileId ?? null;
    const nextStatus =
      dto.status === 'published'
        ? AssignmentStatus.PUBLISHED
        : dto.status === 'draft'
          ? AssignmentStatus.DRAFT
          : existing.status;

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        let nextAttachmentId = existing.attachmentFileId;
        if (validatedFile && newStorageKey) {
          const newFile = await tx.assignmentFile.create({
            data: {
              storageKey: newStorageKey,
              originalName: validatedFile.sanitizedName,
              mimeType: validatedFile.mimeType,
              fileType: validatedFile.fileType,
              sizeBytes: validatedFile.sizeBytes,
              sha256: validatedFile.sha256,
              uploadedByUserId: userId,
            },
          });
          nextAttachmentId = newFile.id;
        }

        const saved = await tx.assignment.update({
          where: { id: assignmentId },
          data: {
            title: dto.title ?? existing.title,
            description: dto.description ?? existing.description,
            instructions: dto.instructions ?? existing.instructions,
            section: nextSection,
            group: dto.group ?? existing.group,
            subjectId: targetSubject.id,
            deadline: nextDeadline,
            maxMarks: dto.maxMarks ?? existing.maxMarks,
            status: nextStatus,
            allowResubmission:
              dto.allowResubmission ?? existing.allowResubmission,
            allowLateSubmission:
              dto.allowLateSubmission ?? existing.allowLateSubmission,
            publishedAt:
              nextStatus === AssignmentStatus.PUBLISHED && !existing.publishedAt
                ? new Date()
                : existing.publishedAt,
            attachmentFileId: nextAttachmentId,
          },
          include: {
            subject: true,
            faculty: true,
            attachmentFile: true,
          },
        });

        if (validatedFile && previousAttachmentId) {
          await tx.assignmentFile.delete({ where: { id: previousAttachmentId } });
        }

        await tx.auditLog.create({
          data: {
            actorUserId: userId,
            action: 'FACULTY_ASSIGNMENT_UPDATE',
            resource: 'Assignment',
            resourceId: saved.id,
            ipAddress,
            metadata: {
              section: saved.section,
              subjectCode: targetSubject.code,
              status: saved.status,
            },
          },
        });

        return saved;
      });

      if (validatedFile && previousAttachmentStorageKey) {
        await this.storage.deleteStoredFile(previousAttachmentStorageKey);
      }

      return this.formatFacultyAssignment(updated);
    } catch (err) {
      if (newStorageKey) {
        await this.storage.deleteStoredFile(newStorageKey);
      }
      throw err;
    }
  }

  async deleteAssignment(
    userId: string,
    assignmentId: string,
    ipAddress?: string,
  ) {
    const { assignment } = await this.verifyFacultyAccessToAssignment(
      userId,
      assignmentId,
    );

    const submittedCount = assignment.submissions.filter(
      (s) => s.submittedAt !== null,
    ).length;
    if (
      assignment.status === AssignmentStatus.PUBLISHED &&
      submittedCount > 0
    ) {
      throw new ConflictException(
        `Cannot delete assignment because ${submittedCount} student submission(s) exist`,
      );
    }

    const fileRecords = await this.prisma.assignmentFile.findMany({
      where: {
        OR: [
          { assignmentAttachment: { id: assignmentId } },
          { currentSubmission: { assignmentId } },
          { submissionVersion: { submission: { assignmentId } } },
        ],
      },
      select: { id: true, storageKey: true },
    });

    await this.prisma.$transaction(async (tx) => {
      await tx.assignment.delete({ where: { id: assignmentId } });
      if (fileRecords.length > 0) {
        await tx.assignmentFile.deleteMany({
          where: { id: { in: fileRecords.map((f) => f.id) } },
        });
      }
      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'FACULTY_ASSIGNMENT_DELETE',
          resource: 'Assignment',
          resourceId: assignmentId,
          ipAddress,
          metadata: {
            section: assignment.section,
            subjectCode: assignment.subject.code,
          },
        },
      });
    });

    await Promise.all(
      fileRecords.map((f) => this.storage.deleteStoredFile(f.storageKey)),
    );

    return { deletedId: assignmentId };
  }

  async evaluateSubmission(
    userId: string,
    assignmentId: string,
    dto: EvaluateSubmissionDto,
    ipAddress?: string,
  ) {
    const { faculty, assignment } = await this.verifyFacultyAccessToAssignment(
      userId,
      assignmentId,
    );

    if (assignment.evaluationsLocked) {
      throw new BadRequestException(
        'Evaluations for this assignment are already published and locked',
      );
    }

    if (dto.obtainedMarks < 0 || dto.obtainedMarks > assignment.maxMarks) {
      throw new BadRequestException(
        `Obtained marks must be between 0 and ${assignment.maxMarks}`,
      );
    }

    const student = await this.prisma.studentProfile.findUnique({
      where: { rollNumber: dto.studentRollNumber },
    });
    if (!student) {
      throw new NotFoundException(`Student ${dto.studentRollNumber} not found`);
    }
    if (student.section !== assignment.section) {
      throw new ForbiddenException(
        'Student does not belong to the assignment section',
      );
    }

    const grade = computeGrade(dto.obtainedMarks, assignment.maxMarks);
    const now = new Date();
    const feedback = dto.feedback ?? '';

    const saved = await this.prisma.$transaction(async (tx) => {
      const sub = await tx.assignmentSubmission.upsert({
        where: {
          assignmentId_studentId: {
            assignmentId: assignment.id,
            studentId: student.id,
          },
        },
        update: {
          status: SubmissionStatus.EVALUATED,
          obtainedMarks: dto.obtainedMarks,
          grade,
          feedback,
          evaluationPublished: dto.publishEvaluation ?? false,
          evaluatedAt: now,
          evaluatedByFacultyId: faculty.id,
        },
        create: {
          assignmentId: assignment.id,
          studentId: student.id,
          status: SubmissionStatus.EVALUATED,
          submittedAt: null,
          isLate: false,
          attemptCount: 0,
          obtainedMarks: dto.obtainedMarks,
          grade,
          feedback,
          evaluationPublished: dto.publishEvaluation ?? false,
          evaluatedAt: now,
          evaluatedByFacultyId: faculty.id,
        },
        include: {
          student: true,
          currentFile: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'FACULTY_ASSIGNMENT_EVALUATE',
          resource: 'AssignmentSubmission',
          resourceId: sub.id,
          ipAddress,
          metadata: {
            assignmentId: assignment.id,
            studentRollNumber: student.rollNumber,
            obtainedMarks: dto.obtainedMarks,
            maxMarks: assignment.maxMarks,
            publishEvaluation: sub.evaluationPublished,
          },
        },
      });

      return sub;
    });

    return this.formatSubmissionForFaculty(saved, assignment);
  }

  async publishEvaluations(
    userId: string,
    assignmentId: string,
    publish: boolean,
    ipAddress?: string,
  ) {
    const { assignment } = await this.verifyFacultyAccessToAssignment(
      userId,
      assignmentId,
    );

    if (assignment.evaluationsLocked) {
      throw new BadRequestException(
        'Evaluations for this assignment have already been published and locked',
      );
    }

    if (!publish) {
      return { published: false };
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.assignment.update({
        where: { id: assignmentId },
        data: {
          evaluationsLocked: true,
          evaluationsPublishedAt: now,
        },
      });

      await tx.assignmentSubmission.updateMany({
        where: {
          assignmentId,
          obtainedMarks: { not: null },
        },
        data: {
          evaluationPublished: true,
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: userId,
          action: 'FACULTY_ASSIGNMENT_PUBLISH_EVALUATIONS',
          resource: 'Assignment',
          resourceId: assignmentId,
          ipAddress,
          metadata: {
            section: assignment.section,
            subjectCode: assignment.subject.code,
          },
        },
      });
    });

    return { published: true };
  }

  async getStudentAssignments(userId: string) {
    const student = await this.prisma.studentProfile.findUnique({
      where: { userId },
    });
    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    const assignments = await this.prisma.assignment.findMany({
      where: {
        section: student.section,
        status: AssignmentStatus.PUBLISHED,
      },
      include: {
        subject: true,
        faculty: true,
        attachmentFile: true,
        submissions: {
          where: { studentId: student.id },
          include: { currentFile: true },
        },
      },
      orderBy: { deadline: 'asc' },
    });

    return assignments.map((asgn) => {
      const ownSub = asgn.submissions[0] ?? null;
      let mySubmission: Record<string, unknown> | null = null;

      if (ownSub) {
        const isPublished = ownSub.evaluationPublished;
        mySubmission = {
          id: ownSub.id,
          assignmentId: ownSub.assignmentId,
          status: isPublished
            ? 'evaluated'
            : ownSub.isLate
              ? 'late'
              : ownSub.submittedAt
                ? 'submitted'
                : 'pending',
          submittedAt: ownSub.submittedAt?.toISOString() ?? null,
          isLate: ownSub.isLate,
          attemptCount: ownSub.attemptCount,
          file: serializeFileMeta(ownSub.currentFile),
          evaluation: isPublished
            ? {
                obtainedMarks: ownSub.obtainedMarks,
                maxMarks: asgn.maxMarks,
                grade: ownSub.grade,
                feedback: ownSub.feedback,
                evaluationPublished: true,
                evaluatedAt: ownSub.evaluatedAt?.toISOString() ?? null,
              }
            : {
                obtainedMarks: null,
                maxMarks: asgn.maxMarks,
                grade: null,
                feedback: '',
                evaluationPublished: false,
                evaluatedAt: null,
              },
        };
      }

      return {
        ...this.formatFacultyAssignment(asgn),
        mySubmission,
      };
    });
  }

  async submitStudentAssignment(
    userId: string,
    assignmentId: string,
    uploadedFile?: UploadedBinaryFile,
    ipAddress?: string,
  ) {
    const student = await this.prisma.studentProfile.findUnique({
      where: { userId },
    });
    if (!student) {
      throw new NotFoundException('Student profile not found');
    }

    const assignment = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { subject: true },
    });
    if (!assignment || assignment.status !== AssignmentStatus.PUBLISHED) {
      throw new NotFoundException('Assignment is not available for submission');
    }

    if (assignment.section !== student.section) {
      throw new ForbiddenException(
        'You are not authorized to submit for this assignment section',
      );
    }

    if (assignment.evaluationsLocked) {
      throw new BadRequestException(
        'Cannot submit after evaluations have been published',
      );
    }

    const existing = await this.prisma.assignmentSubmission.findUnique({
      where: {
        assignmentId_studentId: {
          assignmentId: assignment.id,
          studentId: student.id,
        },
      },
    });

    if (existing?.submittedAt && !assignment.allowResubmission) {
      throw new BadRequestException(
        'Resubmission is disabled for this assignment',
      );
    }
    if (existing?.evaluationPublished) {
      throw new BadRequestException(
        'Cannot resubmit after evaluation has been published',
      );
    }

    const now = new Date();
    const isLate = now.getTime() > assignment.deadline.getTime();
    if (isLate && !assignment.allowLateSubmission) {
      throw new BadRequestException(
        'Submission deadline has passed and late submissions are not allowed',
      );
    }

    const validatedFile = validateUploadedAssignmentFile(uploadedFile);
    const storageKey = await this.storage.saveValidatedFile(validatedFile);

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const fileRecord = await tx.assignmentFile.create({
          data: {
            storageKey,
            originalName: validatedFile.sanitizedName,
            mimeType: validatedFile.mimeType,
            fileType: validatedFile.fileType,
            sizeBytes: validatedFile.sizeBytes,
            sha256: validatedFile.sha256,
            uploadedByUserId: userId,
          },
        });

        const nextAttempt = (existing?.attemptCount ?? 0) + 1;
        const nextStatus = isLate
          ? SubmissionStatus.LATE
          : SubmissionStatus.SUBMITTED;

        const submission = await tx.assignmentSubmission.upsert({
          where: {
            assignmentId_studentId: {
              assignmentId: assignment.id,
              studentId: student.id,
            },
          },
          update: {
            status: nextStatus,
            submittedAt: now,
            isLate,
            attemptCount: nextAttempt,
            currentFileId: fileRecord.id,
          },
          create: {
            assignmentId: assignment.id,
            studentId: student.id,
            status: nextStatus,
            submittedAt: now,
            isLate,
            attemptCount: nextAttempt,
            currentFileId: fileRecord.id,
          },
          include: {
            currentFile: true,
          },
        });

        await tx.assignmentSubmissionVersion.create({
          data: {
            submissionId: submission.id,
            attemptNumber: nextAttempt,
            fileId: fileRecord.id,
            isLate,
            submittedAt: now,
          },
        });

        await tx.auditLog.create({
          data: {
            actorUserId: userId,
            action: 'STUDENT_ASSIGNMENT_SUBMIT',
            resource: 'AssignmentSubmission',
            resourceId: submission.id,
            ipAddress,
            metadata: {
              assignmentId: assignment.id,
              studentRollNumber: student.rollNumber,
              attemptCount: nextAttempt,
              isLate,
              fileId: fileRecord.id,
            },
          },
        });

        return submission;
      });

      return {
        id: result.id,
        assignmentId: result.assignmentId,
        status: result.isLate ? 'late' : 'submitted',
        submittedAt: result.submittedAt?.toISOString() ?? null,
        isLate: result.isLate,
        attemptCount: result.attemptCount,
        file: serializeFileMeta(result.currentFile),
      };
    } catch (err) {
      await this.storage.deleteStoredFile(storageKey);
      throw err;
    }
  }

  async authorizeAndGetDownload(
    userId: string,
    userRole: Role,
    fileId: string,
    ipAddress?: string,
  ): Promise<{
    stream: fs.ReadStream;
    mimeType: string;
    fileName: string;
    sizeBytes: number;
  }> {
    const file = await this.prisma.assignmentFile.findUnique({
      where: { id: fileId },
      include: {
        assignmentAttachment: true,
        currentSubmission: {
          include: { assignment: true },
        },
        submissionVersion: {
          include: {
            submission: {
              include: { assignment: true },
            },
          },
        },
      },
    });

    if (!file) {
      throw new NotFoundException('Assignment file not found');
    }

    const attachmentAssignment = file.assignmentAttachment;
    const submissionRef =
      file.currentSubmission ?? file.submissionVersion?.submission ?? null;
    const targetAssignment =
      attachmentAssignment ?? submissionRef?.assignment ?? null;

    if (!targetAssignment) {
      throw new NotFoundException('Assignment file association not found');
    }

    if (userRole === Role.FACULTY) {
      const faculty = await this.prisma.facultyProfile.findUnique({
        where: { userId },
      });
      if (!faculty) {
        throw new ForbiddenException('Faculty profile not found');
      }
      const facultyAssignment = await this.prisma.facultyAssignment.findUnique({
        where: {
          facultyId_subjectId_section: {
            facultyId: faculty.id,
            subjectId: targetAssignment.subjectId,
            section: targetAssignment.section,
          },
        },
      });
      if (!facultyAssignment) {
        throw new ForbiddenException(
          'You are not authorized to download files for this assignment',
        );
      }
    } else if (userRole === Role.STUDENT) {
      const student = await this.prisma.studentProfile.findUnique({
        where: { userId },
      });
      if (!student) {
        throw new ForbiddenException('Student profile not found');
      }

      if (attachmentAssignment) {
        if (
          attachmentAssignment.status !== AssignmentStatus.PUBLISHED ||
          attachmentAssignment.section !== student.section
        ) {
          throw new ForbiddenException(
            'You are not authorized to download this assignment attachment',
          );
        }
      } else if (submissionRef) {
        if (submissionRef.studentId !== student.id) {
          throw new ForbiddenException(
            'You are not authorized to download another student’s submission',
          );
        }
      } else {
        throw new ForbiddenException('Access denied');
      }
    } else {
      throw new ForbiddenException('Insufficient permissions');
    }

    const stream = await this.storage.openReadStream(file.storageKey);

    await this.prisma.auditLog
      .create({
        data: {
          actorUserId: userId,
          action: 'ASSIGNMENT_FILE_DOWNLOAD',
          resource: 'AssignmentFile',
          resourceId: file.id,
          ipAddress,
          metadata: {
            assignmentId: targetAssignment.id,
            fileType: file.fileType,
          },
        },
      })
      .catch(() => undefined);

    const safeExt = file.fileType === 'docx' ? 'docx' : 'pdf';
    return {
      stream,
      mimeType: file.mimeType,
      fileName: sanitizeDownloadFilename(file.originalName, safeExt),
      sizeBytes: file.sizeBytes,
    };
  }
}
