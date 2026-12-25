# Contributing to ATHAR — أثر

Thank you for helping preserve human knowledge and empower future generations.

## Ground Rules

1. **No fake functionality**: Every button, chart, citation, and status must connect to real backend logic or clearly labeled development fixtures.
2. **Respect copyright & cultural heritage**: Never submit unauthorized transcripts, scraped video content, or fabricated source URLs.
3. **Safety first**: Do not allow AI or simulations to claim real-world competence or certify hazardous tool operation.
4. **Conventional atomic commits**:
   - `feat(scope): ...`
   - `fix(scope): ...`
   - `test(scope): ...`
   - `docs(scope): ...`

## Local Verification Before Opening a PR

```powershell
# Backend tests
.\.venv\Scripts\python.exe -m pytest apps\api\tests -v

# Frontend typecheck & build
Set-Location apps\web
npm run typecheck
npm run build
```

## Architecture Principles

- Keep the backend modular (domain boundaries inside `apps/api/app`).
- Keep simulation logic deterministic and separate from React rendering.
- Validate every external input with Pydantic (backend) and TypeScript/Zod (frontend).
- Enforce authorization on every protected backend route.
