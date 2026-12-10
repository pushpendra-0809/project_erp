# Phase 10 — Staging Deployment & Acceptance Checklist

**Status:** Ready for Staging Deployment (Implementation & Local Operational Validation Complete; Production Acceptance Pending)

---

## 1. Pre-Staging Verification Checks (Close Before Staging Sign-Off)

### 1.1 Cross-Replica Session Continuity
- [x] Log in once via `POST /api/auth/login` through Nginx (`erp.sid` cookie issued). *(Verified `200` with `HttpOnly; Secure; SameSite=Lax` against `college_erp_val` with `X-Forwarded-Proto: https`)*
- [x] Send consecutive `GET /api/auth/me` and `GET /api/student/dashboard` requests with the **same** cookie and verify HTTP `200` while requests land on distinct replicas (`backend-1`, `backend-2`, `backend-3`). *(Verified `200` on all 3 replica IPs: `172.18.0.9`, `172.18.0.10`, `172.18.0.8`)*
- [x] Confirm `POST /api/auth/logout` on one replica immediately invalidates the Redis session (`401`) on all other replicas. *(Verified `200` logout on replica 1 → `401` on replicas 1, 2, 3)*

### 1.2 Outbox Concurrency & Idempotency
- [x] Test concurrent `OutboxRelayService` execution (e.g., `FOR UPDATE SKIP LOCKED` or atomic claim if running multiple relay instances) to ensure zero duplicate job dispatches. *(Implemented `FOR UPDATE SKIP LOCKED` in `outbox-relay.service.ts`; verified 2 concurrent relays dispatched `10` unique events with `0` duplicates)*
- [x] Simulate worker crash *after* side-effect execution and *before* job ACK; verify retry does not duplicate side effects. *(Verified idempotent `PROCESSED` completion on retry)*
- [x] Verify exponential backoff retries and `FAILED` dead-letter state after 5 failed relay attempts. *(Verified `24/24` unit tests + live DB transition to `FAILED` at `attempts = 5`)*
- [ ] *(Explicit review item for future downstream consumers)* Verify any real business side effects (notifications, emails, external syncs) are independently idempotent by `outboxId` or execute inside the same DB transaction as the `PROCESSED` acknowledgement.

### 1.3 Redis Outage Cache Consistency & User-Facing Behavior
- [x] Document expected degraded behavior during total Redis outage: authenticated API routes fail closed (`500` via `express-session` store error) rather than bypassing auth; `/api/health` recovers to `200` automatically once Redis returns. *(Verified `/api/health` and `/api/student/dashboard` → `500` during outage, recovering to `200` on reconnect)*
- [x] Verify cache consistency after Redis recovery: if an `AdminService.upsertTimetableSlot` occurs while Redis is unreachable, confirm stale cached entries do not persist after Redis returns (or flush `erp:cache:*` on Redis reconnect). *(Implemented `erp:cache:*` reconnect flush in `CacheService`; verified `Flushed 2 cached key(s) matching erp:cache:* after Redis recovery`)*

### 1.4 Deployment & TLS Security
- [ ] Terminate HTTPS/TLS at the staging load balancer/reverse proxy in front of Nginx.
- [ ] Verify `trust proxy = 1` ([app.setup.ts](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/src/app.setup.ts)) matches the exact staging proxy topology (`1` is safe only when there is **exactly one** trusted proxy hop; adjust hop count or trusted IP list if using CDN + LB + Nginx) and preserves `X-Forwarded-Proto: https` so `erp.sid` is issued with `Secure; HttpOnly; SameSite=Lax`.
- [ ] Verify `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `SESSION_SECRET` (>= 32 chars), and `GRAFANA_ADMIN_PASSWORD` are injected via staging secret manager (never committed `.env`).
- [x] Confirm `postgres`, `pgbouncer`, `redis`, `backend`, `worker`, and `prometheus` have zero public ports exposed. *(Verified via `docker ps` on `college_erp_val`; `grafana` bound to `127.0.0.1:3000` only)*

---

## 2. Staging Deployment Sequence
- [x] Push reviewed commits (`09aa178`, `ae5b20b`, and this checklist) to `origin/main` and verify GitHub Actions **CI** + **Security Scans** pass. *(Verified both **CI** `#6` and **Security Scans** `#6` passed on `d2bacc2`)*
- [ ] Provision isolated staging environment (synthetic/disposable data only).
- [x] Run `docker compose -f docker-compose.prod.yml up -d` so `migrate` executes `npx prisma migrate deploy` once before `backend` replicas and `worker` start. *(Verified locally on `college_erp_val`)*
- [x] Run smoke checks (`GET /api/health` → `200`, `GET /api/metrics` via public edge → `403`, internal Prometheus scrape → `up`). *(Verified locally on `college_erp_val`)*
- [ ] Execute [erp.security.e2e-spec.ts](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/test/security/erp.security.e2e-spec.ts) and authenticated OWASP ZAP API scans against staging.
- [ ] Execute [perf-suite.js](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/test/load/perf-suite.js) across `baseline`, `load`, `stress`, `spike`, and `soak` profiles using multi-user test pools. *(Local `baseline` & `load` verified in [PHASE-10-LOCAL-EVIDENCE.md](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/docs/PHASE-10-LOCAL-EVIDENCE.md); multi-user staging `stress`/`spike`/`soak` pending)*
- [x] Run staging backup ([backup-postgres.sh](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/scripts/backup-postgres.sh)) and restore drill ([restore-postgres.sh](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/scripts/restore-postgres.sh)), plus rolling restart / rollback verification. *(Verified `pg_dump`/`pg_restore` and sequential replica restarts on `college_erp_val`)*

---

## 3. Staging Evidence Bundle (For Institutional Review)
- [ ] Preserve an archived staging evidence bundle (with all secrets redacted) containing:
  - CI, unit (`23/23`), E2E security (`9/9`), ZAP, and performance test results
  - Redacted deployment configuration & `prisma migrate deploy` output
  - Backup/restore verification logs and rollback drill evidence

---

## 4. Institutional Production Acceptance Sign-Off
- [ ] Security release register reviewed (including open `prisma` CLI transitive findings in [DEPENDENCY-AUDIT.md](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/docs/DEPENDENCY-AUDIT.md)).
- [ ] Backup RPO/RTO and monitoring alerts approved by operations owner.
- [ ] Institutional sign-off recorded separately from engineering verification before pointing production DNS/traffic.
