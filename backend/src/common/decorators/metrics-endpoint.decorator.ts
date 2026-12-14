import { SetMetadata } from '@nestjs/common';

export const IS_METRICS_ENDPOINT_KEY = 'isMetricsEndpoint';
export const MetricsEndpoint = () =>
  SetMetadata(IS_METRICS_ENDPOINT_KEY, true);
