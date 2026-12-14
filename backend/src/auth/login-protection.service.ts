import { HttpException, HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis/redis.module';

export interface LoginAttemptTicket {
  emailHash: string;
  ipHash: string;
}

export class LoginRateLimitException extends HttpException {
  constructor(public readonly retryAfterSeconds: number) {
    super(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        error: 'Too Many Requests',
        message: 'Too many failed login attempts. Please try again later.',
        retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

const CONSUME_ATTEMPT_LUA = `
local lockPttl = redis.call('PTTL', KEYS[2])
if lockPttl > 0 then
  return { 0, lockPttl }
end

local hits = redis.call('INCR', KEYS[1])
if hits == 1 then
  redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[1]))
end

if hits > tonumber(ARGV[2]) then
  local strikes = 1
  if KEYS[3] ~= '' then
    strikes = redis.call('INCR', KEYS[3])
    if strikes == 1 then
      redis.call('PEXPIRE', KEYS[3], tonumber(ARGV[5]))
    end
  end
  local exponent = math.min(strikes - 1, 5)
  local cooldown = math.min(tonumber(ARGV[4]), tonumber(ARGV[3]) * (2 ^ exponent))
  redis.call('SET', KEYS[2], '1', 'PX', cooldown)
  redis.call('DEL', KEYS[1])
  return { 0, cooldown }
end

return { 1, hits }
`;

const REFUND_IP_SLOT_LUA = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current <= 1 then
  redis.call('DEL', KEYS[1])
  return 0
end
return redis.call('DECR', KEYS[1])
`;

interface MemoryCounter {
  hits: number;
  expiresAt: number;
}

interface MemoryLock {
  until: number;
  strikes: number;
  strikesExpiresAt: number;
}

@Injectable()
export class LoginProtectionService {
  private readonly logger = new Logger(LoginProtectionService.name);

  private readonly ipMaxAttempts = 5;
  private readonly ipWindowMs = 60_000;
  private readonly ipBaseCooldownMs = 60_000;
  private readonly ipMaxCooldownMs = 5 * 60_000;

  private readonly acctMaxAttempts = 5;
  private readonly acctWindowMs = 15 * 60_000;
  private readonly acctBaseCooldownMs = 60_000;
  private readonly acctMaxCooldownMs = 5 * 60_000;
  private readonly strikeWindowMs = 30 * 60_000;

  // Bounded in-memory fallback if Redis is unavailable.
  private readonly fallbackCounters = new Map<string, MemoryCounter>();
  private readonly fallbackLocks = new Map<string, MemoryLock>();
  private readonly maxFallbackEntries = 5000;

  constructor(@Inject(REDIS_CLIENT) private readonly redis?: Redis) {}

  private hashIdentifier(value: string): string {
    return createHash('sha256').update(value).digest('hex').slice(0, 32);
  }

  private normalizeIp(ipAddress?: string): string {
    const raw = (ipAddress ?? 'unknown').trim();
    return raw.length > 0 ? raw : 'unknown';
  }

  private buildKeys(normalizedEmail: string, ipAddress?: string) {
    const emailHash = this.hashIdentifier(normalizedEmail);
    const ipHash = this.hashIdentifier(this.normalizeIp(ipAddress));
    return {
      emailHash,
      ipHash,
      ipFailKey: `erp:login:fail:ip:${ipHash}`,
      ipLockKey: `erp:login:lock:ip:${ipHash}`,
      ipStrikesKey: `erp:login:strikes:ip:${ipHash}`,
      acctFailKey: `erp:login:fail:acct:${emailHash}`,
      acctLockKey: `erp:login:lock:acct:${emailHash}`,
      acctStrikesKey: `erp:login:strikes:acct:${emailHash}`,
    };
  }

  /**
   * Atomically reserves a login attempt slot for both client IP and normalized email
   * before password verification so concurrent brute-force bursts cannot bypass limits.
   */
  async assertAndConsumeAttempt(
    normalizedEmail: string,
    ipAddress?: string,
  ): Promise<LoginAttemptTicket> {
    const keys = this.buildKeys(normalizedEmail, ipAddress);

    if (this.redis) {
      try {
        const ipRes = (await this.redis.eval(
          CONSUME_ATTEMPT_LUA,
          3,
          keys.ipFailKey,
          keys.ipLockKey,
          keys.ipStrikesKey,
          String(this.ipWindowMs),
          String(this.ipMaxAttempts),
          String(this.ipBaseCooldownMs),
          String(this.ipMaxCooldownMs),
          String(this.strikeWindowMs),
        )) as [number, number];

        if (Number(ipRes[0]) === 0) {
          throw new LoginRateLimitException(
            Math.max(1, Math.ceil(Number(ipRes[1]) / 1000)),
          );
        }

        const acctRes = (await this.redis.eval(
          CONSUME_ATTEMPT_LUA,
          3,
          keys.acctFailKey,
          keys.acctLockKey,
          keys.acctStrikesKey,
          String(this.acctWindowMs),
          String(this.acctMaxAttempts),
          String(this.acctBaseCooldownMs),
          String(this.acctMaxCooldownMs),
          String(this.strikeWindowMs),
        )) as [number, number];

        if (Number(acctRes[0]) === 0) {
          // Refund the IP slot since the request was stopped by account cooldown.
          await this.redis
            .eval(REFUND_IP_SLOT_LUA, 1, keys.ipFailKey)
            .catch(() => undefined);
          throw new LoginRateLimitException(
            Math.max(1, Math.ceil(Number(acctRes[1]) / 1000)),
          );
        }

        return { emailHash: keys.emailHash, ipHash: keys.ipHash };
      } catch (err) {
        if (err instanceof LoginRateLimitException) {
          throw err;
        }
        this.logger.warn(
          'Redis login rate-limiter unavailable; using in-memory fallback',
        );
      }
    }

    this.consumeFallback(
      `ip:${keys.ipHash}`,
      this.ipWindowMs,
      this.ipMaxAttempts,
      this.ipBaseCooldownMs,
      this.ipMaxCooldownMs,
    );

    try {
      this.consumeFallback(
        `acct:${keys.emailHash}`,
        this.acctWindowMs,
        this.acctMaxAttempts,
        this.acctBaseCooldownMs,
        this.acctMaxCooldownMs,
      );
    } catch (err) {
      this.refundFallback(`ip:${keys.ipHash}`);
      throw err;
    }

    return { emailHash: keys.emailHash, ipHash: keys.ipHash };
  }

  /**
   * Clears account-level failure counters after successful authentication and
   * refunds the single IP attempt slot consumed by this successful login.
   */
  async resetOnSuccess(
    normalizedEmail: string,
    ipAddress?: string,
  ): Promise<void> {
    const keys = this.buildKeys(normalizedEmail, ipAddress);

    if (this.redis) {
      try {
        await this.redis.del(
          keys.acctFailKey,
          keys.acctLockKey,
          keys.acctStrikesKey,
        );
        await this.redis.eval(REFUND_IP_SLOT_LUA, 1, keys.ipFailKey);
        return;
      } catch {
        // Fall through to memory cleanup if Redis is unreachable.
      }
    }

    this.fallbackCounters.delete(`acct:${keys.emailHash}`);
    this.fallbackLocks.delete(`acct:${keys.emailHash}`);
    this.refundFallback(`ip:${keys.ipHash}`);
  }

  private consumeFallback(
    bucketKey: string,
    windowMs: number,
    maxAttempts: number,
    baseCooldownMs: number,
    maxCooldownMs: number,
  ): void {
    const now = Date.now();

    if (this.fallbackCounters.size > this.maxFallbackEntries) {
      this.fallbackCounters.clear();
    }
    if (this.fallbackLocks.size > this.maxFallbackEntries) {
      this.fallbackLocks.clear();
    }

    const existingLock = this.fallbackLocks.get(bucketKey);
    if (existingLock && existingLock.until > now) {
      throw new LoginRateLimitException(
        Math.max(1, Math.ceil((existingLock.until - now) / 1000)),
      );
    }

    const counter = this.fallbackCounters.get(bucketKey);
    const hits = counter && counter.expiresAt > now ? counter.hits + 1 : 1;
    const expiresAt =
      counter && counter.expiresAt > now ? counter.expiresAt : now + windowMs;
    this.fallbackCounters.set(bucketKey, { hits, expiresAt });

    if (hits > maxAttempts) {
      const prevStrikes =
        existingLock && existingLock.strikesExpiresAt > now
          ? existingLock.strikes
          : 0;
      const strikes = prevStrikes + 1;
      const cooldown = Math.min(
        maxCooldownMs,
        baseCooldownMs * 2 ** Math.min(strikes - 1, 5),
      );
      this.fallbackLocks.set(bucketKey, {
        until: now + cooldown,
        strikes,
        strikesExpiresAt: now + this.strikeWindowMs,
      });
      this.fallbackCounters.delete(bucketKey);
      throw new LoginRateLimitException(Math.max(1, Math.ceil(cooldown / 1000)));
    }
  }

  private refundFallback(bucketKey: string): void {
    const counter = this.fallbackCounters.get(bucketKey);
    if (!counter) return;
    if (counter.hits <= 1) {
      this.fallbackCounters.delete(bucketKey);
    } else {
      counter.hits -= 1;
    }
  }
}
