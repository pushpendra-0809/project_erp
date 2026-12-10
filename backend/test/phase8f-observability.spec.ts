import { MetricsService } from '../src/observability/metrics.service';

describe('Phase 8F: Prometheus Metrics & Observability', () => {
  it('records HTTP request count and duration in Prometheus exposition format', async () => {
    const metrics = new MetricsService();
    metrics.recordHttpRequest('GET', '/api/student/dashboard', 200, 0.025);
    metrics.recordHttpRequest('PATCH', '/api/faculty/attendance', 200, 0.08);

    const output = await metrics.getMetrics();
    expect(output).toContain('erp_http_requests_total');
    expect(output).toContain('erp_http_request_duration_seconds_bucket');
    expect(output).toContain('route="/api/student/dashboard"');
    expect(output).toContain('route="/api/faculty/attendance"');
  });
});
