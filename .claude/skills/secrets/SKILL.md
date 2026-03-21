---
name: secrets
description: Infisical secrets management for Maptelli — initialize project, export env files, harden backend config, create .env.example, and add GitHub Actions CI/CD integration
allowed-tools: Read, Write, Edit, Bash, Glob, Grep
model: inherit
---

# Secrets Management Skill

## Mission

Initialize Infisical for the Maptelli project, generate environment files for local development, harden the backend config against insecure defaults, create a `.env.example` template for onboarding, and wire up GitHub Actions for CI/CD secret injection.

## Current State

| Item | Status |
|------|--------|
| `.infisical.json` | Missing — project never initialized |
| `backend/.env` | Missing — no local secrets file |
| `frontend/.env.local` | Missing — no frontend env file |
| `.env.example` | Missing — no onboarding template |
| `SECRET_KEY` in `config.py` | Hardcoded insecure value |
| GitHub Actions Infisical | No integration |

## 6-Step Implementation

### Step 1: Verify CLI and initialize

Check if Infisical CLI is available:

```bash
npx @infisical/cli --version
```

If the project has not been initialized (no `.infisical.json`), the user must run:

```bash
cd C:/Users/Andrew/DEVELLO/maptelli
npx @infisical/cli login
npx @infisical/cli init
```

Select "Infisical Cloud (US Region)" when prompted. This creates `.infisical.json` which is already gitignored.

> Note: `init` is interactive and requires user input — Claude cannot run it autonomously. Provide the exact command and tell the user what to expect.

### Step 2: Create `.env.example`

Create `backend/.env.example` — the onboarding template with all keys but no real values:

```bash
# Maptelli Backend Environment Variables
# Copy this file to backend/.env and fill in values.
# Or generate automatically: npx @infisical/cli export --env=development > backend/.env
#
# REQUIRED variables must be set before the backend will start.
# OPTIONAL variables enable specific features when set.

# ── Database ──────────────────────────────────────────────────────────────────
# REQUIRED: PostgreSQL with PostGIS. Local Docker default shown.
DATABASE_URL=YOUR_DATABASE_URL_HERE

# ── Redis ─────────────────────────────────────────────────────────────────────
# REQUIRED: Used for caching and Celery broker.
REDIS_URL=redis://localhost:6379/0

# ── Security ──────────────────────────────────────────────────────────────────
# REQUIRED: Generate with: openssl rand -hex 32
SECRET_KEY=

# ── Celery ────────────────────────────────────────────────────────────────────
# OPTIONAL: Defaults to REDIS_URL if not set.
CELERY_BROKER_URL=redis://localhost:6379/1
CELERY_RESULT_BACKEND=redis://localhost:6379/1

# ── Email Alerts (SendGrid) ───────────────────────────────────────────────────
# OPTIONAL: Required for saved search email alerts.
SENDGRID_API_KEY=

# ── Google Ads Integration ────────────────────────────────────────────────────
# OPTIONAL: Required for Google Ads audience sync feature.
GOOGLE_ADS_CLIENT_ID=
GOOGLE_ADS_CLIENT_SECRET=
GOOGLE_ADS_DEVELOPER_TOKEN=

# ── Geocoding (HERE) ─────────────────────────────────────────────────────────
# OPTIONAL: Required for address search/geocoding.
HERE_API_KEY=

# ── AI Services ───────────────────────────────────────────────────────────────
# OPTIONAL: Required for RoofIQ, SolarFit, and other AI analysis products.
OPENAI_API_KEY=
ANTHROPIC_API_KEY=

# ── Web Scraping ──────────────────────────────────────────────────────────────
# OPTIONAL: Required for Firecrawl-based property data ingestion.
FIRECRAWL_API_KEY=

# ── CORS ──────────────────────────────────────────────────────────────────────
# OPTIONAL: Defaults to http://localhost:3000
FRONTEND_URL=http://localhost:3000
```

Also create `frontend/.env.example`:

```bash
# Maptelli Frontend Environment Variables
# Copy this file to frontend/.env.local and fill in values.
# Or generate: npx @infisical/cli export --env=development > frontend/.env.local

# ── Maps ──────────────────────────────────────────────────────────────────────
# REQUIRED: Mapbox access token for tile rendering.
NEXT_PUBLIC_MAPBOX_TOKEN=

# ── Alternative Maps ─────────────────────────────────────────────────────────
# OPTIONAL: NextBillion.ai maps API key.
NEXTBILLION_API_KEY=
```

### Step 3: Harden `backend/app/core/config.py`

Read the file first, then make these targeted edits:

1. **Remove the hardcoded SECRET_KEY default** — change from:
   ```python
   SECRET_KEY: str = "your-secret-key-change-in-production"
   ```
   to:
   ```python
   SECRET_KEY: str  # REQUIRED — generate with: openssl rand -hex 32
   ```

2. **Add inline comment to DATABASE_URL and REDIS_URL** indicating they are local-only defaults:
   ```python
   # Local Docker Compose default — override via Infisical in staging/prod
   DATABASE_URL: str = "YOUR_LOCAL_DATABASE_URL_HERE"
   ```

