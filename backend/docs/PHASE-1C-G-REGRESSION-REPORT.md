# Phase 1C-G — Full Cross-Role & Multi-Replica Regression Report

**Date:** 2026-12-14  
**Baseline Commit:** `f47140a` (`feat(frontend): complete Phase 1C-F live Admin Portal API integration and role-aware routing`)  
**Target Stack:** Isolated 3-replica `college_erp_p1cg` (`docker-compose.prod.yml`), torn down with `down -v` after verification.

---

## 1. Cross-Role Access Boundaries (5 Roles)

| Role | Allowed Portals / Endpoints | Denied (`403 Forbidden`) |
| :--- | :--- | :--- |
| **`STUDENT`** | `/student/dashboard`, `/student/profile`, `/student/calendar` (`200`) | `/faculty/me`, `/admin/dashboard` (`403`) |
| **`FACULTY`** | `/faculty/me`, `/faculty/timetable`, `/faculty/calendar`, `/faculty/students` (`200`) | `/student/dashboard`, `/admin/dashboard` (`403`) |
| **`DEPARTMENT_ADMIN` (`CSE` & `ECE`)** | Scoped `/admin/dashboard`, `/admin/students`, `/admin/faculty`, `/admin/attendance`, `/admin/calendar/events` (`200`) | `/student/dashboard`, `/faculty/me`, `/admin/users`, `/admin/audit-logs`, cross-dept calendar deletes (`403`) |
| **`ADMIN` (Legacy)** | All `/admin/*` endpoints including `/admin/audit-logs` (`200`) | `/student/dashboard`, `/faculty/me` (`403`) |
| **`SUPER_ADMIN`** | All `/admin/*` endpoints including `/admin/users` (`200`) | `/student/dashboard`, `/faculty/me` (`403`) |

---

## 2. Integrated Cross-Portal & Security Workflows Verified

1. **CSRF Origin Enforcement:** Authenticated `POST /api/admin/calendar/events` without `Origin`/`Referer` returned `403`.
2. **Faculty Attendance -> Student & Admin Visibility:** `FACULTY` submitted `POST /api/faculty/attendance/session` (`201`), duplicate submission returned `409 Conflict`, and both `STUDENT` (`/student/dashboard`) and `DEPARTMENT_ADMIN` (`/admin/attendance`) reflected `200 OK`.
3. **Department Calendar Event -> Student Visibility & Cross-Dept Isolation:** `CSE` `DEPARTMENT_ADMIN` created `P1CG CSE Workshop` (`201`), `STUDENT` (`/student/calendar`) observed it (`200`), `ECE` `DEPARTMENT_ADMIN` was blocked (`403`) from deleting it, and `CSE` `DEPARTMENT_ADMIN` deleted it cleanly (`200`).
4. **Multi-Replica User Deactivation:** `SUPER_ADMIN` deactivated `deptadmin.ece@abes.ac.in` (`PATCH /api/admin/users/:id/status`), and **3/3** consecutive `GET /api/admin/dashboard` requests across the 3 API replicas returned `401 Unauthorized`.

---

## 3. Build & Test Status
- `npm --prefix frontend run lint`: `exit 0`
- `npm --prefix frontend run build`: `exit 0` (`759ms`)
- `p1cg_regression.js`: `{"status":"PASS","rolesTested":5,"deactivationReplicaChecks":3}` (`exit 0`)
- **Next:** **Phase 1C-H — Final Security & Release Audit** (consolidated review of integrated system, Prisma transitive findings, migration safety, and next release candidate).
