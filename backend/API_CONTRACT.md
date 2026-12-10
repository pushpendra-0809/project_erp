# College ERP Backend API Contract

Base URL: `http://localhost:5000/api` (CORS enabled with `credentials: true` for explicit `FRONTEND_ORIGIN` only).
All routes are **default-deny** via global `AuthGuard` and `RolesGuard` unless explicitly marked `@Public()`.

---

## 1. Health Check
- **Method & URL:** `GET /api/health`
- **Required Role:** `@Public()`
- **Request Body:** None
- **Response (`200 OK`):**
  ```json
  {
    "status": "ok",
    "database": "up",
    "redis": "up",
    "timestamp": "2026-12-08T09:07:41.410Z"
  }
  ```
- **Possible Errors:** `503 Service Unavailable` (if PostgreSQL or Redis is down)
- **Ownership / Audit:** Public health probe; no user data exposed.

---

## 2. Login
- **Method & URL:** `POST /api/auth/login`
- **Required Role:** `@Public()`
- **Request Body:**
  ```json
  {
    "email": "student@abes.ac.in",
    "password": "CollegeERP@2026"
  }
  ```
- **Response (`200 OK`):** Sets `HttpOnly; SameSite=Lax` Redis session cookie (`erp.sid`) and returns:
  ```json
  {
    "user": {
      "userId": "cuid...",
      "email": "student@abes.ac.in",
      "role": "STUDENT"
    }
  }
  ```
- **Possible Errors:** `400 Bad Request` (validation failure / unknown fields), `401 Unauthorized` (invalid credentials or inactive user), `429 Too Many Requests`
- **Ownership / Audit:** Regenerates session ID on login; logs `AUTH_LOGIN_SUCCESS` or `AUTH_LOGIN_FAILED` to `AuditLog`.

---

## 3. Current Authenticated User
- **Method & URL:** `GET /api/auth/me`
- **Required Role:** Any authenticated user (`STUDENT`, `FACULTY`, `ADMIN`)
- **Request Body:** None
- **Response (`200 OK`):**
  ```json
  {
    "user": {
      "userId": "cuid...",
      "email": "student@abes.ac.in",
      "role": "STUDENT"
    }
  }
  ```
- **Possible Errors:** `401 Unauthorized` (missing/expired session)
- **Ownership / Audit:** Returns only the session's own user object.

---

## 4. Logout
- **Method & URL:** `POST /api/auth/logout`
- **Required Role:** Any authenticated user
- **Request Body:** None
- **Response (`200 OK`):** Clears `erp.sid` cookie and destroys Redis session:
  ```json
  { "message": "Logged out successfully" }
  ```
- **Possible Errors:** `401 Unauthorized`
- **Ownership / Audit:** Logs `AUTH_LOGOUT` to `AuditLog`.

---

## 5. Student Dashboard
- **Method & URL:** `GET /api/student/dashboard`
- **Required Role:** `STUDENT`
- **Request Body:** None
- **Response (`200 OK`):** `{ meta, timetable, attendance, results }`
- **Possible Errors:** `401 Unauthorized`, `403 Forbidden` (non-student role), `404 Not Found` (missing student profile)
- **Ownership / Audit:** Identity derived strictly from `req.session.user.userId` (no URL/query `studentId` accepted — prevents IDOR).

---

## 6. Student Profile
- **Method & URL:** `GET /api/student/profile`
- **Required Role:** `STUDENT`
- **Request Body:** None
- **Response (`200 OK`):** `{ rollNumber, fullName, email, role, section, labGroup, electiveCode, semester, session, classroom, timetableEffectiveFrom, memberSince }`
- **Possible Errors:** `401 Unauthorized`, `403 Forbidden`, `404 Not Found`
- **Ownership / Audit:** Scoped strictly to `req.session.user.userId`.

---

## 7. Academic Calendar
- **Method & URL:** `GET /api/student/calendar`
- **Required Role:** `STUDENT`
- **Request Body:** None
- **Response (`200 OK`):** `{ events: Array<{ id, title, description, category, eventDate, endDate, location }> }`
- **Possible Errors:** `401 Unauthorized`, `403 Forbidden`
- **Ownership / Audit:** Institutional academic calendar events ordered by `eventDate`.

---

## 8. Faculty Profile & Assignments
- **Method & URL:** `GET /api/faculty/me`
- **Required Role:** `FACULTY`
- **Response (`200 OK`):** `{ employeeCode, fullName, email, department, assignments: Array<{ id, section, subjectCode, subjectName }> }`
- **Possible Errors:** `401 Unauthorized`, `403 Forbidden`, `404 Not Found`
- **Ownership / Audit:** Scoped to `req.session.user.userId`.

---

