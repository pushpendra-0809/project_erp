import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  InternalServerErrorException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../redis/redis.module';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { Public } from '../common/decorators/public.decorator';
import {
  CurrentUser,
  SessionUser,
} from '../common/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000, blockDuration: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
  ): Promise<{ user: SessionUser }> {
    const user = await this.authService.validateUser(
      dto.email,
      dto.password,
      req.ip,
    );

    // Regenerate session ID on login to prevent session fixation attacks.
    await new Promise<void>((resolve, reject) => {
      req.session.regenerate((err) => {
        if (err) {
          reject(
            new InternalServerErrorException('Could not initialize session'),
          );
          return;
        }
        req.session.user = user;
        req.session.save((saveErr) => {
          if (saveErr) {
            reject(new InternalServerErrorException('Could not save session'));
            return;
          }
          resolve();
        });
      });
    });

    const ttl = this.configService.get<number>('SESSION_TTL_SECONDS') ?? 86400;
    if (req.sessionID) {
      const idxKey = `erp:user_sess:${user.userId}`;
      await this.redis.sadd(idxKey, req.sessionID).catch(() => undefined);
      await this.redis.expire(idxKey, ttl).catch(() => undefined);
    }

    return { user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @CurrentUser() user: SessionUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ message: string }> {
    const cookieName = this.configService.getOrThrow<string>('COOKIE_NAME');
    await this.authService.recordLogout(user.userId, req.ip);

    await new Promise<void>((resolve) => {
      req.session.destroy(() => {
        res.clearCookie(cookieName);
        resolve();
      });
    });

    return { message: 'Logged out successfully' };
  }

  @Get('me')
  getMe(@CurrentUser() user: SessionUser): { user: SessionUser } {
    return { user };
  }
}
