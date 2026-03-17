---
name: ci-cd-setup
description: Create GitHub Actions CI/CD workflows for Maptelli backend pytest/mypy/ruff, frontend Jest/TypeScript/ESLint, and Docker/ECR/EKS deployment
---

# CI/CD Setup

## Purpose
Creates the full GitHub Actions CI/CD pipeline for Maptelli: a backend workflow that runs ruff, mypy, and pytest with PostGIS and Redis service containers; a frontend workflow that runs ESLint, TypeScript build, and Jest; a deployment workflow that builds and pushes Docker images to ECR and deploys to EKS; and a Dependabot configuration for weekly dependency updates on both npm and pip packages. Enforces an 80% backend coverage threshold and requires all checks to pass before merging to main.

## Trigger Conditions
- Setting up CI/CD for the first time on the Maptelli repository
- Adding a new workflow step (e.g., a new linter, a coverage gate)
- Debugging a failing GitHub Actions job
- Configuring branch protection rules to require CI passage before merge
- Rotating or adding CI secrets (DATABASE_URL, REDIS_URL, ANTHROPIC_API_KEY)

## Step-by-Step Execution

### 1. Read existing workflow files and project configs

Check whether `.github/workflows/` exists and contains any files:
```bash
ls /c/Users/Andrew/DEVELLO/maptelli/.github/workflows/ 2>/dev/null || echo "directory missing"
```

Read these project files to ensure workflow steps match the actual project structure:
- `backend/requirements.txt` — to confirm pytest-asyncio, pytest-cov, ruff, mypy are listed
- `frontend/package.json` — to confirm `"test"`, `"build"`, and `"lint"` scripts exist
- `backend/app/core/config.py` — to understand required env vars for tests

### 2. Create `.github/workflows/backend.yml`

Triggers: push to `main`, all pull requests targeting `main`.

Services: PostgreSQL 15 with PostGIS extension, Redis 7.

Full workflow:

```yaml
name: Backend CI

on:
  push:
    branches: [main]
    paths:
      - 'backend/**'
      - '.github/workflows/backend.yml'
  pull_request:
    branches: [main]
    paths:
      - 'backend/**'
      - '.github/workflows/backend.yml'

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgis/postgis:15-3.3
        env:
          POSTGRES_USER: maptelli
          POSTGRES_PASSWORD: maptelli_test
          POSTGRES_DB: maptelli_test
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

    defaults:
      run:
        working-directory: backend

    env:
      DATABASE_URL: postgresql+asyncpg://maptelli:maptelli_test@localhost:5432/maptelli_test
      REDIS_URL: redis://localhost:6379/0
      SECRET_KEY: ci-test-secret-key-not-for-production
      ENVIRONMENT: test

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-python@v5
        with:
          python-version: '3.12'
          cache: 'pip'
          cache-dependency-path: backend/requirements.txt

      - name: Install dependencies
        run: pip install -r requirements.txt

      - name: Run ruff linter
        run: ruff check .

      - name: Run mypy type check
        run: mypy . --ignore-missing-imports --show-error-codes

      - name: Run pytest with coverage
        run: |
          pytest \
            --asyncio-mode=auto \
            -v \
            --tb=short \
            --cov=app \
            --cov-report=term-missing \
            --cov-report=xml \
            --cov-fail-under=80

      - name: Upload coverage report
        uses: codecov/codecov-action@v4
        if: always()
        with:
          file: backend/coverage.xml
          flags: backend
          fail_ci_if_error: false
```

### 3. Create `.github/workflows/frontend.yml`

Triggers: push to `main`, all pull requests targeting `main`.

```yaml
name: Frontend CI

on:
  push:
    branches: [main]
    paths:
      - 'frontend/**'
      - '.github/workflows/frontend.yml'
  pull_request:
    branches: [main]
    paths:
      - 'frontend/**'
      - '.github/workflows/frontend.yml'

jobs:
  test:
    runs-on: ubuntu-latest

    defaults:
      run:
        working-directory: frontend

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json

      - name: Install dependencies
        run: npm ci

      - name: Run ESLint
        run: npm run lint

      - name: TypeScript build check
        run: npm run build
        env:
          NEXT_PUBLIC_API_URL: http://localhost:8000
          # Prevent build from failing on missing map token in CI
          NEXT_PUBLIC_MAPTILER_KEY: ci-placeholder

      - name: Run Jest tests
        run: npm run test -- --watchAll=false --coverage --passWithNoTests
        env:
          CI: true

      - name: Upload coverage report
        uses: codecov/codecov-action@v4
        if: always()
        with:
          file: frontend/coverage/lcov.info
          flags: frontend
          fail_ci_if_error: false
```

