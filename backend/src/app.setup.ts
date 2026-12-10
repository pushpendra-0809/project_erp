import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisStore } from 'connect-redis';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import Redis from 'ioredis';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { REDIS_CLIENT } from './redis/redis.module';

export interface ConfigureAppOptions {
  sessionPrefix?: string;
}

export function configureApp(
  app: INestApplication,
  options: ConfigureAppOptions = {},
): void {
  const configService = app.get(ConfigService);
  const nodeEnv = configService.getOrThrow<string>('NODE_ENV');
  const frontendOrigin = configService.getOrThrow<string>('FRONTEND_ORIGIN');
  const sessionSecret = configService.getOrThrow<string>('SESSION_SECRET');
  const sessionTtl = configService.getOrThrow<number>('SESSION_TTL_SECONDS');
  const cookieName = configService.getOrThrow<string>('COOKIE_NAME');
  const isProd = nodeEnv === 'production';

  app.setGlobalPrefix('api');

  if (isProd) {
    // Required so express-session Secure cookies work behind TLS-terminating proxies.
    app.getHttpAdapter().getInstance().set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(
    '/api',
    (
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, private',
      );
      res.setHeader('Pragma', 'no-cache');
      next();
    },
  );
  app.use(express.json({ limit: '100kb' }));
  app.enableCors({
    origin: frontendOrigin,
    credentials: true,
  });

  const redisClient = app.get<Redis>(REDIS_CLIENT);
  const redisStore = new RedisStore({
    client: redisClient,
    prefix: options.sessionPrefix ?? 'erp:sess:',
    ttl: sessionTtl,
  });

  app.use(
    session({
      name: cookieName,
      store: redisStore,
      secret: sessionSecret,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        maxAge: sessionTtl * 1000,
      },
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
}
