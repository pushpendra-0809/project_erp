# Zero-Cost Staging Deployment Runbook

This runbook deploys the full College ERP stack (`docker-compose.prod.yml` + `docker-compose.staging.yml`) with **automatic HTTPS/TLS via Caddy** at zero cost.

---

## 1. Zero-Cost Hosting Options
1. **Oracle Cloud Always Free VM (Recommended):** Up to 4 ARM OCPUs / 24 GB RAM free tier; install Ubuntu 24.04 + Docker Engine + Docker Compose plugin.
2. **GitHub Student Developer Pack:** Free credits on DigitalOcean (\$200) or Azure (\$100) for an Ubuntu 24.04 VM.
3. **Free HTTPS Testing Without a VPS (Local + Cloudflare Tunnel / Caddy):**
   - For local HTTPS testing, set `STAGING_DOMAIN=localhost` and `FRONTEND_ORIGIN=https://localhost`.
   - For a temporary public HTTPS URL from your laptop, run `cloudflared tunnel --url http://localhost:80` (free, no account required for quick tunnels).

---

## 2. Configure Staging Secrets (Never Commit `.env.staging`)
```bash
cp .env.staging.example .env.staging
# Edit .env.staging with strong generated values:
# openssl rand -base64 32
```

- Set `STAGING_DOMAIN` to your domain (or free DuckDNS subdomain like `college-erp-staging.duckdns.org`).
- Set `FRONTEND_ORIGIN=https://<your-STAGING_DOMAIN>`.
- **Proxy Hop Note:** Caddy terminates TLS and passes `X-Forwarded-Proto: https` to Nginx ([frontend/nginx.conf](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/frontend/nginx.conf)), which preserves `$http_x_forwarded_proto` for NestJS (`trust proxy = 1` in [app.setup.ts](file:///C:/Users/LOQ/.gemini/antigravity/scratch/project_erp_s/backend/src/app.setup.ts)).

---

## 3. Deploy & Verify
```bash
# 1. Boot stack with Caddy TLS edge
docker compose --env-file .env.staging -f docker-compose.prod.yml -f docker-compose.staging.yml --profile monitoring up -d --build

# 2. Verify health & metrics boundary
curl -fsS https://$STAGING_DOMAIN/api/health
curl -i https://$STAGING_DOMAIN/api/metrics   # Expect HTTP 403
```

---

## 4. Authenticated OWASP ZAP & Soak Verification
```bash
# Authenticated ZAP API scan against staging OpenAPI spec
docker run --rm -v "$PWD/zap-reports:/zap/wrk:rw" ghcr.io/zaproxy/zaproxy:stable \
  zap-api-scan.py -t https://$STAGING_DOMAIN/api/docs-json -f openapi -r staging-zap-report.html

# Multi-user soak test (use synthetic test accounts only)
PERF_MODE=soak LOAD_BASE_URL=https://$STAGING_DOMAIN/api LOAD_ORIGIN=https://$STAGING_DOMAIN \
  node backend/test/load/perf-suite.js
```

---

## 5. Backup & Restore Verification
```bash
CONTAINER_NAME=<postgres-container-name> ./backend/scripts/backup-postgres.sh
CONTAINER_NAME=<postgres-container-name> ./backend/scripts/restore-postgres.sh ./backend/scripts/backups/<dump-file>.dump
```