### 4. Create `.github/workflows/deploy.yml`

This workflow is gated on Terraform infrastructure being ready. It builds Docker images for the backend, pushes to AWS ECR, and triggers a rolling deployment on EKS. It only runs on pushes to `main` after the backend CI passes.

```yaml
name: Deploy

on:
  workflow_run:
    workflows: ["Backend CI", "Frontend CI"]
    branches: [main]
    types: [completed]

jobs:
  deploy:
    runs-on: ubuntu-latest
    if: ${{ github.event.workflow_run.conclusion == 'success' }}

    steps:
      - uses: actions/checkout@v4

      - name: Configure AWS credentials
        uses: aws-actions/configure-aws-credentials@v4
        with:
          aws-access-key-id: ${{ secrets.AWS_ACCESS_KEY_ID }}
          aws-secret-access-key: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
          aws-region: ${{ secrets.AWS_REGION }}

      - name: Login to Amazon ECR
        id: login-ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build and push backend image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          ECR_REPOSITORY: maptelli-backend
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG ./backend
          docker build -t $ECR_REGISTRY/$ECR_REPOSITORY:latest ./backend
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:latest

      - name: Build and push frontend image
        env:
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
          ECR_REPOSITORY: maptelli-frontend
          IMAGE_TAG: ${{ github.sha }}
        run: |
          docker build \
            --build-arg NEXT_PUBLIC_API_URL=${{ secrets.NEXT_PUBLIC_API_URL }} \
            --build-arg NEXT_PUBLIC_MAPTILER_KEY=${{ secrets.NEXT_PUBLIC_MAPTILER_KEY }} \
            -t $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG ./frontend
          docker push $ECR_REGISTRY/$ECR_REPOSITORY:$IMAGE_TAG

      - name: Update kubeconfig
        run: aws eks update-kubeconfig --name ${{ secrets.EKS_CLUSTER_NAME }} --region ${{ secrets.AWS_REGION }}

      - name: Deploy to EKS
        env:
          IMAGE_TAG: ${{ github.sha }}
          ECR_REGISTRY: ${{ steps.login-ecr.outputs.registry }}
        run: |
          kubectl set image deployment/maptelli-backend \
            backend=$ECR_REGISTRY/maptelli-backend:$IMAGE_TAG
          kubectl set image deployment/maptelli-frontend \
            frontend=$ECR_REGISTRY/maptelli-frontend:$IMAGE_TAG
          kubectl rollout status deployment/maptelli-backend --timeout=300s
          kubectl rollout status deployment/maptelli-frontend --timeout=300s
```

### 5. Create `.github/dependabot.yml`

```yaml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/frontend"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 5
    labels:
      - "dependencies"
      - "frontend"

  - package-ecosystem: "pip"
    directory: "/backend"
    schedule:
      interval: "weekly"
      day: "monday"
    open-pull-requests-limit: 5
    labels:
      - "dependencies"
      - "backend"

  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
      day: "monday"
    labels:
      - "dependencies"
      - "ci"
```

### 6. Document required GitHub Secrets

The following secrets must be added in the repository Settings > Secrets and variables > Actions:

**For backend CI (test environment):**
- `DATABASE_URL` — set in the workflow YAML directly (non-sensitive test value), no secret needed
- `REDIS_URL` — set in the workflow YAML directly, no secret needed

**For frontend CI:**
- `NEXT_PUBLIC_MAPTILER_KEY` — MapTiler API key for map tile loading (can be a restricted dev key)
- `NEXT_PUBLIC_API_URL` — backend API URL for build-time injection

