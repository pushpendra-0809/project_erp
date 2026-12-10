# Dependency & Supply-Chain Security Audit

Audit run date: `2026-12-08`

## 1. Frontend (`frontend/`)
- **`npm audit --omit=dev`:** `0` vulnerabilities found.
- **Trivy (`trivy fs --severity HIGH,CRITICAL /repo/frontend/package-lock.json`):** `0` HIGH or CRITICAL vulnerabilities.

## 2. Backend (`backend/`)
- **Remediation Applied:** Upgraded `zod` from `3.25.76` to `^4.6.7`, resolving `GHSA-mrhx-c7xc-m3w5` (`npm test` 13/13 passed and `nest build` exited `0`).
- **Remaining `npm audit --omit=dev` & Trivy (`backend/package-lock.json`):** `4` high / `2` Trivy HIGH transitive findings inside `@prisma/client@6.19.3` → `prisma@6.19.3` → `@prisma/config@6.19.3`:
  - `deepmerge-ts@7.1.5` (`CVE-2026-40345` / `GHSA-ggr8-5vv4-36mx`, fixed in `8.0.0`)
  - `effect@3.21.0` (`CVE-2026-121707` / `GHSA-7589-6fvf-x4pw`, fixed in `3.22.1`)
- **Release Register Assessment (Do Not Treat as Dismissed):**
  - **Package presence:** Verified via `npm ls prisma effect deepmerge-ts --omit=dev` and `ls -d /app/node_modules/...` inside `college_erp_val-backend:latest` that `@prisma/client@6.19.3` pulls `prisma@6.19.3` → `@prisma/config@6.19.3` (`deepmerge-ts@7.1.5`, `effect@3.21.0`) into the production `runner` image's `node_modules`.
  - **Runtime reachability:** NestJS runtime controllers/services import `PrismaClient` (`.prisma/client` + `@prisma/client/runtime`) and do not directly import `@prisma/config`, `deepmerge-ts`, or `effect`.
  - **Exploitability in deployed application:** Absence of direct imports reduces immediate runtime exposure, but presence on disk in `runner` means the packages remain part of the container's attack surface and scanner inventory rather than proven non-exploitable.
  - **Migration / build-tool exposure:** The `builder` and `migrator` stages execute `prisma generate` and `prisma migrate deploy`, where `prisma` / `@prisma/config` are actively invoked; those stages must only run against trusted schemas, config, and internal migration networks.
  - **Remediation status:** `npm audit fix` (without `--force`) proposes downgrading `prisma` to `6.12.0` while leaving `@prisma/client` at `6.19.3` (client/CLI version skew). Retained as an **open release register item** pending a coordinated Prisma major upgrade.

## 3. Container & Secret Scans
- **Gitleaks (`ghcr.io/gitleaks/gitleaks:latest git /repo`):** `2` commits scanned (`692.66 KB`), **no leaks found**.
- **Trivy (`postgres:16-alpine`):** `0` Alpine OS (`3.25.0`) vulnerabilities; `26` Go stdlib CVEs (`25 HIGH`, `1 CRITICAL` — `CVE-2025-68121`) inside `/usr/local/bin/gosu` (container entrypoint privilege-drop utility only, not a network service).
- **Trivy (`redis:7-alpine`):** `7` HIGH, `0` CRITICAL (`busybox` `1.37.0-r20`, `libcrypto3`/`libssl3` `3.5.9-r0`). Mitigated locally/in staging by internal-only Docker networking (`127.0.0.1` / private VPC); update base image digests before production deployment.
