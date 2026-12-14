import { INestApplication } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import Redis from 'ioredis';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { createSecurityTestApp } from '../helpers/test-app';

describe('Phase 4 Security E2E: Input Validation, Marks Authority & Attendance Uniqueness', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;

  const origin = 'http://localhost:5173';
  const password = 'Phase4Test@Password123';
  const emails = {
    student: 'p4.student@abes.ac.in',
    faculty: 'p4.faculty@abes.ac.in',
    admin: 'p4.admin@abes.ac.in',
  };

  let subjectId = '';
  let studentProfileId = '';

  beforeAll(async () => {
    const setup = await createSecurityTestApp();
    app = setup.app;
    prisma = setup.prisma;
    redis = setup.redis;

    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.subject.deleteMany({ where: { code: 'P4SEC1' } });

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const [stu, fac] = await Promise.all([
      prisma.user.create({
        data: {
          email: emails.student,
          passwordHash,
          role: Role.STUDENT,
          studentProfile: {
            create: {
              rollNumber: 'P4STU01',
              fullName: 'Phase4 Student',
              section: 'P4-A',
              labGroup: 'G1',
              electiveCode: 'P4SEC1',
              semester: 'Semester III',
              session: '2026-27',
              timetableEffectiveFrom: '2026-08-01',
              classroom: 'R1',
            },
          },
        },
        include: { studentProfile: true },
      }),
      prisma.user.create({
        data: {
          email: emails.faculty,
          passwordHash,
          role: Role.FACULTY,
          facultyProfile: {
            create: {
              employeeCode: 'P4FAC01',
              fullName: 'Phase4 Faculty',
              department: 'CSE',
            },
          },
        },
        include: { facultyProfile: true },
      }),
      prisma.user.create({
        data: { email: emails.admin, passwordHash, role: Role.ADMIN },
      }),
    ]);

    studentProfileId = stu.studentProfile!.id;
    const subject = await prisma.subject.create({
      data: { code: 'P4SEC1', name: 'Validation Security', credits: 4 },
    });
    subjectId = subject.id;

    await prisma.facultyAssignment.create({
      data: {
        facultyId: fac.facultyProfile!.id,
        subjectId,
        section: 'P4-A',
      },
    });

    await prisma.semesterResult.createMany({
      data: [
        {
          studentId: studentProfileId,
          semester: 'Semester I',
          academicYear: '2025',
          publishedOn: 'Published',
          isCurrent: false,
          maxMarksPerSubject: 100,
        },
        {
          studentId: studentProfileId,
          semester: 'Semester III',
          academicYear: '2026',
          publishedOn: 'Active',
          isCurrent: true,
          maxMarksPerSubject: 15,
        },
      ],
    });
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.subject.deleteMany({ where: { code: 'P4SEC1' } });
    const testKeys = await redis.keys('erp:test:sess:*');
    if (testKeys.length > 0) {
      await redis.del(...testKeys);
    }
    await app.close();
  });

  async function loginAs(email: string) {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/auth/login').send({ email, password }).expect(200);
    return agent;
  }

  it('enforces authoritative DB max marks and rejects negative/oversized/completed-semester marks', async () => {
    const facAgent = await loginAs(emails.faculty);

    // Negative marks rejected
    await facAgent
      .patch('/api/faculty/marks')
      .set('Origin', origin)
      .send({
        studentRollNumber: 'P4STU01',
        subjectCode: 'P4SEC1',
        semester: 'Semester III',
        obtained: -1,
      })
      .expect(400);

    // Tampered client max=100 cannot allow obtained=20 against DB max=15
    await facAgent
      .patch('/api/faculty/marks')
      .set('Origin', origin)
      .send({
        studentRollNumber: 'P4STU01',
        subjectCode: 'P4SEC1',
        semester: 'Semester III',
        obtained: 20,
        max: 100,
      })
      .expect(400);

    // Completed semester (isCurrent: false) cannot be mutated
    await facAgent
      .patch('/api/faculty/marks')
      .set('Origin', origin)
      .send({
        studentRollNumber: 'P4STU01',
        subjectCode: 'P4SEC1',
        semester: 'Semester I',
        obtained: 80,
      })
      .expect(400);

    // Valid obtained=13 with tampered max=999 persists authoritative max=15
    const saved = await facAgent
      .patch('/api/faculty/marks')
      .set('Origin', origin)
      .send({
        studentRollNumber: 'P4STU01',
        subjectCode: 'P4SEC1',
        semester: 'Semester III',
        obtained: 13,
        max: 999,
      })
      .expect(200);

    expect(saved.body.obtained).toBe(13);
    expect(saved.body.max).toBe(15);
  });

  it('requires date/timeSlot, rejects duplicate session attendance via DB constraint, and preserves correction workflow', async () => {
    const facAgent = await loginAs(emails.faculty);

    // Missing date/timeSlot rejected with 400
    await facAgent
      .post('/api/faculty/attendance/session')
      .set('Origin', origin)
      .send({
        section: 'P4-A',
        subjectCode: 'P4SEC1',
        records: [{ studentRollNumber: 'P4STU01', status: 'PRESENT' }],
      })
      .expect(400);

    // Invalid calendar date rejected with 400
    await facAgent
      .post('/api/faculty/attendance/session')
      .set('Origin', origin)
      .send({
        section: 'P4-A',
        subjectCode: 'P4SEC1',
        date: '2026-02-30',
        timeSlot: 'P1 • 08.50-09.40',
        records: [{ studentRollNumber: 'P4STU01', status: 'PRESENT' }],
      })
      .expect(400);

    // First session submission succeeds (201)
    const sessionPayload = {
      section: 'P4-A',
      subjectCode: 'P4SEC1',
      date: '2026-12-14',
      timeSlot: 'P1 • 08.50-09.40',
      records: [{ studentRollNumber: 'P4STU01', status: 'PRESENT' }],
    };
    await facAgent
      .post('/api/faculty/attendance/session')
      .set('Origin', origin)
      .send(sessionPayload)
      .expect(201);

    // Sequential duplicate submission rejected with 409 Conflict
    await facAgent
      .post('/api/faculty/attendance/session')
      .set('Origin', origin)
      .send(sessionPayload)
      .expect(409);

    // Verify AttendanceSummary incremented only once
    const summaryAfterDup = await prisma.attendanceSummary.findUniqueOrThrow({
      where: { studentId_subjectId: { studentId: studentProfileId, subjectId } },
    });
    expect(summaryAfterDup.total).toBe(1);
    expect(summaryAfterDup.present).toBe(1);

    // Invalid attendance total (negative or inconsistent) rejected with 400
    await facAgent
      .patch('/api/faculty/attendance')
      .set('Origin', origin)
      .send({
        studentRollNumber: 'P4STU01',
        subjectCode: 'P4SEC1',
        total: -1,
        present: -1,
        absent: 0,
      })
      .expect(400);

    await facAgent
      .patch('/api/faculty/attendance')
      .set('Origin', origin)
      .send({
        studentRollNumber: 'P4STU01',
        subjectCode: 'P4SEC1',
        total: 5,
        present: 3,
        absent: 1,
      })
      .expect(400);

    // Legitimate attendance correction workflow succeeds (200)
    const corrected = await facAgent
      .patch('/api/faculty/attendance')
      .set('Origin', origin)
      .send({
        studentRollNumber: 'P4STU01',
        subjectCode: 'P4SEC1',
        total: 1,
        present: 0,
        absent: 1,
      })
      .expect(200);
    expect(corrected.body.present).toBe(0);
    expect(corrected.body.absent).toBe(1);
  });

  it('rejects invalid admin pagination and query inputs with 400', async () => {
    const adminAgent = await loginAs(emails.admin);

    await adminAgent.get('/api/admin/audit-logs?limit=-1').expect(400);
    await adminAgent.get('/api/admin/audit-logs?limit=0').expect(400);
    await adminAgent.get('/api/admin/audit-logs?limit=201').expect(400);
    await adminAgent.get('/api/admin/audit-logs?limit=abc').expect(400);
    await adminAgent.get('/api/admin/audit-logs?limit=1.5').expect(400);
    await adminAgent.get('/api/admin/audit-logs?page=0').expect(400);
    await adminAgent.get('/api/admin/audit-logs?unknownParam=1').expect(400);

    await adminAgent.get('/api/admin/users?limit=-5').expect(400);
    await adminAgent.get('/api/admin/users?limit=101').expect(400);
    await adminAgent.get('/api/admin/users?page=0').expect(400);
    await adminAgent.get('/api/admin/users?limit=xyz').expect(400);

    await adminAgent
      .get(`/api/admin/faculty-assignments?section=${'S'.repeat(33)}`)
      .expect(400);

    await adminAgent.get('/api/admin/audit-logs?limit=10&page=1').expect(200);
  });
});