**For deployment:**
- `AWS_ACCESS_KEY_ID` — IAM key with ECR push and EKS deploy permissions
- `AWS_SECRET_ACCESS_KEY` — corresponding secret
- `AWS_REGION` — e.g., `us-east-1`
- `EKS_CLUSTER_NAME` — the EKS cluster name
- `NEXT_PUBLIC_API_URL` — production backend URL
- `NEXT_PUBLIC_MAPTILER_KEY` — production MapTiler key

**Optional (for Celery workers in production):**
- `SENDGRID_API_KEY`
- `GOOGLE_ADS_CLIENT_ID`
- `GOOGLE_ADS_CLIENT_SECRET`
- `GOOGLE_ADS_DEVELOPER_TOKEN`

### 7. Configure branch protection

Via GitHub UI (Settings > Branches > Add branch protection rule) or via GitHub CLI:

```bash
gh api repos/{owner}/maptelli/branches/main/protection \
  --method PUT \
  --field required_status_checks='{"strict":true,"contexts":["test (backend)","test (frontend)"]}' \
  --field enforce_admins=false \
  --field required_pull_request_reviews='{"required_approving_review_count":1}' \
  --field restrictions=null
```

Required status checks: `test (backend)` and `test (frontend)` — these match the job names in the workflow files.

### 8. Verify workflows trigger correctly

After creating the files, push to a feature branch and open a PR against `main`. Both backend and frontend CI jobs should appear in the PR Checks tab. Confirm they pass before merging.

## Files Involved

**READ**
- `backend/requirements.txt`
- `frontend/package.json`
- `backend/app/core/config.py`

**CREATE**
- `.github/workflows/backend.yml`
- `.github/workflows/frontend.yml`
- `.github/workflows/deploy.yml`
- `.github/dependabot.yml`

## Expected Output

After creating and pushing the workflow files:
```
.github/
  dependabot.yml
  workflows/
    backend.yml    — pytest + mypy + ruff, PostGIS + Redis services, 80% coverage gate
    frontend.yml   — ESLint + TypeScript build + Jest, npm ci cache
    deploy.yml     — ECR push + EKS rolling deploy, gated on CI pass

On pull request to main:
  ✅ Backend CI — pytest 42 passed, coverage 84%, mypy 0 errors, ruff 0 errors
  ✅ Frontend CI — ESLint 0 errors, build successful, Jest 31 passed
  [merge blocked until both checks pass]
```

## Common Issues & Fixes

**PostGIS service container not ready when pytest starts**
The `--health-cmd pg_isready` option waits until PostgreSQL accepts connections, but PostGIS initialization may still be running. Add a `sleep 5` step after the service health check passes, or use `pg_isready` in a retry loop in the test setup fixture.

**`npm ci` fails with lockfile mismatch**
`npm ci` requires `package-lock.json` to be committed and in sync with `package.json`. If `package-lock.json` is in `.gitignore`, either remove it from the ignore list or switch to `npm install --frozen-lockfile`. The lockfile is already tracked in this repo (`RM` status in git means it was renamed from the `Maptelli/` directory).

**`next build` fails in CI due to missing env vars**
Next.js bakes `NEXT_PUBLIC_*` variables into the bundle at build time. Any variable referenced in the code but not set at build time will cause a build error. Pass all required `NEXT_PUBLIC_*` variables as `env:` in the build step. Use placeholder values for non-secret vars in CI.

**ECR push fails with `UnauthorizedException`**
The IAM user attached to `AWS_ACCESS_KEY_ID` must have the `AmazonEC2ContainerRegistryPowerUser` managed policy (or equivalent inline policy). Verify the IAM permissions before assuming the workflow is misconfigured.

**`workflow_run` deploy trigger fires even when CI failed**
The `if: ${{ github.event.workflow_run.conclusion == 'success' }}` condition prevents deployment when either CI workflow fails. If both workflows must pass, consider using a separate `all-ci-pass` job that depends on both and triggering the deploy from that instead.

**Dependabot PRs accumulate and block work**
Set `open-pull-requests-limit: 5` per ecosystem (already in the config above). Enable auto-merge for Dependabot PRs only if CI passes: configure this in Settings > Code and automation > Allow auto-merge and add a GitHub Actions workflow that auto-approves and merges passing Dependabot PRs.
