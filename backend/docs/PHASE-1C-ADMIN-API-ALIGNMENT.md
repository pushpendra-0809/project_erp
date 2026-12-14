# Phase 1C — Hierarchical RBAC & Admin Portal API Alignment

**Date:** 2026-12-14  
**Scope:** Subphases `1C-A` (RBAC hardening), `1C-B` (department isolation & privilege escalation tests), `1C-C` (frontend `exceljs` build & audit), `1C-D` (Admin Portal API classification).

---

## 1. Hierarchical RBAC & Legacy `ADMIN` Policy (`1C-A` / `1C-B`)

| Role | Scope | Allowed Admin Endpoints | Restricted / Notes |
| :--- | :--- | :--- | :--- |
| **`SUPER_ADMIN`** | College-wide | All `/api/admin/*` endpoints | Can provision users, manage `isActive`, view global `audit-logs`, manage all departments/timetables |
| **`ADMIN` (Legacy)** | College-wide | All `/api/admin/*` endpoints | **Retained intentionally as a legacy institution-wide administrator** for backward compatibility with existing accounts/tests; **not** department-scoped |
| **`DEPARTMENT_ADMIN`** | Single `departmentScope` (e.g., `CSE`, `ECE`) | `GET /api/admin/faculty-assignments`, `POST /api/admin/faculty-assignments`, `PUT /api/admin/timetable` (scoped to `departmentScope`) | Blocked (`403 Forbidden`) on `GET /admin/audit-logs`, `GET /admin/users`, `POST /admin/users`, `PATCH /admin/users/:id/status`, and any cross-department read/write. Fails closed if `departmentScope` is missing or malformed (`/^[A-Z0-9_-]{2,32}$/`). |

### Security Controls Verified
1. **Department isolation:** `CSE` `DEPARTMENT_ADMIN` can read/write `CSE-*` sections and `CSE` faculty, and receives `403` on `ECE-*` sections or `ECE` faculty (`ECE` admin likewise receives `403` on `CSE-*`). Missing or malformed `departmentScope` (`""`, `"../CSE"`, `"*"`, `"CSE;DROP"`) fails closed in `requireDepartmentScope`, `AuthGuard`, and `CreateUserDto`.
2. **Privilege escalation prevention:** Enforced at both controller (`@Roles(Role.ADMIN, Role.SUPER_ADMIN)`) and service layers (`AdminService.createUser` and `AdminService.updateUserStatus` reject `Role.DEPARTMENT_ADMIN` with `403 ForbiddenException`). `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true`) rejects mass assignment.
3. **Session consistency:** `AuthGuard` queries PostgreSQL `User` (`isActive`, `role`, `departmentScope`) on every authenticated request and updates `request.session.user`, ensuring role/scope changes take effect on the very next request across all API replicas.

---

## 2. Frontend Dependency & Supply-Chain Finding (`1C-C`)

- `npm --prefix frontend ci`: `exit 0` (`452` packages).
- `npm --prefix frontend run lint`: `exit 0`.
- `npm --prefix frontend run build`: `exit 0` (`547ms`, `exceljs.min` chunk `927.20 kB`).
- **`npm --prefix frontend audit --omit=dev`:** Found **8 vulnerabilities** (`2` high: `exceljs`, `unzipper` `GHSA-2756-j7rr-9464`; `6` moderate: `archiver`, `archiver-utils`, `glob`, `rimraf`, `uuid`, `zip-stream`).
  - **CI Impact:** `.github/workflows/security.yml` (`dependency-audit`) runs `npm audit --omit=dev` on `frontend/`, so this will fail CI until `exceljs` is replaced (e.g. lightweight CSV export or safer browser library) or explicitly mitigated.

---

## 3. Admin Portal & Assignments API Classification (`1C-D`)

Pushpendra's `adminService.js` and `assignmentService.js` currently use DEV-only mock stores locally and fall back to ~60+ `apiClient` routes in production builds. Rather than implementing all 60+ routes blindly, they are classified below:

### Category 1 — Existing Backend APIs (Ready to Wire Immediately)
- `GET /api/admin/users` (paginated, role/search filter)
- `POST /api/admin/users` (create Student, Faculty, Admin, Super Admin, Department Admin)
- `PATCH /api/admin/users/:id/status` (activate/deactivate + session revocation)
- `GET /api/admin/faculty-assignments` (supports `?section=`, department-scoped for `DEPARTMENT_ADMIN`)
- `POST /api/admin/faculty-assignments` (department-scoped for `DEPARTMENT_ADMIN`)
- `PUT /api/admin/timetable` (department-scoped for `DEPARTMENT_ADMIN`)
- `GET /api/admin/audit-logs` (supports `limit`, `action`, `resource`)

### Category 2 — Genuinely Required Missing APIs (Scoped for `1C-E`)
- `GET /api/admin/dashboard` (KPI summary cards & recent activity scoped by role/department)
- `GET /api/admin/students` & `GET /api/admin/faculty` (paginated directory views for Student/Faculty management pages)
- `GET/POST/PATCH/DELETE /api/admin/calendar/events` (currently `AcademicEvent` exists in Prisma, needs Admin CRUD endpoints)
- `GET /api/admin/attendance` (read-only attendance overview scoped by section/department)

### Category 3 — Unnecessary Duplicates (Consolidate to Existing APIs)
- `/admin/allocations/*` → duplicate of `/admin/faculty-assignments`
- `/admin/timetable/slots/*` → consolidate into `/admin/timetable` (`GET`/`PUT`/`DELETE`)
- Duplicate `createUser` / `listUsers` wrappers in `adminService.js` (`lines 435` vs `624`, `428` vs `673`)

### Category 4 — Future / Post-Core Features (Defer Until Core Integration Passes)
- Master-data CRUD (`departments`, `branches`, `academic-sessions`, `classes`, `groups`, `subjects`, `student-enrollments`, `students/:id/transfer`) — requires new Prisma models and migrations beyond current schema.
- `timetable/publish`, `timetable/versions`, `attendance/:id/correct`, `attendance/corrections`.
- `reports/summary`, `reports/data`.
- `assignments` module (`/faculty/assignments/*`, `/student/assignments/*`, `/assignments/files/:fileId`) — requires file storage + schema design.

---

## 4. Release Candidate Status Note
- Previous `v1.0.0-rc1` (Phase 16) is **superseded** by Phase 1B (`f08dcdb`) and Phase 1C because `20261214133500_phase1b_role_expansion` adds a database migration and expands RBAC boundaries. A new release candidate will be cut after Phase 1C completes.
