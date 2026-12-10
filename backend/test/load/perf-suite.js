const BASE_URL = process.env.LOAD_BASE_URL || 'http://localhost:5000/api';
const MODE = process.env.PERF_MODE || 'baseline';
const LOAD_ORIGIN = process.env.LOAD_ORIGIN;
const LOAD_FORWARDED_PROTO = process.env.LOAD_FORWARDED_PROTO;

function buildHeaders(extra = {}) {
  const headers = { ...extra };
  if (LOAD_ORIGIN) headers.Origin = LOAD_ORIGIN;
  if (LOAD_FORWARDED_PROTO) headers['X-Forwarded-Proto'] = LOAD_FORWARDED_PROTO;
  return headers;
}

const PROFILES = {
  baseline: { concurrency: 8, durationMs: 5000 },
  load: { concurrency: 25, durationMs: 10000 },
  stress: { concurrency: 60, durationMs: 10000 },
  spike: { concurrency: 80, durationMs: 5000 },
  soak: { concurrency: 15, durationMs: 60000 },
};

async function login(email, password) {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: buildHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new Error(`Login failed for ${email}: HTTP ${res.status}`);
  }
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) {
    throw new Error(`No set-cookie returned for ${email} (check TLS/X-Forwarded-Proto)`);
  }
  return setCookie.split(';')[0];
}

function percentiles(values) {
  if (!values.length) return { p50Ms: 0, p95Ms: 0, p99Ms: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  return {
    p50Ms: Number((sorted[Math.floor(sorted.length * 0.5)] || 0).toFixed(2)),
    p95Ms: Number((sorted[Math.floor(sorted.length * 0.95)] || 0).toFixed(2)),
    p99Ms: Number((sorted[Math.floor(sorted.length * 0.99)] || 0).toFixed(2)),
  };
}

function summarize(name, latencies, successLatencies, statuses, durationMs) {
  const total = latencies.length;
  const seconds = Math.max(durationMs / 1000, 0.001);
  const successCount = Object.entries(statuses)
    .filter(([code]) => Number(code) >= 200 && Number(code) < 300)
    .reduce((sum, [, c]) => sum + c, 0);
  const throttledCount = statuses['429'] || 0;
  const errors5xx = Object.entries(statuses)
    .filter(([code]) => Number(code) >= 500)
    .reduce((sum, [, c]) => sum + c, 0);

  return {
    workload: name,
    totalRequests: total,
    successfulRequests: successCount,
    throttledRequests: throttledCount,
    offeredRps: Number((total / seconds).toFixed(1)),
    successfulRps: Number((successCount / seconds).toFixed(1)),
    throttledRps: Number((throttledCount / seconds).toFixed(1)),
    successLatencyMs: percentiles(successLatencies),
    overallLatencyMs: percentiles(latencies),
    error5xxPct: Number(((errors5xx / Math.max(total, 1)) * 100).toFixed(3)),
    statuses,
  };
}

async function runWorkload(name, concurrency, durationMs, taskFn) {
  const latencies = [];
  const successLatencies = [];
  const statuses = {};
  const endTime = Date.now() + durationMs;
  const start = performance.now();

  async function worker() {
    while (Date.now() < endTime) {
      const t0 = performance.now();
      const status = await taskFn();
      const elapsed = performance.now() - t0;
      latencies.push(elapsed);
      if (status >= 200 && status < 300) {
        successLatencies.push(elapsed);
      }
      statuses[status] = (statuses[status] || 0) + 1;
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return summarize(name, latencies, successLatencies, statuses, performance.now() - start);
}

async function main() {
  const profile = PROFILES[MODE] || PROFILES.baseline;
  const studentCookie = await login('student@abes.ac.in', 'CollegeERP@2026');
  const facultyCookie = await login('faculty@abes.ac.in', 'CollegeERP@2026');

  const readReport = await runWorkload(
    'cached_student_reads',
    profile.concurrency,
    profile.durationMs,
    async () => {
      const res = await fetch(`${BASE_URL}/student/dashboard`, {
        headers: { Cookie: studentCookie },
      });
      await res.arrayBuffer();
      return res.status;
    },
  );

  const writeReport = await runWorkload(
    'transactional_attendance_writes',
    Math.max(2, Math.floor(profile.concurrency / 4)),
    Math.min(profile.durationMs, 3000),
    async () => {
      const res = await fetch(`${BASE_URL}/faculty/attendance`, {
        method: 'PATCH',
        headers: buildHeaders({
          'Content-Type': 'application/json',
          Cookie: facultyCookie,
        }),
        body: JSON.stringify({
          studentRollNumber: '2025CSE001',
          subjectCode: '25CS301',
          total: 30,
          present: 26,
          absent: 4,
        }),
      });
      await res.arrayBuffer();
      return res.status;
    },
  );

  console.log(JSON.stringify({ mode: MODE, profile, results: [readReport, writeReport] }, null, 2));

  if (readReport.error5xxPct > 0.1 || writeReport.error5xxPct > 0.1) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
