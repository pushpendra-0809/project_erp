import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class IdentityThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const userId = req?.session?.user?.userId;
    if (typeof userId === 'string' && userId.length > 0) {
      // Rate-limit authenticated users by identity so campus Wi-Fi NAT IPs don't collide.
      return `user:${userId}`;
    }

    const ip =
      (Array.isArray(req?.ips) && req.ips.length > 0 ? req.ips[0] : req?.ip) ||
      'unknown';
    return `ip:${ip}`;
  }
}
