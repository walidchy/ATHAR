# Running ATHAR

## On your own machine

The [README](../../README.md#run-it) has the commands. `Start-ATHAR.bat` checks that everything is there, starts the API on port 8010 and the web app on port 3010, and waits until both answer. It installs nothing: when something is missing it prints the command to run. `Stop-ATHAR.bat` stops the two programs it recorded and no other.

`python -m app.cli doctor`, from `apps/api`, says what is installed and what is missing.

## With Docker

```powershell
docker compose up --build
```

This runs PostgreSQL 17, the API and the web app in development mode, with the demonstration accounts, reachable from this machine only. It is for looking around, not for visitors.

## On a server

ATHAR has not been put online yet. The containers are built and tried on every push; what follows is what the code asks for, not the story of a deployment.

### The API

One process, with a disk that is kept:

```bash
docker build -f apps/api/Dockerfile --build-arg WITH_SPEECH=true -t athar-api .
```

Without a container, `python -m app.cli serve --host 0.0.0.0` starts it, from `apps/api`. That is not the same as calling `uvicorn`: it keeps quiet connections open, and the web app needs them that way.

| Variable | Value |
|---|---|
| `APP_ENV` | `production` |
| `SESSION_SECRET` | a private random value of 32 characters or more |
| `COOKIE_SECURE` | `true`. The site has to be served over HTTPS |
| `SEED_DEMO_ACCOUNTS` | `false` |
| `DATABASE_URL` | `postgresql+psycopg://...` |
| `STORAGE_ROOT` | a folder on the disk that is kept: the recordings are there |
| `FRONTEND_URL`, `CORS_ORIGINS` | the public address of the web app |
| `TRUST_PROXY_HEADERS`, `TRUSTED_PROXY_COUNT` | `true`, and how many proxies stand in front of the web app: most often 1, the one that ends HTTPS. Without them every visitor has the same address and shares the same limits. Only when nothing reaches the API around them |
| `SMTP_*` | without them messages wait in the outbox and nobody receives them |

The API refuses to start in production with the built-in secret, an insecure cookie or the demonstration accounts. It brings the database up to date when it starts. The first administrator is made by hand:

```bash
python -m app.cli create-admin someone@example.org
```

To have recordings written down, the speech model is fetched once, onto the disk that is kept:

```bash
python -m app.cli fetch-speech-model
```

Run one copy only. The rate limits, the search index and the worker are inside the process.

### The web app

Any host that runs Node.js 20.9 or later:

```bash
docker build -f apps/web/Dockerfile --build-arg ATHAR_API_URL=https://api.example.org -t athar-web .
```

| Variable | Value |
|---|---|
| `ATHAR_API_URL` | where the API is. Next.js writes it into the build and the server reads it too: set it both times, to the same value |
| `ATHAR_SITE_URL` | the public address, for `robots.txt`, the site map and the picture shown when a link is shared |

The API does not have to be reachable by visitors. The web app passes their requests on.

### Before it is opened to people

- Have it reviewed against Moroccan law 09-08 and whatever else applies. The pages about privacy and terms say what the software does; nobody has checked them as legal texts.
- Back up the database and the storage folder together: one is useless without the other.
- Decide who answers when a practitioner asks for a recording to be taken down.

## Offline

The site can be installed as an application. Its service worker does one thing: when a page cannot be fetched, it shows one that says so. It keeps nothing else, no lesson, no answer and nothing of an account. It is not registered in development.
