# College ERP — Complete API Security Inventory

Total Documented Endpoints: **14** (across `Health`, `Auth`, `Student`, `Faculty`, and `Admin`).
Global security controls applied in [app.setup.ts](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/src/app.setup.ts) and [app.module.ts](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/src/app.module.ts):
- `ThrottlerGuard` (100 req / 60s)
- `CsrfOriginGuard` (validates `Origin`, `Referer`, and `Sec-Fetch-Site` on `POST`, `PUT`, `PATCH`, `DELETE`)
- `AuthGuard` (default-deny; requires Redis session unless `@Public()`)
- `RolesGuard` (default-deny when `@Roles(...)` is specified)
- `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`)
- `helmet()` + explicit `FRONTEND_ORIGIN` CORS (`credentials: true`) + `100kb` JSON body limit

## Endpoint Inventory Matrix

| # | Endpoint | Auth | Allowed Roles | Ownership / Data Scope | Validated Inputs | Audit Event |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `GET /api/health` | Public (`@Public()`) | Any | Non-sensitive DB/Redis liveness | None | No |
| 2 | `POST /api/auth/login` | Public (`@Public()`) | Any | Credentials verified via Argon2id; session regenerated | `LoginDto` (`email`, `password`) | `AUTH_LOGIN_SUCCESS` / `AUTH_LOGIN_FAILED` |
| 3 | `POST /api/auth/logout` | Required | `STUDENT`, `FACULTY`, `ADMIN` | Destroys caller's Redis session & clears cookie | None | `AUTH_LOGOUT` |
| 4 | `GET /api/auth/me` | Required | `STUDENT`, `FACULTY`, `ADMIN` | Returns caller's session user only | None | No |
| 5 | `GET /api/student/dashboard` | Required | `STUDENT` only | Scoped strictly to `session.user.userId` (no IDOR) | None | No |
| 6 | `GET /api/student/profile` | Required | `STUDENT` only | Scoped strictly to `session.user.userId` (no IDOR) | None | No |
| 7 | `GET /api/student/calendar` | Required | `STUDENT` only | Institutional calendar events | None | No |
| 8 | `GET /api/faculty/me` | Required | `FACULTY` only | Scoped strictly to `session.user.userId` | None | No |
| 9 | `GET /api/faculty/students` | Required | `FACULTY` only | Requires `FacultyAssignment` for `(section, subjectCode)` | `GetStudentsQueryDto` (`section`, `subjectCode`) | No |
| 10 | `PATCH /api/faculty/attendance` | Required | `FACULTY` only | Requires `FacultyAssignment` for student's section & subject | `UpdateAttendanceDto` (`present + absent === total`, bounds) | `FACULTY_ATTENDANCE_UPDATE` (same tx) |
| 11 | `PATCH /api/faculty/marks` | Required | `FACULTY` only | Requires `FacultyAssignment` for student's section & subject | `UpdateMarksDto` (`0 <= obtained <= max`) | `FACULTY_MARKS_UPDATE` (same tx) |
| 12 | `GET /api/admin/audit-logs` | Required | `ADMIN` only | Read-only immutable `AuditLog` slice (`1..200`) | `limit` clamped `1..200` | No |
| 13 | `POST /api/admin/faculty-assignments` | Required | `ADMIN` only | Global administrative assignment | `AssignFacultyDto` | `ADMIN_FACULTY_ASSIGNMENT_CREATE` (same tx) |
| 14 | `PUT /api/admin/timetable` | Required | `ADMIN` only | Global administrative timetable slot | `UpsertTimetableDto` (`periodNumber 1..8`, `ClassType`) | `ADMIN_TIMETABLE_UPSERT` (same tx) |

## Explicit Mandatory Role Matrix

| Caller State | Student API (`/api/student/*`) | Faculty API (`/api/faculty/*`) | Admin API (`/api/admin/*`) |
| :--- | :--- | :--- | :--- |
| **Unauthenticated** | `401 Unauthorized` | `401 Unauthorized` | `401 Unauthorized` |
| **Student** | Own records only (`200`) | `403 Forbidden` | `403 Forbidden` |
| **Assigned Faculty** | `403 Forbidden` | Assigned `(subject, section)` only (`200`) | `403 Forbidden` |
| **Unassigned Faculty** | `403 Forbidden` | `403 Forbidden` | `403 Forbidden` |
| **Admin** | `403 Forbidden` (explicitly denied) | `403 Forbidden` (explicitly denied) | Authorized admin ops (`200`/`201`) |
