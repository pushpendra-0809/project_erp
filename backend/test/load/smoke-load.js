const BASE_URL = process.env.LOAD_BASE_URL || 'http://localhost:5000/api';
const CONCURRENCY = Number(process.env.LOAD_CONCURRENCY || 10);
const TOTAL_REQUESTS = Number(process.env.LOAD_TOTAL || 60);

async function main() {
  const loginRes = await fetch(`${BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: process.env.LOAD_EMAIL || 'student@abes.ac.in',
      password: process.env.LOAD_PASSWORD || 'CollegeERP@2026',
    }),
  });

  if (!loginRes.ok) {
    throw new Error(`Login failed with HTTP ${loginRes.status}`);
  }

  const rawCookie = loginRes.headers.get('set-cookie');
  if (!rawCookie) {
    throw new Error('Missing Set-Cookie header on login');
  }
  const cookieHeader = rawCookie.split(';')[0];

  const latencies = [];
  const statuses = {};
  let index = 0;

  const startAll = performance.now();

  async function worker() {
    while (index < TOTAL_REQUESTS) {
      index += 1;
      const t0 = performance.now();
      const res = await fetch(`${BASE_URL}/student/dashboard`, {
        headers: { Cookie: cookieHeader },
      });
      const elapsed = performance.now() - t0;
      latencies.push(elapsed);
      statuses[res.status] = (statuses[res.status] || 0) + 1;
      await res.arrayBuffer();
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const totalMs = performance.now() - startAll;

  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const rps = (latencies.length / (totalMs / 1000)).toFixed(1);

  console.log(
    JSON.stringify(
      {
        target: `${BASE_URL}/student/dashboard`,
        concurrency: CONCURRENCY,
        totalRequests: latencies.length,
        totalDurationMs: Number(totalMs.toFixed(1)),
        throughputRps: Number(rps),
        p50Ms: Number(p50.toFixed(2)),
        p95Ms: Number(p95.toFixed(2)),
        statuses,
      },
      null,
      2,
    ),
  );

  const non200 = Object.entries(statuses)
    .filter(([code]) => code !== '200')
    .reduce((sum, [, count]) => sum + count, 0);

  if (non200 > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
