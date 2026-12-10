# College ERP — Architecture Specification v1.0

**Status:** Baseline Architecture Freeze (Pre-Phase 8A Implementation)
**Application Pattern:** Modular Monolith (`NestJS + TypeScript Strict + Prisma + PostgreSQL 16 + Redis 7`)

---

## 1. System Architecture & Component Diagram

```mermaid
flowchart TD
    Clients["Students, Faculty & Admins (Campus NAT & External)"] --> LB["TLS Edge / Reverse Proxy (Nginx / HA Load Balancer)"]

    subgraph AppNet["Internal Application Network"]
        LB --> API1["NestJS API Replica 1 (Stateless, Non-Root)"]
        LB --> API2["NestJS API Replica 2 (Stateless, Non-Root)"]
        LB --> APIN["NestJS API Replica N (Horizontal Scale)"]
        Worker["BullMQ Background Worker(s)"]
    end

    subgraph DataNet["Restricted Data & Cache Network (No Public Ports)"]
        API1 --> Redis["Redis 7 HA (Sessions, Rate Limits, Read Cache, BullMQ)"]
        API2 --> Redis
        APIN --> Redis
        Worker --> Redis

        API1 --> PgB["PgBouncer (Transaction Pooling)"]
        API2 --> PgB
        APIN --> PgB
        Worker --> PgB
        MigJob["One-Off Migration Job (prisma migrate deploy)"] --> PG

        PgB --> PG["PostgreSQL 16 (Primary Authoritative DB + AuditLog + Outbox)"]
    end

    PG --> Backups["Encrypted Off-Host pg_dump + Restore Verification"]

    subgraph ObsNet["Observability & Management"]
        API1 -.-> Prom["Prometheus + Grafana + OpenTelemetry + Pino"]
        API2 -.-> Prom
        APIN -.-> Prom
        Worker -.-> Prom
    end
```

---

## 2. Elastic Traffic & Capacity Assumptions
Rather than hard-coding to a single fixed user count, capacity is modeled around **workload tiers** (using ~20,000 students + ~5,000 faculty as an illustrative institutional scenario):

| Workload Tier | Illustrative Activity | Request Profile | Notes |
| :--- | :--- | :--- | :--- |
| **Baseline** | Normal class hours | ~40–160 req/s | Mostly cached reads (`dashboard`, `timetable`, `calendar`) |
| **Morning Rush** | Class start + attendance marking | ~250–600 req/s | Mixed reads + transactional faculty writes |
| **Peak / Spike** | Result release / exam schedule drop | ~1,000–3,000+ req/s | Heavy burst reads + concurrent Argon2id logins |

---

## 3. Multi-Replica Deployment Topology & Migration Separation
- **Stateless API Replicas:** NestJS replicas hold zero in-memory session state; all HTTP-only sessions live in Redis (`erp.sid`). Replicas enable `app.enableShutdownHooks()` for graceful SIGTERM connection draining and `trust proxy = 1` for TLS-terminated `Secure` cookies.
- **Dedicated Migration Job (Gap Closure):** `prisma migrate deploy` must run **once** as an isolated pre-rollout job/container before rolling out new API replicas—never inside every API container's startup command.
- **Minimal Runtime Image (Gap Closure):** Removing `prisma` CLI and global `npm` from the final API runner image eliminates the `prisma` CLI transitive CVEs (`deepmerge-ts`, `effect`) and `npm` CLI CVEs from the production API container.
- **Node.js LTS Standardization:** Pin development, CI, and production Dockerfiles to a single supported Node.js LTS major version (currently Node 22 LTS).
- **Load Balancer Redundancy:** Avoid a single Nginx/LB SPOF in production via active/passive or managed cloud load balancing in front of API replicas.

---

## 4. Redis Sessions, Caching & Identity-Aware Rate Limiting
- **Sessions:** `express-session` + `connect-redis` with `HttpOnly`, `SameSite=Lax`, `Secure` (prod), and session ID regeneration on login.
- **Identity-Aware Rate Limiting:** Replace pure IP-only throttling on authenticated routes with a **Redis-backed composite limiter** keyed by `session.userId` (preventing false `429` lockouts for thousands of students sharing campus Wi-Fi NAT IPs), while keeping stricter IP + account-email throttling on `POST /api/auth/login`.
- **Redis HA & Failure Policy:** Plan Sentinel or managed Redis replication with AOF persistence. If Redis is unavailable, `/api/health` reports `503` and `AuthGuard` fails closed (never bypassing authentication).

---

## 5. PostgreSQL + PgBouncer Configuration & Connection Budget
- **Transaction Pooling:** Place **PgBouncer** (`pool_mode = transaction`) between NestJS/Worker replicas and PostgreSQL 16, configuring Prisma with `?pgbouncer=true` (disabling incompatible prepared-statement assumptions across pooled connections) and validating all Prisma transactions under load.
- **Connection Budget Formula:**
  $$\text{Total App Connections} = (N_{\text{api}} \times \text{API\_POOL}) + (N_{\text{worker}} \times \text{WORKER\_POOL}) + \text{MIGRATION\_RESERVE}$$
  - Example: `3` API replicas × `10` connections + `1` worker × `5` connections + `5` admin/migration reserve = `40` client connections multiplexed onto `20–30` physical PostgreSQL connections (well within `max_connections = 100`).

