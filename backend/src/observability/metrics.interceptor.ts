import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { MetricsService } from './metrics.service';

@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const start = process.hrtime.bigint();

    const routePath: string = req.route?.path
      ? `${req.baseUrl || ''}${req.route.path}`
      : req.path || 'unknown';

    return next.handle().pipe(
      tap({
        next: () => {
          const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
          this.metrics.recordHttpRequest(
            req.method,
            routePath,
            res.statusCode,
            durationSec,
          );
        },
        error: (err) => {
          const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
          const status = typeof err?.getStatus === 'function' ? err.getStatus() : 500;
          this.metrics.recordHttpRequest(
            req.method,
            routePath,
            status,
            durationSec,
          );
        },
      }),
    );
  }
}
