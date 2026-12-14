import { INestApplication } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import Redis from 'ioredis';
import request from 'supertest';
import {
  DOCX_MIME,
  MAX_ASSIGNMENT_FILE_BYTES,
  PDF_MIME,
} from '../../src/assignments/assignment-file-validator';
import { PrismaService } from '../../src/prisma/prisma.service';
import { createSecurityTestApp } from '../helpers/test-app';
import {
  buildValidDocxBuffer,
  buildValidPdfBuffer,
} from '../helpers/assignment-fixtures';

describe('Phase 5 Security E2E: Assignment Upload, Submission, Grading & Download', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;
  let storageDir = '';

  const origin = 'http://localhost:5173';
  const password = 'Phase5Test@Password123';
  const emails = {
    stuA1: 'p5.stu.a1@abes.ac.in',
    stuA2: 'p5.stu.a2@abes.ac.in',
    stuB1: 'p5.stu.b1@abes.ac.in',
    facA: 'p5.fac.a@abes.ac.in',
    facB: 'p5.fac.b@abes.ac.in',
  };

  let createdAssignmentId = '';
  let attachmentFileId = '';
  let stuA1FileId = '';
  let stuA1V1FileId = '';

  beforeAll(async () => {
    storageDir = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), 'erp-p5-e2e-'),
    );
    process.env.ASSIGNMENT_STORAGE_DIR = storageDir;

    const setup = await createSecurityTestApp();
    app = setup.app;
    prisma = setup.prisma;
    redis = setup.redis;

    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.subject.deleteMany({
      where: { code: { in: ['P5SEC1', 'P5SEC2'] } },
    });

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const [, , , facA, facB] = await Promise.all([
      prisma.user.create({
        data: {
          email: emails.stuA1,
          passwordHash,
          role: Role.STUDENT,
          studentProfile: {
            create: {
              rollNumber: 'P5STUA1',
              fullName: 'Phase5 Student A1',
              section: 'P5-A',
              labGroup: 'G1',
              electiveCode: 'P5SEC1',
              semester: 'III',
              session: '2026-27',
              timetableEffectiveFrom: '2026-08-01',
              classroom: 'R1',
            },
          },
        },
      }),
      prisma.user.create({
        data: {
          email: emails.stuA2,
          passwordHash,
          role: Role.STUDENT,
          studentProfile: {
            create: {
              rollNumber: 'P5STUA2',
              fullName: 'Phase5 Student A2',
              section: 'P5-A',
              labGroup: 'G1',
              electiveCode: 'P5SEC1',
              semester: 'III',
              session: '2026-27',
              timetableEffectiveFrom: '2026-08-01',
              classroom: 'R1',
            },
          },
        },
      }),
      prisma.user.create({
        data: {
          email: emails.stuB1,
          passwordHash,
          role: Role.STUDENT,
          studentProfile: {
            create: {
              rollNumber: 'P5STUB1',
              fullName: 'Phase5 Student B1',
              section: 'P5-B',
              labGroup: 'G2',
              electiveCode: 'P5SEC2',
              semester: 'III',
              session: '2026-27',
              timetableEffectiveFrom: '2026-08-01',
              classroom: 'R2',
            },
          },
        },
      }),
      prisma.user.create({
        data: {
          email: emails.facA,
          passwordHash,
          role: Role.FACULTY,
          facultyProfile: {
            create: {
              employeeCode: 'P5FACA',
              fullName: 'Phase5 Faculty A',
              department: 'CSE',
            },
          },
        },
        include: { facultyProfile: true },
      }),
      prisma.user.create({
        data: {
          email: emails.facB,
          passwordHash,
          role: Role.FACULTY,
          facultyProfile: {
            create: {
              employeeCode: 'P5FACB',
              fullName: 'Phase5 Faculty B',
              department: 'CSE',
            },
          },
        },
        include: { facultyProfile: true },
      }),
    ]);

    const [sub1, sub2] = await Promise.all([
      prisma.subject.create({
        data: { code: 'P5SEC1', name: 'Secure File Handling', credits: 4 },
      }),
      prisma.subject.create({
        data: { code: 'P5SEC2', name: 'Other Section Subject', credits: 4 },
      }),
    ]);

    await prisma.facultyAssignment.createMany({
      data: [
        { facultyId: facA.facultyProfile!.id, subjectId: sub1.id, section: 'P5-A' },
        { facultyId: facB.facultyProfile!.id, subjectId: sub2.id, section: 'P5-B' },
      ],
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.subject.deleteMany({
      where: { code: { in: ['P5SEC1', 'P5SEC2'] } },
    });
    await prisma.assignmentFile.deleteMany({
      where: { uploadedByUserId: { not: '' } },
    }).catch(() => undefined);
    const testKeys = await redis.keys('erp:test:sess:*');
    if (testKeys.length > 0) {
      await redis.del(...testKeys);
    }
    delete process.env.ASSIGNMENT_STORAGE_DIR;
    await app.close();
    await fs.promises.rm(storageDir, { recursive: true, force: true });
  });

  async function loginAs(email: string) {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/auth/login').send({ email, password }).expect(200);
    return agent;
  }

  it('allows authorized faculty to create assignments with valid PDF/DOCX and blocks invalid uploads & unauthorized faculty', async () => {
    const facAAgent = await loginAs(emails.facA);
    const facBAgent = await loginAs(emails.facB);
    const futureDeadline = new Date(Date.now() + 3 * 86400_000).toISOString();

    const validPayload = {
      title: 'Secure Upload Lab',
      description: 'Submit validated report',
      instructions: 'PDF or DOCX only',
      section: 'P5-A',
      subjectCode: 'P5SEC1',
      deadline: futureDeadline,
      maxMarks: 20,
      status: 'published',
      allowResubmission: true,
      allowLateSubmission: false,
    };

    // Unauthorized Faculty B cannot create assignment for P5-A / P5SEC1
    await facBAgent
      .post('/api/faculty/assignments')
      .set('Origin', origin)
      .field('payload', JSON.stringify(validPayload))
      .expect(403);

    // Invalid file extension rejected
    await facAAgent
      .post('/api/faculty/assignments')
      .set('Origin', origin)
      .field('payload', JSON.stringify(validPayload))
      .attach('attachment', buildValidPdfBuffer(), {
        filename: 'evil.exe',
        contentType: PDF_MIME,
      })
      .expect(400);

    // Forged MIME type rejected
    await facAAgent
      .post('/api/faculty/assignments')
      .set('Origin', origin)
      .field('payload', JSON.stringify(validPayload))
      .attach('attachment', buildValidPdfBuffer(), {
        filename: 'forged.pdf',
        contentType: 'text/html',
      })
      .expect(400);

    // Malformed PDF rejected
    await facAAgent
      .post('/api/faculty/assignments')
      .set('Origin', origin)
      .field('payload', JSON.stringify(validPayload))
      .attach('attachment', Buffer.from('not a pdf'), {
        filename: 'bad.pdf',
        contentType: PDF_MIME,
      })
      .expect(400);

    // Oversized file (> 10 MB) rejected with 413
    const hugeBuf = Buffer.alloc(MAX_ASSIGNMENT_FILE_BYTES + 128, 0x41);
    await facAAgent
      .post('/api/faculty/assignments')
      .set('Origin', origin)
      .field('payload', JSON.stringify(validPayload))
      .attach('attachment', hugeBuf, {
        filename: 'huge.pdf',
        contentType: PDF_MIME,
      })
      .expect(413);

    // Valid PDF upload succeeds
    const createdRes = await facAAgent
      .post('/api/faculty/assignments')
      .set('Origin', origin)
      .field('payload', JSON.stringify(validPayload))
      .attach('attachment', buildValidPdfBuffer(), {
        filename: '../../spec.pdf',
        contentType: PDF_MIME,
      })
      .expect(201);

    createdAssignmentId = createdRes.body.id;
    attachmentFileId = createdRes.body.attachment.fileId;
    expect(createdRes.body.attachment.fileName).toBe('spec.pdf');

    // Verify stored file exists inside storageDir under UUID key (not original name)
    const filesOnDisk = await fs.promises.readdir(storageDir);
    expect(filesOnDisk.some((f) => f.endsWith('.pdf'))).toBe(true);
    expect(filesOnDisk.includes('spec.pdf')).toBe(false);
  });

  it('derives student identity from session, validates DOCX submissions, preserves version history, and blocks IDOR', async () => {
    const stuA1Agent = await loginAs(emails.stuA1);
    const stuA2Agent = await loginAs(emails.stuA2);
    const stuB1Agent = await loginAs(emails.stuB1);
    const facAAgent = await loginAs(emails.facA);
    const facBAgent = await loginAs(emails.facB);

    // Student B1 (P5-B) cannot see or submit to P5-A assignment
    const stuBList = await stuB1Agent.get('/api/student/assignments').expect(200);
    expect(stuBList.body).toHaveLength(0);

    await stuB1Agent
      .post(`/api/student/assignments/${createdAssignmentId}/submit`)
      .set('Origin', origin)
      .attach('file', buildValidDocxBuffer(), {
        filename: 'cross-section.docx',
        contentType: DOCX_MIME,
      })
      .expect(403);

    // Student A1 submits Attempt 1 (DOCX), passing spoofed studentRollNumber that MUST be ignored
    const sub1 = await stuA1Agent
      .post(`/api/student/assignments/${createdAssignmentId}/submit`)
      .set('Origin', origin)
      .field('studentRollNumber', 'P5STUA2')
      .attach('file', buildValidDocxBuffer(), {
        filename: 'attempt1.docx',
        contentType: DOCX_MIME,
      })
      .expect(201);

    stuA1V1FileId = sub1.body.file.fileId;
    expect(sub1.body.attemptCount).toBe(1);

    // Resubmission Attempt 2 (PDF) preserves v1 in AssignmentSubmissionVersion
    const sub2 = await stuA1Agent
      .post(`/api/student/assignments/${createdAssignmentId}/submit`)
      .set('Origin', origin)
      .attach('file', buildValidPdfBuffer(), {
        filename: 'attempt2.pdf',
        contentType: PDF_MIME,
      })
      .expect(201);

    stuA1FileId = sub2.body.file.fileId;
    expect(sub2.body.attemptCount).toBe(2);

    const versions = await prisma.assignmentSubmissionVersion.findMany({
      where: { submissionId: sub2.body.id },
      orderBy: { attemptNumber: 'asc' },
    });
    expect(versions).toHaveLength(2);
    expect(versions[0].fileId).toBe(stuA1V1FileId);
    expect(versions[1].fileId).toBe(stuA1FileId);

    // Student A2 cannot see Student A1's submission in list
    const stuA2List = await stuA2Agent.get('/api/student/assignments').expect(200);
    expect(stuA2List.body[0].mySubmission).toBeNull();

    // Download authorization checks:
    // Unauthenticated -> 401
    await request(app.getHttpServer())
      .get(`/api/assignments/files/${attachmentFileId}`)
      .expect(401);

    // Student A1 can download assignment attachment & own submission with safe headers
    const attDl = await stuA1Agent
      .get(`/api/assignments/files/${attachmentFileId}`)
      .expect(200);
    expect(attDl.headers['x-content-type-options']).toBe('nosniff');
    expect(attDl.headers['content-disposition']).toBe('attachment; filename="spec.pdf"');

    await stuA1Agent
      .get(`/api/assignments/files/${stuA1FileId}`)
      .expect(200);

    // Student A2 (same section) CANNOT download Student A1's submission -> 403
    await stuA2Agent
      .get(`/api/assignments/files/${stuA1FileId}`)
      .expect(403);

    // Student B1 (other section) CANNOT download assignment attachment -> 403
    await stuB1Agent
      .get(`/api/assignments/files/${attachmentFileId}`)
      .expect(403);

    // Faculty B CANNOT download Faculty A's assignment attachment or Student A1's submission -> 403
    await facBAgent
      .get(`/api/assignments/files/${attachmentFileId}`)
      .expect(403);
    await facBAgent
      .get(`/api/assignments/files/${stuA1FileId}`)
      .expect(403);

    // Faculty A CAN download Student A1's submission
    await facAAgent
      .get(`/api/assignments/files/${stuA1FileId}`)
      .expect(200);

    // Path traversal attempt on fileId param -> 404 (never touches disk)
    await facAAgent
      .get('/api/assignments/files/..%2F..%2Fetc%2Fpasswd')
      .expect(404);
  });

  it('enforces faculty evaluation ownership, authoritative maxMarks, unpublished-grade isolation, and expired deadlines', async () => {
    const facAAgent = await loginAs(emails.facA);
    const facBAgent = await loginAs(emails.facB);
    const stuA1Agent = await loginAs(emails.stuA1);

    // Faculty B cannot evaluate Faculty A's assignment -> 403
    await facBAgent
      .post(`/api/faculty/assignments/${createdAssignmentId}/evaluate`)
      .set('Origin', origin)
      .send({ studentRollNumber: 'P5STUA1', obtainedMarks: 15, feedback: 'Hijack' })
      .expect(403);

    // Student cannot evaluate -> 403
    await stuA1Agent
      .post(`/api/faculty/assignments/${createdAssignmentId}/evaluate`)
      .set('Origin', origin)
      .send({ studentRollNumber: 'P5STUA1', obtainedMarks: 20, feedback: 'Self-grade' })
      .expect(403);

    // Invalid negative or > maxMarks grades rejected -> 400
    await facAAgent
      .post(`/api/faculty/assignments/${createdAssignmentId}/evaluate`)
      .set('Origin', origin)
      .send({ studentRollNumber: 'P5STUA1', obtainedMarks: -2 })
      .expect(400);

    await facAAgent
      .post(`/api/faculty/assignments/${createdAssignmentId}/evaluate`)
      .set('Origin', origin)
      .send({ studentRollNumber: 'P5STUA1', obtainedMarks: 25 })
      .expect(400);

    // Draft evaluation (publishEvaluation: false) is hidden from student view
    await facAAgent
      .post(`/api/faculty/assignments/${createdAssignmentId}/evaluate`)
      .set('Origin', origin)
      .send({
        studentRollNumber: 'P5STUA1',
        obtainedMarks: 18,
        feedback: 'Draft feedback',
        publishEvaluation: false,
      })
      .expect(200);

    const beforePublish = await stuA1Agent
      .get('/api/student/assignments')
      .expect(200);
    expect(beforePublish.body[0].mySubmission.evaluation.obtainedMarks).toBeNull();
    expect(beforePublish.body[0].mySubmission.evaluation.feedback).toBe('');

    // Publish evaluations -> visible to student and locked for further edits
    await facAAgent
      .patch(`/api/faculty/assignments/${createdAssignmentId}/publish-evaluations`)
      .set('Origin', origin)
      .send({ publish: true })
      .expect(200);

    const afterPublish = await stuA1Agent
      .get('/api/student/assignments')
      .expect(200);
    expect(afterPublish.body[0].mySubmission.evaluation.obtainedMarks).toBe(18);
    expect(afterPublish.body[0].mySubmission.evaluation.grade).toBe('A+');

    await facAAgent
      .post(`/api/faculty/assignments/${createdAssignmentId}/evaluate`)
      .set('Origin', origin)
      .send({ studentRollNumber: 'P5STUA1', obtainedMarks: 19 })
      .expect(400);

    // Expired deadline with allowLateSubmission: false rejects Student A2 submission
    await prisma.assignment.update({
      where: { id: createdAssignmentId },
      data: {
        deadline: new Date(Date.now() - 3600_000),
        evaluationsLocked: false,
      },
    });

    await stuA1Agent.get('/api/auth/me').expect(200);
    const stuA2Agent = await loginAs(emails.stuA2);
    await stuA2Agent
      .post(`/api/student/assignments/${createdAssignmentId}/submit`)
      .set('Origin', origin)
      .attach('file', buildValidPdfBuffer(), {
        filename: 'late.pdf',
        contentType: PDF_MIME,
      })
      .expect(400);
  });
});