3. Do NOT remove other defaults — they are acceptable for local development.

### Step 4: Add Infisical secrets set commands

Provide the user with the exact CLI commands to populate Infisical with all required secrets. Generate a secure SECRET_KEY:

```bash
# Generate a secure SECRET_KEY
python -c "import secrets; print(secrets.token_hex(32))"

# Set required secrets in Infisical development environment
npx @infisical/cli secrets set DATABASE_URL="YOUR_DATABASE_URL_HERE" --env=development
npx @infisical/cli secrets set REDIS_URL="redis://localhost:6379/0" --env=development
npx @infisical/cli secrets set SECRET_KEY="<generated-value>" --env=development

# Verify secrets are stored
npx @infisical/cli secrets --env=development
```

### Step 5: Generate local `.env` files from Infisical

After secrets are populated in Infisical:

```bash
# Export to backend/.env
npx @infisical/cli export --env=development --format=dotenv > backend/.env

# Export to frontend/.env.local
npx @infisical/cli export --env=development --format=dotenv --path="/frontend" > frontend/.env.local
```

Alternatively, use `infisical run` to inject secrets at runtime without a file:

```bash
# Backend
npx @infisical/cli run --env=development -- uvicorn app.main:app --reload

# Frontend
npx @infisical/cli run --env=development -- npm run dev
```

### Step 6: Create GitHub Actions CI workflow with Infisical

Create `.github/workflows/backend-ci.yml`:

```yaml
name: Backend CI

on:
  push:
    paths:
      - 'backend/**'
  pull_request:
    paths:
      - 'backend/**'

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgis/postgis:15-3.3
        env:
          POSTGRES_DB: maptelli_test
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
          cache: 'pip'
          cache-dependency-path: backend/requirements.txt

      - name: Pull secrets from Infisical
        uses: infisical/infisical-action@v3
        with:
          client-id: ${{ secrets.INFISICAL_CLIENT_ID }}
          client-secret: ${{ secrets.INFISICAL_CLIENT_SECRET }}
          env-slug: development
          project-slug: maptelli
          export-type: env

      - name: Install dependencies
        run: cd backend && pip install -r requirements.txt

      - name: Lint (ruff)
        run: cd backend && ruff check .

      - name: Type check (mypy)
        run: cd backend && mypy .

      - name: Run tests
        env:
          DATABASE_URL: YOUR_TEST_DATABASE_URL_HERE
          REDIS_URL: redis://localhost:6379/0
        run: cd backend && pytest --cov=app --cov-fail-under=80
```

Create `.github/workflows/frontend-ci.yml`:

```yaml
name: Frontend CI

on:
  push:
    paths:
      - 'frontend/**'
  pull_request:
    paths:
      - 'frontend/**'

jobs:
  test:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json

      - name: Pull secrets from Infisical
        uses: infisical/infisical-action@v3
        with:
          client-id: ${{ secrets.INFISICAL_CLIENT_ID }}
          client-secret: ${{ secrets.INFISICAL_CLIENT_SECRET }}
          env-slug: development
          project-slug: maptelli
          export-type: env

      - name: Install dependencies
        run: cd frontend && npm ci

      - name: Lint
        run: cd frontend && npm run lint

      - name: Type check + build
        run: cd frontend && npm run build
```

> After creating these workflows, the user must add `INFISICAL_CLIENT_ID` and `INFISICAL_CLIENT_SECRET` as GitHub Actions secrets. These are machine identity credentials generated in the Infisical dashboard under **Settings → Machine Identities**.

## File Manifest

| Action | File | Description |
|--------|------|-------------|
| CREATE | `backend/.env.example` | All backend env var keys with empty values and comments |
| CREATE | `frontend/.env.example` | All frontend env var keys with empty values and comments |
| EDIT | `backend/app/core/config.py` | Remove hardcoded SECRET_KEY default; add LOCAL-ONLY comments |
| CREATE | `.github/workflows/backend-ci.yml` | Backend CI with Infisical secret injection |
| CREATE | `.github/workflows/frontend-ci.yml` | Frontend CI with Infisical secret injection |

## User Setup Instructions (Cannot Be Automated)

These steps require interactive user input — provide as clear instructions:

1. `npx @infisical/cli login` — browser OAuth flow
2. `npx @infisical/cli init` — select project and environments in terminal prompts
3. Create Infisical machine identity in dashboard for GitHub Actions
4. Set `INFISICAL_CLIENT_ID` + `INFISICAL_CLIENT_SECRET` in GitHub repo → Settings → Secrets

## Verification Checklist

- [ ] `backend/.env.example` created with all keys documented
- [ ] `frontend/.env.example` created
- [ ] `backend/app/core/config.py` no longer has `"your-secret-key-change-in-production"` default
- [ ] `.github/workflows/backend-ci.yml` exists with Infisical action step
- [ ] `.github/workflows/frontend-ci.yml` exists with Infisical action step
- [ ] `backend/.env` and `frontend/.env.local` are listed in `.gitignore`
- [ ] `npx @infisical/cli run --env=development -- uvicorn app.main:app --reload` starts cleanly
- [ ] No secret values appear anywhere in committed files
