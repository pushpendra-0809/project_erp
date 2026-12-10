# College ERP Backend

Production-grade **NestJS + TypeScript + PostgreSQL + Prisma + Redis** backend for the College ERP platform.

## Security & Architecture Highlights

- **Default-Deny RBAC:** Global `AuthGuard` and `RolesGuard` protect every route unless explicitly marked `@Public()`.
- **IDOR Prevention:** Student endpoints derive identity strictly from the authenticated Redis session (`req.session.user.userId`)—never from user-supplied IDs.
- **Session & Password Security:** Server-side HTTP-only, `SameSite=Lax` cookie sessions stored in Redis (`connect-redis`) + `Argon2id` password hashing.
- **Input & Config Validation:** Strict startup env validation with Zod (`src/config/env.validation.ts`) and global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`).
- **Hardening & Observability:** `helmet`, CORS (`credentials: true`), Redis/memory rate limiting (`@nestjs/throttler`), centralized exception filter, structured Pino logging (with cookie/password redaction), and database `AuditLog` entries.

## Local Setup (Windows / Docker Desktop)

1. **Start PostgreSQL & Redis:**
   ```powershell
   cd backend
   docker compose up -d
   ```

2. **Configure environment:**
   ```powershell
   Copy-Item .env.example .env
   ```

3. **Install dependencies, generate Prisma client, migrate & seed:**
   ```powershell
   npm install
   npx prisma generate
   npx prisma migrate dev --name init
   npx prisma db seed
   ```

4. **Start the dev server (`http://localhost:5000/api`):**
   ```powershell
   npm run start:dev
   ```

5. **Verify Health Check:**
   `GET http://localhost:5000/api/health`

## Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| Student | `student@abes.ac.in` | `CollegeERP@2026` |
| Student 2 (IDOR check) | `student2@abes.ac.in` | `CollegeERP@2026` |
| Faculty | `faculty@abes.ac.in` | `CollegeERP@2026` |
| Admin | `admin@abes.ac.in` | `CollegeERP@2026` |

## Testing

```powershell
npm test
npm run build
```
