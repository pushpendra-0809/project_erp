# Phase 1C-E — Missing Admin APIs Implementation Report

**Date:** 2026-12-14  
**Baseline Commit:** `9e13c82bb6cc7b0a6619080bde96662a949e0458`  
**Alignment Reference:** [PHASE-1C-ADMIN-API-ALIGNMENT.md](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp/backend/docs/PHASE-1C-ADMIN-API-ALIGNMENT.md)  
**Git Commit SHA:** *Not committed or pushed (per Phase 1C-E Rule 13).*

---

## 1. APIs Implemented

All endpoints use the `/api` global prefix and are guarded by `AuthGuard` + `RolesGuard`:

| Module | Method & Path | Purpose |
| :--- | :--- | :--- |
| **Module A** | `GET /api/admin/dashboard` | Role/department-scoped counts (`totalStudents`, `activeStudents`, `inactiveStudents`, `totalFaculty`, `totalDepartments`), `attendanceOverview` aggregate, and `recentActivity` (`AuditLog`). |
| **Module B** | `GET /api/admin/students` | Database-paginated & searchable student directory (`page`, `limit`, `search`, `department`, `section`, `status`), excluding `passwordHash`. |
| **Module C** | `GET /api/admin/faculty` | Database-paginated & searchable faculty directory (`page`, `limit`, `search`, `department`, `status`), including `_count.assignments` and excluding `passwordHash`. |
| **Module D** | `GET /api/admin/calendar/events` | Paginated calendar events (`page`, `limit`, `category`, `startDate`, `endDate`, `department`) with `readOnly` flag for institution-wide events viewed by `DEPARTMENT_ADMIN`. |
| **Module D** | `POST /api/admin/calendar/events` | Transactional event creation (`AcademicEvent` + `AuditLog` + `OutboxEvent` + `erp:cache:calendar` invalidation). |
| **Module D** | `PATCH /api/admin/calendar/events/:id` | Transactional event update (`AcademicEvent` + `AuditLog` + cache invalidation) with strict scope & `departmentScope` lock for `DEPARTMENT_ADMIN`. |
| **Module D** | `DELETE /api/admin/calendar/events/:id` | Transactional event deletion (`AcademicEvent` + `AuditLog` + cache invalidation) with strict scope protection. |
| **Module E** | `GET /api/admin/attendance` | Read-only paginated attendance overview (`page`, `limit`, `date`, `startDate`, `endDate`, `department`, `section`, `studentId`, `subjectId`) with `summary` aggregate. |

---

## 2. Files Created

- `backend/prisma/migrations/20261214140000_add_academic_event_department_scope/migration.sql`
- `backend/src/admin/dto/list-students-query.dto.ts`
- `backend/src/admin/dto/list-faculty-query.dto.ts`
- `backend/src/admin/dto/calendar-event.dto.ts`
- `backend/src/admin/dto/list-attendance-query.dto.ts`
- `backend/test/phase1ce-admin-apis.spec.ts`
- `backend/docs/PHASE-1C-E-IMPLEMENTATION-REPORT.md`

---

## 3. Files Modified

- `backend/prisma/schema.prisma` (added nullable `departmentScope String?` and `@@index([departmentScope, eventDate])` on `AcademicEvent`)
- `backend/src/admin/department-scope.util.ts` (added `buildStudentScopeWhere` and `buildFacultyScopeWhere`)
- `backend/src/admin/admin.service.ts` (implemented Modules A–E + `validateDateRange`)
- `backend/src/admin/admin.controller.ts` (added 8 route handlers for Modules A–E)
- `frontend/package.json` & `frontend/package-lock.json` (removed `exceljs` and 180 transitive packages)
- `frontend/src/lib/excelExport.js` (replaced `exceljs` import with zero-dependency formula-injection-safe CSV export preserving all 5 exported function signatures)

---

## 4. Database Changes

- **Reason:** Existing `AcademicEvent` had no `departmentScope` column to distinguish institution-wide events (`NULL`) from department-scoped events (`'CSE'`, `'ECE'`).
- **Migration:** `20261214140000_add_academic_event_department_scope` adds nullable `departmentScope TEXT` and index `AcademicEvent_departmentScope_eventDate_idx`.
- **Backward Compatibility & Rollback:** Strictly additive; existing `AcademicEvent` rows default to `NULL` (institution-wide). Rollback only requires dropping the index and column if reverting before department-scoped events are created.

---

## 5. Authorization Matrix

