import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash } from 'node:crypto';
import Redis from 'ioredis';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';
import { REDIS_CLIENT } from '../../src/redis/redis.module';

describe('Phase 2 Security E2E: Login Brute-Force Protection & Metrics Endpoint', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: Redis;

  const validMetricsToken = 'test_metrics_token_at_least_32_characters_long_987654';
  const password = 'Phase2Test@Password123';
  const emails = {
    student: 'p2.student@abes.ac.in',
    faculty: 'p2.faculty@abes.ac.in',
    admin: 'p2.admin@abes.ac.in',
    multiIpTarget: 'p2.multiip@abes.ac.in',
    concurrentTarget: 'p2.concurrent@abes.ac.in',
    cooldownTarget: 'p2.cooldown@abes.ac.in',
  };

  function hashId(value: string): string {
    return createHash('sha256').update(value).digest('hex').slice(0, 32);
  }

  async function clearRateLimitKeys() {
    const patterns = ['erp:login:*', 'erp:throttle:*'];
    for (const pattern of patterns) {
      const keys = await redis.keys(pattern);
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    }
  }

  beforeAll(async () => {
    process.env.METRICS_TOKEN = validMetricsToken;

    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app, { sessionPrefix: 'erp:test:p2:sess:' });
    // Enable trust proxy in test app so X-Forwarded-For simulates distinct client IPs.
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
    await app.init();

    prisma = app.get(PrismaService);
    redis = app.get<Redis>(REDIS_CLIENT);

    await clearRateLimitKeys();

    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    await Promise.all([
      prisma.user.create({
        data: {
          email: emails.student,
          passwordHash,
          role: Role.STUDENT,
          studentProfile: {
            create: {
              rollNumber: 'P2STU01',
              fullName: 'Phase2 Student',
              section: 'P2-A',
              labGroup: 'G1',
              electiveCode: 'P2E1',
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
          email: emails.faculty,
          passwordHash,
          role: Role.FACULTY,
          facultyProfile: {
            create: {
              employeeCode: 'P2FAC01',
              fullName: 'Phase2 Faculty',
              department: 'CSE',
            },
          },
        },
      }),
      prisma.user.create({
        data: { email: emails.admin, passwordHash, role: Role.ADMIN },
      }),
      prisma.user.create({
        data: { email: emails.multiIpTarget, passwordHash, role: Role.STUDENT },
      }),
      prisma.user.create({
        data: { email: emails.concurrentTarget, passwordHash, role: Role.STUDENT },
      }),
      prisma.user.create({
        data: { email: emails.cooldownTarget, passwordHash, role: Role.STUDENT },
      }),
    ]);
  });

  afterEach(async () => {
    await clearRateLimitKeys();
  });

  afterAll(async () => {
    await clearRateLimitKeys();
    const testSessKeys = await redis.keys('erp:test:p2:sess:*');
    if (testSessKeys.length > 0) {
      await redis.del(...testSessKeys);
    }
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    delete process.env.METRICS_TOKEN;
    await app.close();
  });

  it('blocks repeated failed login attempts from a single IP after 5 attempts with generic errors', async () => {
    const srv = app.getHttpServer();
    const attackerIp = '198.51.100.41';

    for (let i = 1; i <= 5; i += 1) {
      const res = await request(srv)
        .post('/api/auth/login')
        .set('X-Forwarded-For', attackerIp)
        .send({ email: `unknown.${i}@abes.ac.in`, password: 'WrongPassword!1' })
        .expect(401);
      expect(res.body.message).toBe('Invalid email or password');
    }

    const blocked = await request(srv)
      .post('/api/auth/login')
      .set('X-Forwarded-For', attackerIp)
      .send({ email: emails.student, password })
      .expect(429);

    expect(blocked.headers['retry-after']).toBeDefined();
    expect(blocked.body.message).toBe(
      'Too many failed login attempts. Please try again later.',
    );
  });

  it('blocks rotating-IP brute force targeting the same normalized email and never leaks user existence', async () => {
    const srv = app.getHttpServer();

    // Test existing email across 5 different IPs
    for (let i = 1; i <= 5; i += 1) {
      const variant =
        i % 2 === 0 ? emails.multiIpTarget.toUpperCase() : emails.multiIpTarget;
      const res = await request(srv)
        .post('/api/auth/login')
        .set('X-Forwarded-For', `203.0.113.${10 + i}`)
        .send({ email: variant, password: 'WrongPassword!1' })
        .expect(401);
      expect(res.body.message).toBe('Invalid email or password');
    }

    const blockedExisting = await request(srv)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.99')
      .send({ email: emails.multiIpTarget, password })
      .expect(429);

    // Test non-existent email across 5 different IPs -> identical responses
    const missingEmail = 'does.not.exist@abes.ac.in';
    for (let i = 1; i <= 5; i += 1) {
      const res = await request(srv)
        .post('/api/auth/login')
        .set('X-Forwarded-For', `203.0.113.${30 + i}`)
        .send({ email: missingEmail, password: 'WrongPassword!1' })
        .expect(401);
      expect(res.body.message).toBe('Invalid email or password');
    }

    const blockedMissing = await request(srv)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '203.0.113.199')
      .send({ email: missingEmail, password: 'WrongPassword!1' })
      .expect(429);

    expect(blockedExisting.body.message).toBe(blockedMissing.body.message);
  });

  it('prevents concurrent login bursts from bypassing the 5-attempt limit', async () => {
    const srv = app.getHttpServer();

    const responses = await Promise.all(
      Array.from({ length: 12 }, (_, idx) =>
        request(srv)
          .post('/api/auth/login')
          .set('X-Forwarded-For', `192.0.2.${10 + idx}`)
          .send({ email: emails.concurrentTarget, password: 'WrongPassword!1' }),
      ),
    );

    const status401 = responses.filter((r) => r.status === 401).length;
    const status429 = responses.filter((r) => r.status === 429).length;

    expect(status401).toBe(5);
    expect(status429).toBe(7);
  });

  it('uses a temporary (non-permanent) cooldown and resets failure counters on successful login', async () => {
    const srv = app.getHttpServer();
    const targetEmail = emails.cooldownTarget;
    const emailHash = hashId(targetEmail);

    for (let i = 1; i <= 5; i += 1) {
      await request(srv)
        .post('/api/auth/login')
        .set('X-Forwarded-For', `198.51.100.${100 + i}`)
        .send({ email: targetEmail, password: 'WrongPassword!1' })
        .expect(401);
    }

    await request(srv)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.150')
      .send({ email: targetEmail, password })
      .expect(429);

    // Verify the account lock has a bounded temporary TTL (never permanent: pttl > 0 && <= 5 min).
    const lockKey = `erp:login:lock:acct:${emailHash}`;
    const pttl = await redis.pttl(lockKey);
    expect(pttl).toBeGreaterThan(0);
    expect(pttl).toBeLessThanOrEqual(5 * 60_000);

    // Simulate cooldown expiration.
    await redis.del(lockKey);

    // Legitimate login succeeds after cooldown and clears failure/strike counters.
    await request(srv)
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.151')
      .send({ email: targetEmail, password })
      .expect(200);

    expect(await redis.get(`erp:login:fail:acct:${emailHash}`)).toBeNull();
    expect(await redis.get(`erp:login:strikes:acct:${emailHash}`)).toBeNull();
  });

  it('protects GET /api/metrics from unauthenticated/non-admin callers while allowing ADMIN and METRICS_TOKEN', async () => {
    const srv = app.getHttpServer();

    // Unauthenticated direct access -> 401
    await request(srv).get('/api/metrics').expect(401);

    // Invalid bearer token -> 401
    await request(srv)
      .get('/api/metrics')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);

    // Valid METRICS_TOKEN cannot access non-metrics routes -> 401
    await request(srv)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${validMetricsToken}`)
      .expect(401);

    // Student session -> 403
    const stuAgent = request.agent(srv);
    await stuAgent
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.201')
      .send({ email: emails.student, password })
      .expect(200);
    await stuAgent.get('/api/metrics').expect(403);

    // Faculty session -> 403
    const facAgent = request.agent(srv);
    await facAgent
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.202')
      .send({ email: emails.faculty, password })
      .expect(200);
    await facAgent.get('/api/metrics').expect(403);

    // Admin session -> 200
    const admAgent = request.agent(srv);
    await admAgent
      .post('/api/auth/login')
      .set('X-Forwarded-For', '198.51.100.203')
      .send({ email: emails.admin, password })
      .expect(200);
    const admRes = await admAgent.get('/api/metrics').expect(200);
    expect(admRes.text).toContain('erp_http_requests_total');

    // Valid internal Prometheus bearer token -> 200
    const promRes = await request(srv)
      .get('/api/metrics')
      .set('Authorization', `Bearer ${validMetricsToken}`)
      .expect(200);
    expect(promRes.text).toContain('erp_http_requests_total');
  });
});
