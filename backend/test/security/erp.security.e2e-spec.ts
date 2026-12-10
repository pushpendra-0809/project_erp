import { INestApplication } from '@nestjs/common';
import { ClassType, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import Redis from 'ioredis';
import request from 'supertest';
import { PrismaService } from '../../src/prisma/prisma.service';
import { createSecurityTestApp } from '../helpers/test-app';

describe('Phase 7 Security E2E Suite (RBAC, IDOR, SQLi, XSS, Session, CSRF, Audit)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;

  const password = 'SecTest@Password123';
  const emails = {
    studentA: 'sec.student.a@abes.ac.in',
    studentB: 'sec.student.b@abes.ac.in',
    facultyA: 'sec.faculty.a@abes.ac.in',
    facultyB: 'sec.faculty.b@abes.ac.in',
    admin: 'sec.admin@abes.ac.in',
  };

  let subject1Id = '';
  let subject2Id = '';
  let studentAId = '';
  let studentBId = '';

  beforeAll(async () => {
    const setup = await createSecurityTestApp();
    app = setup.app;
    prisma = setup.prisma;
    redis = setup.redis;

    // Clean any leftover test records from interrupted runs.
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.subject.deleteMany({
      where: { code: { in: ['SEC301', 'SEC302'] } },
    });

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    const [stuA, stuB, facA, facB] = await Promise.all([
      prisma.user.create({
        data: {
          email: emails.studentA,
          passwordHash,
          role: Role.STUDENT,
          studentProfile: {
            create: {
              rollNumber: 'SECA001',
              fullName: 'Sec Student A',
              section: 'SEC-A',
              labGroup: 'G1',
              electiveCode: 'SEC302',
              semester: 'Semester III',
              session: '2026-27',
              timetableEffectiveFrom: 'Test',
              classroom: 'Room 1',
            },
          },
        },
        include: { studentProfile: true },
      }),
      prisma.user.create({
        data: {
          email: emails.studentB,
          passwordHash,
          role: Role.STUDENT,
          studentProfile: {
            create: {
              rollNumber: 'SECB002',
              fullName: 'Sec Student B',
              section: 'SEC-B',
              labGroup: 'G2',
              electiveCode: 'SEC302',
              semester: 'Semester III',
              session: '2026-27',
              timetableEffectiveFrom: 'Test',
              classroom: 'Room 2',
            },
          },
        },
        include: { studentProfile: true },
      }),
      prisma.user.create({
        data: {
          email: emails.facultyA,
          passwordHash,
          role: Role.FACULTY,
          facultyProfile: {
            create: {
              employeeCode: 'SECFAC01',
              fullName: 'Sec Faculty A',
              department: 'CSE',
            },
          },
        },
        include: { facultyProfile: true },
      }),
      prisma.user.create({
        data: {
          email: emails.facultyB,
          passwordHash,
          role: Role.FACULTY,
          facultyProfile: {
            create: {
              employeeCode: 'SECFAC02',
              fullName: 'Sec Faculty B',
              department: 'CSE',
            },
          },
        },
        include: { facultyProfile: true },
      }),
      prisma.user.create({
        data: {
          email: emails.admin,
          passwordHash,
          role: Role.ADMIN,
        },
      }),
    ]);

    studentAId = stuA.studentProfile!.id;
    studentBId = stuB.studentProfile!.id;

    const sub1 = await prisma.subject.create({
      data: { code: 'SEC301', name: 'Security Engineering', credits: 4 },
    });
    const sub2 = await prisma.subject.create({
      data: { code: 'SEC302', name: 'Cryptography', credits: 3 },
    });
    subject1Id = sub1.id;
    subject2Id = sub2.id;

    // Faculty A only owns (SEC-A, SEC301); Faculty B only owns (SEC-B, SEC302).
    await prisma.facultyAssignment.createMany({
      data: [
        {
          facultyId: facA.facultyProfile!.id,
          subjectId: subject1Id,
          section: 'SEC-A',
        },
        {
          facultyId: facB.facultyProfile!.id,
          subjectId: subject2Id,
          section: 'SEC-B',
        },
      ],
    });

    await prisma.attendanceSummary.createMany({
      data: [
        {
          studentId: studentAId,
          subjectId: subject1Id,
          total: 20,
          present: 18,
          absent: 2,
        },
        {
          studentId: studentBId,
          subjectId: subject2Id,
          total: 20,
          present: 15,
          absent: 5,
        },
      ],
    });

    await prisma.semesterResult.create({
      data: {
        studentId: studentAId,
        semester: 'Semester III',
        academicYear: '2026',
        publishedOn: 'Test',
        isCurrent: true,
        assessmentLabel: 'Mid Term 1',
        maxMarksPerSubject: 15,
        subjects: {
          create: [
            {
              code: 'SEC301',
              name: 'Security Engineering',
              obtained: 12,
              max: 15,
            },
          ],
        },
      },
    });
  }, 30000);

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.subject.deleteMany({
      where: { code: { in: ['SEC301', 'SEC302'] } },
    });
    const testKeys = await redis.keys('erp:test:sess:*');
    if (testKeys.length > 0) {
      await redis.del(...testKeys);
    }
    await app.close();
  });

  async function loginAs(email: string) {
    const agent = request.agent(app.getHttpServer());
    const res = await agent
      .post('/api/auth/login')
      .send({ email, password })
      .expect(200);
    return { agent, res };
  }

  describe('Workstream 1 & 2: RBAC Matrix & IDOR Isolation', () => {
    it('rejects unauthenticated access across Student, Faculty, and Admin APIs with 401', async () => {
      const srv = app.getHttpServer();
      await request(srv).get('/api/auth/me').expect(401);
      await request(srv).get('/api/student/dashboard').expect(401);
      await request(srv).get('/api/student/profile').expect(401);
      await request(srv).get('/api/student/calendar').expect(401);
      await request(srv).get('/api/faculty/me').expect(401);
      await request(srv).get('/api/admin/audit-logs').expect(401);
    });

    it('isolates Student A to own profile/dashboard and rejects Student access to Faculty/Admin', async () => {
      const { agent } = await loginAs(emails.studentA);

      const profileRes = await agent.get('/api/student/profile').expect(200);
      expect(profileRes.body.rollNumber).toBe('SECA001');
      expect(profileRes.headers['cache-control']).toContain('no-store');

      // Even if a student passes another student's ID in query params, only Student A is returned.
      const idorRes = await agent
        .get(`/api/student/profile?studentId=${studentBId}&rollNumber=SECB002`)
        .expect(200);
      expect(idorRes.body.rollNumber).toBe('SECA001');

      await agent.get('/api/faculty/me').expect(403);
      await agent.get('/api/admin/audit-logs').expect(403);
      await agent
        .patch('/api/faculty/attendance')
        .send({
          studentRollNumber: 'SECA001',
          subjectCode: 'SEC301',
          total: 20,
          present: 20,
          absent: 0,
        })
        .expect(403);
    });

    it('blocks unassigned Faculty B from reading or mutating Student A and keeps DB unchanged', async () => {
      const { agent: facBAgent } = await loginAs(emails.facultyB);

      await facBAgent
        .get('/api/faculty/students?section=SEC-A&subjectCode=SEC301')
        .expect(403);

      await facBAgent
        .patch('/api/faculty/attendance')
        .send({
          studentRollNumber: 'SECA001',
          subjectCode: 'SEC301',
          total: 25,
          present: 25,
          absent: 0,
        })
        .expect(403);

      await facBAgent
        .patch('/api/faculty/marks')
        .send({
          studentRollNumber: 'SECA001',
          subjectCode: 'SEC301',
          semester: 'Semester III',
          obtained: 15,
          max: 15,
        })
        .expect(403);

      // Verify DB was NOT modified.
      const att = await prisma.attendanceSummary.findUnique({
        where: {
          studentId_subjectId: {
            studentId: studentAId,
            subjectId: subject1Id,
          },
        },
      });
      expect(att?.present).toBe(18);
      expect(att?.total).toBe(20);
    });

    it('explicitly denies Admin access to Student-only and Faculty-only endpoints', async () => {
      const { agent: adminAgent } = await loginAs(emails.admin);

      await adminAgent.get('/api/student/dashboard').expect(403);
      await adminAgent.get('/api/faculty/me').expect(403);
      await adminAgent.get('/api/admin/audit-logs').expect(200);
    });
  });

  describe('Workstream 3 & 4: Input Validation, SQLi & Stored XSS Bounds', () => {
    it('rejects mass assignment, SQLi shapes, and out-of-bounds payloads', async () => {
      const srv = app.getHttpServer();

      // Mass assignment / unexpected property rejected by forbidNonWhitelisted.
      await request(srv)
        .post('/api/auth/login')
        .send({ email: emails.studentA, password, role: 'ADMIN' })
        .expect(400);

      // SQL injection string in email rejected by @IsEmail().
      await request(srv)
        .post('/api/auth/login')
        .send({ email: "' OR 1=1 --", password })
        .expect(400);

      const { agent: facAAgent } = await loginAs(emails.facultyA);

      // Present + absent != total rejected (400).
      await facAAgent
        .patch('/api/faculty/attendance')
        .send({
          studentRollNumber: 'SECA001',
          subjectCode: 'SEC301',
          total: 20,
          present: 19,
          absent: 5,
        })
        .expect(400);

      // Oversized string rejected (400).
      await facAAgent
        .get(`/api/faculty/students?section=${'A'.repeat(64)}&subjectCode=SEC301`)
        .expect(400);

      // Obtained > max rejected (400).
      await facAAgent
        .patch('/api/faculty/marks')
        .send({
          studentRollNumber: 'SECA001',
          subjectCode: 'SEC301',
          semester: 'Semester III',
          obtained: 20,
          max: 15,
        })
        .expect(400);
    });

    it('safely handles XSS-like strings in parameterized admin timetable upserts without execution', async () => {
      const { agent: adminAgent } = await loginAs(emails.admin);
      const xssPayload = '<script>alert(1)</script>';

      const res = await adminAgent
        .put('/api/admin/timetable')
        .send({
          section: 'SEC-A',
          dayOfWeek: 'Monday',
          periodNumber: 8,
          timeRange: '3.40-4.30',
          subjectCode: 'SEC301',
          facultyName: xssPayload,
          room: 'Room 101',
          type: ClassType.THEORY,
        })
        .expect(200);

      expect(res.body.facultyName).toBe(xssPayload);

      // Cleanup slot created during test.
      await prisma.timetableSlot.delete({ where: { id: res.body.id } });
    });
  });

  describe('Workstream 5: Session Fixation, Cookie Flags, Logout & CSRF', () => {
    it('sets HttpOnly & SameSite=Lax cookie, regenerates session on login, and invalidates on logout', async () => {
      const agent = request.agent(app.getHttpServer());

      const login1 = await agent
        .post('/api/auth/login')
        .send({ email: emails.studentA, password })
        .expect(200);

      const cookies1 = login1.headers['set-cookie'] as unknown as string[];
      expect(cookies1[0]).toContain('HttpOnly');
      expect(cookies1[0]).toContain('SameSite=Lax');

      // Second login rotates the session cookie value (fixation prevention).
      const login2 = await agent
        .post('/api/auth/login')
        .send({ email: emails.studentA, password })
        .expect(200);
      const cookies2 = login2.headers['set-cookie'] as unknown as string[];
      expect(cookies2[0]).not.toBe(cookies1[0]);

      // Logout invalidates the session; reusing old cookie returns 401.
      await agent.post('/api/auth/logout').expect(200);
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', cookies2)
        .expect(401);

      // Tampered cookie is rejected.
      await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', ['erp.sid=s%3Atampered.invalidsig'])
        .expect(401);
    });

    it('rejects cross-origin and cross-site state-changing requests via CsrfOriginGuard', async () => {
      const { agent } = await loginAs(emails.facultyA);

      await agent
        .patch('/api/faculty/attendance')
        .set('Origin', 'https://evil.example')
        .send({
          studentRollNumber: 'SECA001',
          subjectCode: 'SEC301',
          total: 20,
          present: 18,
          absent: 2,
        })
        .expect(403);

      await agent
        .post('/api/auth/logout')
        .set('Sec-Fetch-Site', 'cross-site')
        .expect(403);
    });
  });

  describe('Workstream 6: Transactional Audit Integrity', () => {
    it('creates exactly one AuditLog entry with before/after state on valid update and none on failure', async () => {
      const { agent: facAAgent } = await loginAs(emails.facultyA);

      const beforeCount = await prisma.auditLog.count({
        where: { action: 'FACULTY_MARKS_UPDATE' },
      });

      await facAAgent
        .patch('/api/faculty/marks')
        .send({
          studentRollNumber: 'SECA001',
          subjectCode: 'SEC301',
          semester: 'Semester III',
          obtained: 14,
          max: 15,
        })
        .expect(200);

      const afterCount = await prisma.auditLog.count({
        where: { action: 'FACULTY_MARKS_UPDATE' },
      });
      expect(afterCount).toBe(beforeCount + 1);

      const latestAudit = await prisma.auditLog.findFirst({
        where: { action: 'FACULTY_MARKS_UPDATE' },
        orderBy: { createdAt: 'desc' },
      });
      expect(latestAudit?.metadata).toMatchObject({
        studentRollNumber: 'SECA001',
        subjectCode: 'SEC301',
        previousObtained: 12,
        nextObtained: 14,
      });

      // Rejected update must NOT create an audit entry.
      await facAAgent
        .patch('/api/faculty/marks')
        .send({
          studentRollNumber: 'SECA001',
          subjectCode: 'SEC301',
          semester: 'Semester III',
          obtained: 99,
          max: 15,
        })
        .expect(400);

      const countAfterFailure = await prisma.auditLog.count({
        where: { action: 'FACULTY_MARKS_UPDATE' },
      });
      expect(countAfterFailure).toBe(afterCount);
    });
  });
});
