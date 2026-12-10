import { ClassType } from '@prisma/client';
import Redis from 'ioredis';
import { AdminService } from '../src/admin/admin.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { CacheService } from '../src/redis/cache.service';

describe('Phase 8D: Redis Shared Caching & Invalidation', () => {
  it('returns cached JSON on hit without calling loader', async () => {
    const redis = {
      get: jest.fn().mockResolvedValue(JSON.stringify({ Monday: ['OOP'] })),
      set: jest.fn(),
    } as unknown as Redis;

    const cache = new CacheService(redis);
    const loader = jest.fn();

    const result = await cache.getOrSet('erp:cache:timetable:CSE-XX', 300, loader);
    expect(result).toEqual({ Monday: ['OOP'] });
    expect(loader).not.toHaveBeenCalled();
  });

  it('populates Redis with EX TTL on cache miss', async () => {
    const redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
    } as unknown as Redis;

    const cache = new CacheService(redis);
    const loader = jest.fn().mockResolvedValue([{ title: 'Exam' }]);

    const result = await cache.getOrSet('erp:cache:calendar', 600, loader);
    expect(result).toEqual([{ title: 'Exam' }]);
    expect(loader).toHaveBeenCalledTimes(1);
    expect(redis.set).toHaveBeenCalledWith(
      'erp:cache:calendar',
      JSON.stringify([{ title: 'Exam' }]),
      'EX',
      600,
    );
  });

  it('degrades gracefully to loader if Redis throws on read', async () => {
    const redis = {
      get: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
    } as unknown as Redis;

    const cache = new CacheService(redis);
    const loader = jest.fn().mockResolvedValue({ fallback: true });

    const result = await cache.getOrSet('erp:cache:calendar', 600, loader);
    expect(result).toEqual({ fallback: true });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('AdminService.upsertTimetableSlot invalidates section timetable cache after transaction', async () => {
    const txMock = {
      timetableSlot: {
        upsert: jest.fn().mockResolvedValue({ id: 'slot-1' }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
      outboxEvent: {
        create: jest.fn().mockResolvedValue({ id: 'out-1' }),
      },
    };
    const prisma = {
      subject: {
        findUnique: jest.fn().mockResolvedValue({ id: 'sub-1', code: '25CS301' }),
      },
      $transaction: jest
        .fn()
        .mockImplementation(async (cb: (tx: typeof txMock) => unknown) =>
          cb(txMock),
        ),
    } as unknown as PrismaService;

    const cache = {
      del: jest.fn().mockResolvedValue(undefined),
    } as unknown as CacheService;

    const admin = new AdminService(prisma, cache);
    await admin.upsertTimetableSlot('admin-1', {
      section: 'CSE-XX',
      dayOfWeek: 'Monday',
      periodNumber: 1,
      timeRange: '08.50-09.40',
      subjectCode: '25CS301',
      facultyName: 'Faculty A',
      room: 'Room 101',
      type: ClassType.THEORY,
    });

    expect(cache.del).toHaveBeenCalledWith('erp:cache:timetable:CSE-XX');
  });

  it('skips stale cache write if del() invalidates the key while loader is in flight', async () => {
    const redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      del: jest.fn().mockResolvedValue(1),
    } as unknown as Redis;

    const cache = new CacheService(redis);
    let resolveLoader!: (v: unknown) => void;
    const loader = jest.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLoader = resolve;
        }),
    );

    const pendingRead = cache.getOrSet('erp:cache:timetable:CSE-XX', 300, loader);
    await Promise.resolve();
    await cache.del('erp:cache:timetable:CSE-XX');
    resolveLoader({ stale: true });

    const result = await pendingRead;
    expect(result).toEqual({ stale: true });
    expect(redis.set).not.toHaveBeenCalled();
  });

  it('deduplicates concurrent cache misses with singleflight loader execution', async () => {
    const redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
    } as unknown as Redis;

    const cache = new CacheService(redis);
    const loader = jest.fn().mockResolvedValue({ fresh: true });

    const [r1, r2] = await Promise.all([
      cache.getOrSet('erp:cache:calendar', 600, loader),
      cache.getOrSet('erp:cache:calendar', 600, loader),
    ]);

    expect(r1).toEqual({ fresh: true });
    expect(r2).toEqual({ fresh: true });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('skips stale cache write across concurrent flushCachePrefix() and allows fresh post-flush write', async () => {
    const redis = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue('OK'),
      scan: jest.fn().mockResolvedValue(['0', ['erp:cache:timetable:CSE-XX']]),
      unlink: jest.fn().mockResolvedValue(1),
    } as unknown as Redis;

    const cache = new CacheService(redis);
    let resolveStale!: (v: unknown) => void;
    const staleLoader = jest.fn().mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveStale = resolve;
        }),
    );

    const staleRead = cache.getOrSet('erp:cache:timetable:CSE-XX', 300, staleLoader);
    await Promise.resolve();
    await cache.flushCachePrefix('erp:cache:*');

    const freshRead = cache.getOrSet('erp:cache:timetable:CSE-XX', 300, async () => ({
      version: 2,
    }));
    resolveStale({ version: 1 });

    expect(await staleRead).toEqual({ version: 1 });
    expect(await freshRead).toEqual({ version: 2 });
    expect(redis.set).toHaveBeenCalledTimes(1);
    expect(redis.set).toHaveBeenCalledWith(
      'erp:cache:timetable:CSE-XX',
      JSON.stringify({ version: 2 }),
      'EX',
      300,
    );
  });
});
