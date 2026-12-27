# Deployment Guide — ATHAR

## 1. Local Windows Development (Recommended)

1. Ensure Python 3.11+ and Node.js 20.9+ are installed.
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

## 4. Installable PWA and Offline Behavior

- Serve production over HTTPS (localhost is also treated as a secure origin by browsers).
- The production frontend registers `/sw.js`; the development server intentionally does not register a service worker.
- ATHAR caches only the public landing page when its response permits storage, immutable Next.js assets, public brand icons, and the static offline page.
- API requests, authentication routes, account pages, and course or other learning content are not cached. A failed navigation to a non-homepage route shows the offline page instead of replaying a cached private screen.
- The app shows a localized offline notice when connectivity is lost while it is open. Install availability and prompts are controlled by each browser and operating system.
