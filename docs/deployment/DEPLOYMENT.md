# Deployment Guide — ATHAR

## 1. Local Windows Development (Recommended)

1. Ensure Python 3.11+ and Node.js 20+ are installed.
2. Double-click or run `Start-ATHAR.bat`.
3. Services:
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:8000`
   - OpenAPI Docs: `http://localhost:8000/docs`
4. Stop cleanly with `Stop-ATHAR.bat` (only stops ATHAR PIDs recorded at launch).

## 2. Docker Compose (PostgreSQL 16 + pgvector + Redis)

```powershell
Copy-Item .env.example .env
# Edit .env with a secure SESSION_SECRET and POSTGRES_PASSWORD
docker compose up --build
```

## 3. Production Architecture Checklist

- **Frontend (`apps/web`)**: Deploy on Vercel / Netlify / containerized Node.js host with `NEXT_PUBLIC_API_URL` pointing to HTTPS API domain.
- **Backend (`apps/api`)**: Deploy on Railway / Render / Fly.io / VPS with Gunicorn+Uvicorn workers.
- **Database**: Managed PostgreSQL 16 with `pgvector` extension enabled. Run `alembic upgrade head`.
- **Security**:
  - `APP_ENV=production`
  - `DEBUG=false`
  - `COOKIE_SECURE=true`
  - `SEED_DEMO_ACCOUNTS=false`
  - Cryptographically random 64-char `SESSION_SECRET`
  - Configure HTTPS termination & strict `CORS_ORIGINS`.
