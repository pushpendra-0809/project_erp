# Phase 9 — Operational Validation Evidence

**Validation Date:** `2026-12-08`
**Environment:** Isolated local Docker Compose stack (`college_erp_val`) running `docker-compose.prod.yml --profile monitoring` (disposable test data only; zero institutional data).

---

## 1. Project Status Separation
- **Implementation:** Phase 8A–8G complete (committed on `main` at `09aa178`, plus Phase 9 operational fixes).
- **Verification:** Unit (`23/23`), E2E security (`9/9`), and local operational validation checks executed against `college_erp_val`.
- **Production Acceptance:** Pending real staging/production deployment, TLS termination, institutional security sign-off, and live capacity soak tests.

---

## 2. Operational Bugs Caught & Fixed During Phase 9
1. **NestJS Build Output Path (`dist/src/main` vs `dist/main`):**
   - *Finding:* Without `tsconfig.build.json`, `nest build` compiled `src/`, `prisma/`, and `test/` into `dist/src/main.js`, causing `backend` and `worker` containers to fail on startup (`Cannot find module '/app/dist/main'`).
   - *Fix:* Added [tsconfig.build.json](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/tsconfig.build.json) (`rootDir: "./src"`, excluding `test/` and `prisma/`) and copied it into [backend/Dockerfile](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/Dockerfile).
2. **Worker Container Healthcheck:**
   - *Finding:* `worker` inherited the `runner` HTTP `:5000` `HEALTHCHECK` even though `worker.main.ts` is a non-HTTP BullMQ process.
   - *Fix:* Overrode `healthcheck` for `worker` in [docker-compose.prod.yml](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/docker-compose.prod.yml) (`kill -0 1 || exit 1`).

---

## 3. Observed Validation Results (`college_erp_val`)

| Check | Observed Output | Status |
| :--- | :--- | :--- |
| **Stack Health** | All 10 containers (`backend-1..3`, `worker-1`, `frontend-1`, `pgbouncer-1`, `postgres-1`, `redis-1`, `prometheus-1`, `grafana-1`) healthy | **Pass** |
| **Migration Execution** | `migrate-1` ran `prisma migrate deploy` once against direct `postgres:5432`, applied 5 migrations, and exited `0` | **Pass** |
| **Nginx `/api/health`** | `200 OK` (`{"status":"ok","database":"up","redis":"up"}`) | **Pass** |
| **Metrics Boundary** | Public `GET http://localhost/api/metrics` → `403 Forbidden`; internal Prometheus target `http://backend:5000/api/metrics` → `up` | **Pass** |
| **Replica Routing** | 30 requests via Nginx distributed across all 3 replicas (`b1=19`, `b2=15`, `b3=18`) | **Pass** |
| **Outbox & Worker Recovery** | `opval-evt-1` (`ATTENDANCE_UPDATED`) → `PROCESSED`; after stopping `worker-1`, inserting `opval-evt-2` (`MARKS_UPDATED`), and restarting `worker-1`, graceful SIGTERM logged and `opval-evt-2` → `PROCESSED` | **Pass** |
| **Redis Outage & Recovery** | During Redis stop: `/api/health` → `500`, `/api/student/profile` → `500` (failed closed, no auth bypass); after Redis start: `/api/health` → `200 OK` (`redis=up`) | **Pass (Note below)** |
| **PgBouncer Outage & Recovery** | During PgBouncer stop: `/api/health` → `503` (`database=down`); after PgBouncer start: `/api/health` → `200 OK` (`db=up`) | **Pass** |
| **Replica Restart** | After `docker restart college_erp_val-backend-1`: Nginx continued serving `/api/health` (`200 OK`) | **Pass** |

---

## 4. Known Limitations & Operational Notes
- **Total Redis Outage HTTP Code (`500` vs `503`):** Because `express-session` middleware runs globally before `HealthController`, a complete Redis outage causes `/api/health` to return `500` rather than `503` (it still fails closed on auth and self-heals on Redis recovery). Mounting `express-session` after `/api/health` or adding an earlier liveness probe can return `503` cleanly if desired.
- **Production `Secure` Cookies:** `NODE_ENV=production` enforces `cookie.secure = true`, which requires HTTPS/TLS termination at the production load balancer in front of Nginx.
- **Remaining Open Release Items:** `2` transitive `prisma` CLI findings (`deepmerge-ts`, `effect` via `@prisma/config@6.19.3` in dev/migrator tooling) remain tracked in [DEPENDENCY-AUDIT.md](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/docs/DEPENDENCY-AUDIT.md).