| Endpoint | `SUPER_ADMIN` | Legacy `ADMIN` | `DEPARTMENT_ADMIN` | `FACULTY` / `STUDENT` | Unauth |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET /api/admin/dashboard` | All departments | All departments | Scoped to `session.user.departmentScope` | `403` | `401` |
| `GET /api/admin/students` | All students | All students | Scoped to `departmentScope`; cross-dept filter -> `403` | `403` | `401` |
| `GET /api/admin/faculty` | All faculty | All faculty | Scoped to `departmentScope`; cross-dept filter -> `403` | `403` | `401` |
| `GET /api/admin/calendar/events` | All events | All events | Institution-wide (`readOnly: true`) + own dept (`readOnly: false`) | `403` | `401` |
| `POST /api/admin/calendar/events` | Global or any dept | Global or any dept | Own dept only (`403` if spoofing another dept) | `403` | `401` |
| `PATCH /api/admin/calendar/events/:id` | Any event | Any event | Own dept only (`403` on global, other dept, or `departmentScope` change) | `403` | `401` |
| `DELETE /api/admin/calendar/events/:id` | Any event | Any event | Own dept only (`403` on global or other dept) | `403` | `401` |
| `GET /api/admin/attendance` | All attendance | All attendance | Scoped to `departmentScope`; cross-dept filter -> `403` | `403` | `401` |

---

## 6. Department Isolation Test Results

Verified in `backend/test/phase1ce-admin-apis.spec.ts` and `backend/test/phase1b-role-expansion.spec.ts`:
- `CSE` `DEPARTMENT_ADMIN` blocked (`403 ForbiddenException`) when passing `department=ECE` or `section=ECE-A` on `listStudents`, `listFaculty`, and `listAttendanceOverview`.
- `CSE` `DEPARTMENT_ADMIN` blocked (`403 ForbiddenException`) from modifying or deleting institution-wide (`null`) or `ECE` calendar events, and from changing `departmentScope` via `PATCH`.
- `ValidationPipe` (`whitelist: true, forbidNonWhitelisted: true`) rejects invalid pagination (`page: 0`, `limit: 500`), invalid date strings, and unexpected fields (`role: 'SUPER_ADMIN'`).

---

## 7. Calendar Audit Logging Results

- `createCalendarEvent`: writes `AuditLog` (`action: 'ADMIN_CALENDAR_EVENT_CREATE'`, `resource: 'AcademicEvent'`) and `OutboxEvent` (`ACADEMIC_CALENDAR_UPDATED`) inside `prisma.$transaction`, then invalidates `erp:cache:calendar`.
- `updateCalendarEvent`: writes `AuditLog` (`action: 'ADMIN_CALENDAR_EVENT_UPDATE'`, `resource: 'AcademicEvent'`) inside `prisma.$transaction`, then invalidates `erp:cache:calendar`.
- `deleteCalendarEvent`: writes `AuditLog` (`action: 'ADMIN_CALENDAR_EVENT_DELETE'`, `resource: 'AcademicEvent'`) inside `prisma.$transaction`, then invalidates `erp:cache:calendar`.

---

## 8. Dependency Remediation Details (`exceljs`)

- **Investigation:** `exceljs` was actively imported by `frontend/src/lib/excelExport.js` (used by 5 pages: `FacultyAttendancePage.jsx`, `FacultyAssignmentsPage.jsx`, `AdminAttendancePage.jsx`, `AdminReportsPage.jsx`, `StudentManagementPage.jsx`), introducing **8 production vulnerabilities** (`2` high: `exceljs`, `unzipper` `GHSA-2756-j7rr-9464`; `6` moderate: `archiver`, `archiver-utils`, `glob`, `rimraf`, `uuid`, `zip-stream`).
- **Remediation:** Uninstalled `exceljs` (`npm uninstall exceljs`, removing 180 packages) and replaced `frontend/src/lib/excelExport.js` with a zero-dependency, UTF-8 BOM, CSV-formula-injection-safe (escaping leading `=`, `+`, `-`, `@`, `\t`, `\r`) exporter preserving all 5 exported function signatures.
- **Post-Remediation Audit:** `npm --prefix frontend audit --omit=dev` -> **`0` vulnerabilities** (`exit 0`).
- **Backend Open Register:** `backend` `npm audit --omit=dev` retains the 4 Prisma transitive high findings (`prisma@6.19.3` -> `@prisma/config@6.19.3` -> `deepmerge-ts@7.1.5` & `effect@3.21.0`) documented in `DEPENDENCY-AUDIT.md`.

---

## 9. Commands Executed & Results (Sections 9–11)

| Check | Command | Exit Code | Observed Output |
| :--- | :--- | :---: | :--- |
| **Backend Unit & Security Tests** | `npm --prefix backend test` | `0` | `9 passed, 9 total` suites; `58 passed, 58 total` tests (`11.396 s`) |
| **Backend Production Build** | `npm --prefix backend run build` | `0` | `nest build` succeeded (`0` errors) |
| **Prisma Schema Validation** | `npx prisma validate` (with disposable `DATABASE_URL`) | `0` | `The schema ... is valid` |
| **Frontend Lint** | `npm --prefix frontend run lint` | `0` | `eslint .` succeeded (`0` errors) |
| **Frontend Production Build** | `npm --prefix frontend run build` | `0` | `vite build` succeeded (`515ms`, `3032 modules transformed`) |
| **Frontend Prod Dependency Audit** | `npm --prefix frontend audit --omit=dev` | `0` | `found 0 vulnerabilities` |

---

## 10. Remaining Issues & Known Limitations

1. **Schema-Scoped Limitations:**
   - `totalDepartments` in `GET /api/admin/dashboard` derives from distinct `FacultyProfile.department` values (an estimate of departments represented in faculty records, not an institutional `Department` master table).
   - `AttendanceSummary` stores cumulative `(studentId, subjectId)` totals with `updatedAt` rather than per-date session rows; `date`, `startDate`, and `endDate` filter on `AttendanceSummary.updatedAt` (last update timestamp, not session date).
   - `recentActivity` for `DEPARTMENT_ADMIN` is intentionally scoped by `actorUserId` (actions performed by that administrator) rather than all activity across the department.
2. **CSV vs `.xlsx` Export Format:** Verified all 5 caller pages (`FacultyAttendancePage.jsx`, `FacultyAssignmentsPage.jsx`, `AdminAttendancePage.jsx`, `AdminReportsPage.jsx`, `StudentManagementPage.jsx`) use `await export*Workbook(...)` strictly as a browser download trigger without inspecting returned buffers or `.xlsx` styles. `excelExport.js` outputs UTF-8 BOM `.csv` (`text/csv;charset=utf-8;`) with leading `=`, `+`, `-`, `@`, `\t`, `\r` formula-injection escaping and preserved column ordering (`exportAttendanceWorkbook` and `exportAdminAttendanceWorkbook` concatenate their two sections with `# <Section>` headers).
3. **Backend Open Register & Frontend Integration:** `backend` `npm audit --omit=dev` retains the 4 documented Prisma transitive high findings (`DEPENDENCY-AUDIT.md`); `adminService.js` still uses DEV mock stores locally (`1C-F`).

