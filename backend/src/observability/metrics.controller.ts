import { Controller, Get, Header, Res } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { MetricsEndpoint } from '../common/decorators/metrics-endpoint.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { MetricsService } from './metrics.service';

@Controller('metrics')
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

  @MetricsEndpoint()
  @Roles(Role.ADMIN, Role.SUPER_ADMIN)
  @Get()
  @Header('Cache-Control', 'no-store')
  async getPrometheusMetrics(@Res() res: Response): Promise<void> {
    res.setHeader('Content-Type', this.metrics.getContentType());
    res.send(await this.metrics.getMetrics());
  }
}