## 9. Assigned Section Students
- **Method & URL:** `GET /api/faculty/students?section=CSE-XX&subjectCode=25CS301`
- **Required Role:** `FACULTY`
- **Response (`200 OK`):** `{ section, subjectCode, subjectName, students }`
- **Possible Errors:** `401 Unauthorized`, `403 Forbidden` (if faculty is not assigned to that `(subjectCode, section)`), `404 Not Found`
- **Ownership / Audit:** Server verifies `FacultyAssignment` before returning student records.

---

## 10. Update Student Attendance (Transactional)
- **Method & URL:** `PATCH /api/faculty/attendance`
- **Required Role:** `FACULTY`
- **Request Body:** `{ studentRollNumber, subjectCode, total, present, absent }`
- **Possible Errors:** `400 Bad Request` (`present + absent !== total`), `401 Unauthorized`, `403 Forbidden` (unassigned faculty or cross-origin CSRF), `404 Not Found`
- **Ownership / Audit:** Verifies `FacultyAssignment`; updates `AttendanceSummary` and writes `FACULTY_ATTENDANCE_UPDATE` to `AuditLog` inside a single `prisma.$transaction`.

---

## 11. Update Student Marks (Transactional)
- **Method & URL:** `PATCH /api/faculty/marks`
- **Required Role:** `FACULTY`
- **Request Body:** `{ studentRollNumber, subjectCode, semester, obtained, max }`
- **Possible Errors:** `400 Bad Request` (`obtained > max`), `401 Unauthorized`, `403 Forbidden`, `404 Not Found`
- **Ownership / Audit:** Verifies `FacultyAssignment`; updates `SubjectResult` and writes `FACULTY_MARKS_UPDATE` to `AuditLog` inside a single `prisma.$transaction`.

---

## 12. Admin Audit Logs
- **Method & URL:** `GET /api/admin/audit-logs?limit=50`
- **Required Role:** `ADMIN`
- **Possible Errors:** `401 Unauthorized`, `403 Forbidden`
- **Ownership / Audit:** Read-only view of immutable `AuditLog` records.

---

## 13. Admin Assign Faculty
- **Method & URL:** `POST /api/admin/faculty-assignments`
- **Required Role:** `ADMIN`
- **Request Body:** `{ employeeCode, subjectCode, section }`
- **Possible Errors:** `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`
- **Ownership / Audit:** Creates `FacultyAssignment` and writes `ADMIN_FACULTY_ASSIGNMENT_CREATE` to `AuditLog` in a transaction.

---

## 14. Admin Upsert Timetable Slot
- **Method & URL:** `PUT /api/admin/timetable`
- **Required Role:** `ADMIN`
- **Request Body:** `{ section, dayOfWeek, periodNumber, timeRange, subjectCode, facultyName, room, type }`
- **Possible Errors:** `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`
- **Ownership / Audit:** Upserts `TimetableSlot` and writes `ADMIN_TIMETABLE_UPSERT` to `AuditLog` in a transaction.

---

## 15. Portal Capability Matrix & Planned Phase 10B Endpoints

| Portal | Capability | Status | Endpoint | Role & Ownership |
| :--- | :--- | :--- | :--- | :--- |
| **Student** | Dashboard, attendance, timetable, marks | Implemented | `GET /api/student/dashboard` | `STUDENT`, session `userId` only |
| **Student** | Profile | Implemented | `GET /api/student/profile` | `STUDENT`, session `userId` only |
| **Student** | Academic calendar | Implemented | `GET /api/student/calendar` | `STUDENT` |
| **Faculty** | Assigned sections & profile | Implemented | `GET /api/faculty/me` | `FACULTY`, session `userId` only |
| **Faculty** | Assigned section students | Implemented | `GET /api/faculty/students` | `FACULTY` + `FacultyAssignment` check |
| **Faculty** | Attendance update | Implemented | `PATCH /api/faculty/attendance` | `FACULTY` + `FacultyAssignment` + `AuditLog` |
| **Faculty** | Marks update | Implemented | `PATCH /api/faculty/marks` | `FACULTY` + `FacultyAssignment` + `AuditLog` |
| **Faculty** | Faculty timetable | **Planned (Phase 10B)** | `GET /api/faculty/timetable` | `FACULTY`, filtered to assigned sections/subjects only |
| **Management** | Audit logs | Implemented | `GET /api/admin/audit-logs` | `ADMIN`, read-only |
| **Management** | Faculty assignments | Implemented | `POST /api/admin/faculty-assignments` | `ADMIN` + `AuditLog` |
| **Management** | Timetable administration | Implemented | `PUT /api/admin/timetable` | `ADMIN` + `AuditLog` + cache invalidation |
| **Management** | User provisioning (Student/Faculty) | **Planned (Phase 10B)** | `POST /api/admin/users` | `ADMIN`, Argon2id hash, `AuditLog` (`ADMIN_USER_CREATE`) |