---

## 11. Phase 1C-E.1 — Live Multi-Replica Acceptance Results

Executed on disposable 3-replica `college_erp_p1ce1` (`docker-compose.prod.yml`), torn down cleanly with `down -v` afterward:
- **Prisma Migrations (`_prisma_migrations`):** All `7/7` migrations applied (`finished_at IS NOT NULL`, `rolled_back = f`), including `20261214133500_phase1b_role_expansion` and `20261214140000_add_academic_event_department_scope`.
- **Live HTTP RBAC & Department Isolation (`p1ce1_live_verify.js`):**
  - Unauthenticated -> `401`; `STUDENT` and `FACULTY` -> `403` across all 5 modules.
  - `SUPER_ADMIN` (`3` students, `2` departments) and legacy `ADMIN` (`scope: "ALL"`) returned college-wide data with zero `passwordHash`.
  - `CSE` `DEPARTMENT_ADMIN` (`2` CSE students, `1` department) received `403` on `?department=ECE` and `?section=ECE-A`, and `0` rows on cross-department `search` (no existence leakage).
  - Calendar CRUD: `SUPER_ADMIN` created global event (`departmentScope: null`); `CSE` admin viewed global (`readOnly: true`), created/updated/deleted `CSE` event, received `403` on modifying/deleting global event or changing `departmentScope` via `PATCH`, `ECE` admin received `403` on `CSE` event, and `400` on invalid `endDate <= eventDate`.
  - Calendar Audit Logs: Verified `ADMIN_CALENDAR_EVENT_CREATE` (`2`), `ADMIN_CALENDAR_EVENT_UPDATE` (`1`), and `ADMIN_CALENDAR_EVENT_DELETE` (`2`) persisted in PostgreSQL `AuditLog`.
  - Multi-Replica Session Consistency: Updating `deptadmin.cse@abes.ac.in`'s `departmentScope` from `CSE` to `ECE` in PostgreSQL took effect immediately on **3/3** consecutive `GET /api/admin/dashboard` requests across the 3 API replicas.

