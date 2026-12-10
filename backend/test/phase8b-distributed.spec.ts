import { Reflector } from '@nestjs/core';
import { ThrottlerStorage } from '@nestjs/throttler';
import Redis from 'ioredis';
import { IdentityThrottlerGuard } from '../src/common/guards/identity-throttler.guard';
import { RedisThrottlerStorage } from '../src/common/throttling/redis-throttler.storage';

class TestableIdentityThrottlerGuard extends IdentityThrottlerGuard {
  public exposeTracker(req: Record<string, any>) {
    return this.getTracker(req);
  }
}

describe('Phase 8B: Identity-Aware Distributed Rate Limiting', () => {
  it('tracks authenticated requests by session userId rather than shared NAT IP', async () => {
    const guard = new TestableIdentityThrottlerGuard(
      { throttlers: [{ ttl: 60_000, limit: 100 }] } as any,
      {} as ThrottlerStorage,
      new Reflector(),
    );

    const tracker = await guard.exposeTracker({
      ip: '203.0.113.10',
      session: { user: { userId: 'stu-42' } },
    });

    expect(tracker).toBe('user:stu-42');
  });

  it('falls back to client IP for unauthenticated requests', async () => {
    const guard = new TestableIdentityThrottlerGuard(
      { throttlers: [{ ttl: 60_000, limit: 100 }] } as any,
      {} as ThrottlerStorage,
      new Reflector(),
    );

    const tracker = await guard.exposeTracker({
      ip: '203.0.113.10',
      session: {},
    });

    expect(tracker).toBe('ip:203.0.113.10');
  });

  it('RedisThrottlerStorage increments and blocks when exceeding limit', async () => {
    let counter = 0;
    const mockRedis = {
      pttl: jest.fn().mockImplementation(async (key: string) =>
        key.endsWith(':blocked') ? -2 : 5000,
      ),
      incr: jest.fn().mockImplementation(async () => ++counter),
      pexpire: jest.fn().mockResolvedValue(1),
      set: jest.fn().mockResolvedValue('OK'),
    } as unknown as Redis;

    const storage = new RedisThrottlerStorage(mockRedis);

    const first = await storage.increment('user:1', 60_000, 2, 10_000, 'default');
    expect(first.totalHits).toBe(1);
    expect(first.isBlocked).toBe(false);

    const second = await storage.increment('user:1', 60_000, 2, 10_000, 'default');
    expect(second.totalHits).toBe(2);
    expect(second.isBlocked).toBe(false);

    const third = await storage.increment('user:1', 60_000, 2, 10_000, 'default');
    expect(third.totalHits).toBe(3);
    expect(third.isBlocked).toBe(true);
    expect(mockRedis.set).toHaveBeenCalled();
  });
});