---

## 6. Cache Consistency & Invalidation
- **Read-Through Cache Candidates:** Shared `TimetableSlot` by `section` and institutional `AcademicEvent` calendar (`GET /api/student/calendar`).
- **Invalidation Strategy:**
  - Every `ADMIN_TIMETABLE_UPSERT` (and future calendar/academic mutations) writes an outbox/invalidation event inside the same `prisma.$transaction`, followed by deterministic Redis key deletion (`erp:cache:timetable:<section>`, `erp:cache:calendar`) with short safety TTLs (e.g., 5–15 min).
  - Never cache per-student attendance/marks responses in shared keys without strict `userId` scoping and immediate invalidation on `FACULTY_ATTENDANCE_UPDATE` / `FACULTY_MARKS_UPDATE`.

---

## 7. Background Job Architecture
- **BullMQ + Redis + Separate Worker(s):** Offload non-blocking and bursty work (notification emails, bulk CSV/report exports, scheduled backup verification, transactional outbox relay) out of HTTP request handlers into dedicated `worker` containers.
- **Transactional Outbox:** Sensitive business mutations + `AuditLog` + `OutboxEvent` commit atomically in PostgreSQL; workers poll/consume outbox events with idempotent retries and dead-letter handling.

---

## 8. Observability & Proposed Engineering SLOs
- **Stack:** `nestjs-pino` structured JSON logs (redacting cookies/passwords) + centralized log aggregation, **Prometheus** metrics (`/metrics` scraped internally), **Grafana** dashboards, and **OpenTelemetry** distributed tracing across HTTP, Prisma, and Redis.
- **Proposed Initial SLO Targets (Subject to Benchmark Validation):**

| Workload | Availability | Error Rate (5xx) | p95 Latency | p99 Latency |
| :--- | :---: | :---: | :---: | :---: |
| **Cached / Standard Reads** | >= 99.9% | < 0.1% | < 300 ms | < 800 ms |
| **Transactional Writes (Attendance/Marks)** | >= 99.9% | < 0.1% | < 500 ms | < 1,200 ms |
| **Login (`Argon2id`)** | >= 99.9% | < 0.1% | < 800 ms | < 1,500 ms |

---

## 9. Failure Handling & Disaster Recovery
- **Backups:** Automated encrypted `pg_dump` (`backup-postgres.*`) stored off-host with `14+` day retention and periodic automated restore drills (`restore-postgres.*`) into an isolated staging DB.
- **Recovery Targets (Recommended):** `RPO <= 24h` (daily dumps, or `<= 15m` with WAL archiving), `RTO <= 30m`.
- **Degraded Modes:** If non-critical caches fail, fall back cleanly to PostgreSQL; if Redis session store or PostgreSQL fails, fail closed and alert immediately.

---

## 10. Security Boundaries
- **Network Segmentation:**
  1. **Public:** HTTPS only into the Load Balancer / Nginx edge.
  2. **Internal App Network:** Nginx → NestJS replicas only.
  3. **Data Network:** PostgreSQL, PgBouncer, and Redis reachable only from authorized backend, worker, and migration containers (zero public ports).
  4. **Management Network:** Restricted access to Prometheus, Grafana, and audit exports.
- **Preserved App Controls:** Default-deny `AuthGuard` & `RolesGuard`, server-side `FacultyAssignment` checks, `CsrfOriginGuard`, explicit `FRONTEND_ORIGIN` CORS, `Cache-Control: no-store` on `/api`, and same-transaction `AuditLog` writes.

---

## 11. Performance Acceptance Criteria
Before production cutover, verify across **5 test categories** (differentiating cached reads, transactional writes, and Argon2id logins):
1. **Baseline:** Sustained normal campus load (e.g., 40–160 req/s)
2. **Load:** Sustained rush load (e.g., 250–600 req/s)
3. **Stress:** Peak burst to identify saturation limits (e.g., 1,000–3,000+ req/s)
4. **Spike:** Instant jump from baseline to peak and back
5. **Soak:** 30–60+ minute endurance test verifying zero memory leaks, stable latency, and no DB pool exhaustion.

---

## 12. Phased Implementation Roadmap (8A–8G)
- **Phase 8A:** Architecture freeze (`ARCHITECTURE-V1.md` — this document) & deployment boundary sign-off.
- **Phase 8B:** Multi-replica NestJS deployment, dedicated migration job, slim runtime image, and Redis-backed user-scoped rate limiting.
- **Phase 8C:** PgBouncer transaction pooling, Prisma `?pgbouncer=true` validation, connection budget, and DB indexing.
- **Phase 8D:** Redis shared read caching (`TimetableSlot`, `AcademicEvent`), cache invalidation, and Redis HA config.
- **Phase 8E:** BullMQ background workers + transactional outbox table & relay.
- **Phase 8F:** Prometheus, Grafana, OpenTelemetry, and full k6/Artillery baseline/load/stress/spike/soak suite.
- **Phase 8G:** Staging backup/restore drill, failover testing, and final production acceptance sign-off.
