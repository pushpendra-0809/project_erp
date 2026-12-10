# College ERP — Threat Model

## Assets Protected
1. Student academic records (attendance, internal/semester marks, personal roll/section metadata).
2. Faculty academic write privileges (scoped strictly to assigned sections and subjects).
3. Administrative configuration & immutable audit trail (`AuditLog`, `FacultyAssignment`, `TimetableSlot`).
4. Session identifiers & credentials (`erp.sid` in Redis, Argon2id password hashes).

## Primary Threats & Implemented Mitigations

| Threat (STRIDE / OWASP) | Attack Vector | Mitigation |
| :--- | :--- | :--- |
| **Broken Access Control / IDOR** | Student passes another student's ID or Faculty modifies unassigned section | Student endpoints read `session.user.userId` exclusively; Faculty endpoints verify `FacultyAssignment` server-side before querying or mutating |
| **Privilege Escalation** | Student or Faculty calls Admin or cross-role routes | Global default-deny `AuthGuard` + `RolesGuard` (`@Roles(...)` enforced server-side) |
| **Session Fixation / Hijacking** | Reusing pre-login cookie, XSS cookie theft, stale logout cookie | `req.session.regenerate` on login; `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies; `req.session.destroy` + `clearCookie` on logout |
| **CSRF** | Cross-site `POST`/`PATCH`/`PUT` with ambient session cookie | `SameSite=Lax` cookie + global `CsrfOriginGuard` checking `Origin`, `Referer`, and `Sec-Fetch-Site` against `FRONTEND_ORIGIN` |
| **SQL Injection & Mass Assignment** | Crafted payloads in query/body fields or extra JSON properties (`role: 'ADMIN'`) | Prisma parameterized queries only; global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`) + strict DTO bounds |
| **Audit Tampering / Silent Edits** | Marks/attendance modified without an audit entry | Attendance, marks, assignment, and timetable mutations commit data + `AuditLog` inside a single `prisma.$transaction` |
| **Credential Brute Force & DoS** | High-rate login attempts or oversized payloads | `@nestjs/throttler`, `100kb` JSON body limit, Argon2id memory-hard hashing |
