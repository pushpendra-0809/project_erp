# College ERP — Academic & Campus Management System

A full-stack College Enterprise Resource Planning (ERP) platform designed to streamline academic operations across **Student**, **Faculty**, and **Admin** portals, with role-based access control (RBAC), real-time attendance & marks tracking, assignment workflows, Excel reporting, and production-grade security hardening.

---

## Live Deployment

| Service | Platform | Live Link |
| :--- | :--- | :--- |
| **Frontend (Web App)** | Vercel | https://project-erp-three.vercel.app/login |
| **Backend API** | Render | `https://abes-erp-backend.onrender.com/api` |
| **Backend Health Check** | Render | https://abes-erp-backend.onrender.com/api/health |

> **Note:** The backend runs on Render's free tier and may take a few seconds to wake up on the first request after inactivity.

---

## Key Features

### Student Portal
- **Dashboard:** Overview of attendance summary, upcoming classes, and academic updates
- **Attendance:** Subject-wise attendance tracking and visual analytics
- **Classes & Timetable:** Enrolled courses and class schedules
- **Assignments:** View assigned coursework and submit files
- **Results:** Semester grades and marks breakdown
- **Academic Calendar & Profile:** Institutional calendar events and student profile view

### Faculty Portal
- **Dashboard:** Assigned classes and quick academic actions
- **Attendance Management:** Mark and review student attendance per class
- **Marks Management:** Enter and update student assessment scores
- **Assignments:** Create assignments and review student submissions
- **Classes, Students & Calendar:** Class rosters, student lists, academic calendar, and faculty profile

### Admin Portal
- **Academic Setup:** Manage departments, classes, subjects, timetables, and faculty allocations
- **User & Role Management:** Manage students, faculty, and admin user accounts
- **Attendance & Reports:** Institution-wide attendance oversight and sanitized `.xlsx` report exports (ExcelJS)
- **Audit Logs & Calendar:** Track sensitive administrative actions and manage the institutional calendar

### Security & Reliability
- **Default-Deny RBAC:** Global `AuthGuard` and `RolesGuard` protecting all routes unless explicitly marked `@Public()`
- **IDOR Prevention:** Student identity derived strictly from server-side Redis sessions (`req.session.user.userId`)
- **Authentication & Sessions:** HTTP-only `SameSite=Lax` cookie sessions backed by Redis (`connect-redis`) and `Argon2id` password hashing
- **Hardening & Observability:** `helmet`, strict CORS, rate limiting (`@nestjs/throttler`), Zod env validation, Pino structured logging, Prometheus metrics, and BullMQ outbox worker

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, React Router 8, Tailwind CSS 4, Axios, Recharts, Lucide React, ExcelJS, Vercel Analytics |
| **Backend** | Node.js, NestJS 11 (`@nestjs/platform-express`), TypeScript, Express Session, BullMQ, Helmet, Pino |
| **Database & Cache** | PostgreSQL, Prisma ORM, Redis (`ioredis`) |
| **Testing & CI/CD** | Vitest + React Testing Library, Jest + Supertest, ESLint, Prettier, Docker Compose, GitHub Actions, Vercel, Render |

---

## Project Structure

```text
ERP/
├── frontend/                 # React + Vite SPA (Student, Faculty, Admin portals)
│   ├── src/
│   │   ├── components/       # Shared UI & portal layouts/sidebars
│   │   ├── features/         # auth/, student/, faculty/, admin/ modules & pages
│   │   ├── hooks/            # Data fetching & theme hooks
│   │   ├── lib/              # Excel export, file validation, timetable utilities
│   │   ├── routes/           # Role-protected application routes
│   │   ├── services/         # Axios API clients & domain services
│   │   └── test/             # Vitest unit & portal integration tests
│   └── vercel.json           # Vercel SPA rewrites, API proxy to Render & security headers
├── backend/                  # NestJS + Prisma + PostgreSQL + Redis API
│   ├── prisma/               # Database schema, migrations & seed script
│   └── src/                  # auth, student, faculty, admin, assignments, audit, health, worker
├── monitoring/               # Prometheus & observability configuration
├── staging/                  # Staging deployment & Caddy TLS configs
├── render.yaml               # Render Infrastructure-as-Code blueprint
├── docker-compose.prod.yml   # Production container stack
└── .github/workflows/        # CI, security scans & Render keep-alive workflow
```

---

## Local Development Setup

### Prerequisites
- **Node.js** v20+ and **npm**
- **Docker Desktop** (for local PostgreSQL & Redis)

### 1. Clone the Repository
```bash
git clone https://github.com/pushpendra-0809/project_erp.git
cd project_erp
```

### 2. Backend Setup
```bash
cd backend

# Start PostgreSQL & Redis containers
docker compose up -d

# Configure environment variables
cp .env.example .env

# Install dependencies, generate Prisma client, run migrations & seed data
npm install
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed

# Start backend dev server (http://localhost:5000/api)
npm run start:dev
```

### 3. Frontend Setup
```bash
cd frontend

# Install dependencies
npm install

# Start Vite dev server (http://localhost:5173)
npm run dev
```

---

## Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `student@abes.ac.in` | `CollegeERP@2026` |
| **Student 2** | `student2@abes.ac.in` | `CollegeERP@2026` |
| **Faculty** | `faculty@abes.ac.in` | `CollegeERP@2026` |
| **Admin** | `admin@abes.ac.in` | `CollegeERP@2026` |

---

## Testing & Verification

### Backend
```bash
cd backend
npm test                # Unit tests (Jest)
npm run test:security   # Security E2E suite
npm run build           # Production TypeScript build
```

### Frontend
```bash
cd frontend
npm test                # Unit & portal tests (Vitest)
npm run lint            # ESLint checks
npm run build           # Production Vite bundle
```

---

## Deployment

- **Frontend:** Deployed on **Vercel** from the `frontend/` directory. API requests to `/api/*` are proxied to Render via `frontend/vercel.json`.
- **Backend & Databases:** Defined in `render.yaml` (Render Web Service + PostgreSQL + Redis Key-Value store).
- **Keep-Alive:** `.github/workflows/keep-alive.yml` pings the Render `/api/health` endpoint every 12 minutes when `RENDER_HEALTH_URL` is configured in GitHub repository variables.
