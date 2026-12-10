# OWASP ZAP Security Scan Report

Scan Date: `2026-12-08`
Scanner: `ghcr.io/zaproxy/zaproxy:stable`

## 1. Backend Unauthenticated Baseline (`http://host.docker.internal:5000/api/health`)
- **Initial Run:** `PASS: 67`, `FAIL-NEW: 0`, `WARN-NEW: 1` (`Storable and Cacheable Content [10049]`).
- **Remediation:** Added `Cache-Control: no-store, no-cache, must-revalidate, private` and `Pragma: no-cache` on `/api` in [app.setup.ts](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/src/app.setup.ts), plus header assertion in [erp.security.e2e-spec.ts](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/test/security/erp.security.e2e-spec.ts).
- **Retest Run:** `PASS: 67`, `FAIL-NEW: 0`, `WARN-NEW: 1` (`Non-Storable Content [10049]` — confirming non-cacheable API responses).

## 2. Frontend Production Preview Baseline (`http://172.16.34.102:4173`)
- **Initial Run:** `PASS: 61`, `FAIL-NEW: 0`, `WARN-NEW: 7` (missing `X-Frame-Options`, `X-Content-Type-Options`, `CSP`, `Permissions-Policy`, `COEP`).
- **Remediation:** Configured `preview.headers` in [vite.config.js](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/frontend/vite.config.js) with `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Embedder-Policy`, `Cross-Origin-Resource-Policy: same-origin`, and strict `Content-Security-Policy`.
- **Retest Run:** `PASS: 64`, `FAIL-NEW: 0`, `WARN-NEW: 4` (`[10020]`, `[10021]`, `[10038]`, `[10063]` all turned `PASS`; remaining 4 warnings are `Storable but Non-Cacheable Content [10049]`, `CSP: style-src unsafe-inline [10055]`, `Modern Web Application [10109]`, and `[90004]` which was subsequently mitigated by adding `Cross-Origin-Resource-Policy: same-origin`).

## 3. Authenticated API Scans (`zap-api-scan.py` + `openapi.json`)
Executed independently across all 3 institutional roles using live `erp.sid` Redis session cookies injected via ZAP replacer rules (`8` GET paths in [openapi.json](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/docs/openapi.json); state-changing `POST`/`PATCH`/`PUT` endpoints are covered by our Jest/Supertest suite [erp.security.e2e-spec.ts](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/test/security/erp.security.e2e-spec.ts) to avoid mutating or deleting seeded DB state during spidering):

| Role Context | Imported URLs | Total URLs Scanned | PASS | WARN-NEW | FAIL-NEW | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Student** (`student@abes.ac.in`) | 14 | 52 | 120 | 0 | 0 | Only Informational (`10049`, `10112`, `100000`) |
| **Faculty** (`faculty@abes.ac.in`) | 14 | 54 | 118 | 2 | 0 | `10023` & `90022` triggered solely by `429 Too Many Requests` when `ThrottlerGuard` throttled active scan bursts |
| **Admin** (`admin@abes.ac.in`) | 14 | 55 | 120 | 0 | 0 | Only Informational (`10049`, `10112`, `100000`) |
