---
name: trailofbits-security-audit
description: Trail of Bits security audit workflow for FastAPI + Next.js stacks. Covers CodeQL, Semgrep, variant analysis, and Maptelli-specific vulnerability patterns. Produces CRITICAL/HIGH/MEDIUM/LOW findings.
---

# Trail of Bits Security Audit — FastAPI + Next.js

Security workflow for auditing Python FastAPI backends and Next.js 16 App Router frontends.
Tailored to the Maptelli codebase.

---

## Audit Scope

This skill covers:
1. Static analysis (CodeQL for Python, Semgrep for TypeScript)
2. Variant analysis across the codebase
3. Maptelli-specific vulnerability checks
4. Finding classification: CRITICAL / HIGH / MEDIUM / LOW

Do NOT start implementation or fixes during the audit phase. Use `audit-context-building` first to establish deep understanding, then apply this skill for vulnerability discovery.

---

## Phase 1: Tooling Setup

### CodeQL (Python — Backend)

```bash
# Initialize CodeQL database for the FastAPI backend
codeql database create maptelli-backend-db \
  --language=python \
  --source-root=backend/

# Run the standard security suite
codeql database analyze maptelli-backend-db \
  python-security-and-quality.qls \
  --format=sarif-latest \
  --output=backend-results.sarif

# Key query packs to enable
# - python/ql/src/Security/CWE-089 (SQL injection)
# - python/ql/src/Security/CWE-022 (path traversal)
# - python/ql/src/Security/CWE-094 (code injection)
# - python/ql/src/Security/CWE-078 (OS command injection)
```

### Semgrep (TypeScript — Frontend)

```bash
# Run Semgrep on the Next.js frontend
semgrep scan \
  --config=p/typescript \
  --config=p/react \
  --config=p/owasp-top-ten \
  --output=frontend-results.json \
  --json \
  frontend/

# Additional rulesets for Next.js
semgrep scan \
  --config=p/nextjs \
  --output=nextjs-results.json \
  --json \
  frontend/
```

### Bandit (Python — Quick Scan)

```bash
bandit -r backend/app/ \
  -f json \
  -o bandit-results.json \
  -ll  # Only medium and above
```

---

## Phase 2: Maptelli-Specific Vulnerability Checks

Run these targeted checks in addition to automated tooling.

### CHECK-1 (CRITICAL): JWT Algorithm Confusion — python-jose

**Location:** `backend/app/core/config.py`, any JWT encode/decode calls

**Vulnerability:** `python-jose` is vulnerable to algorithm confusion attacks (CVE-2022-29217 and variants). If the algorithm is not explicitly pinned, an attacker can substitute `none` or switch HS256 for RS256.

**What to look for:**
```python
# Dangerous: algorithm not pinned or accepted from token header
jwt.decode(token, key)
jwt.decode(token, key, algorithms=None)

# Safe: algorithm explicitly specified and validated
jwt.decode(token, key, algorithms=["HS256"])
```

**Checks:**
- [ ] All `jwt.decode()` calls specify `algorithms=[...]`
- [ ] The algorithm list does not include `"none"`
- [ ] `SECRET_KEY` is not derived from the token itself
- [ ] Consider migrating to `python-jwt` or `PyJWT` (python-jose is unmaintained)

---

### CHECK-2 (HIGH): OAuth State Parameter Validation — Google Ads

**Location:** `backend/app/api/v1/google_ads.py`, `backend/app/services/google_ads_service.py`

**Vulnerability:** OAuth CSRF if the `state` parameter is not validated on callback. An attacker can trick a user into linking an attacker-controlled Google Ads account.

**What to look for:**
```python
# Dangerous: state not generated or not validated
@router.get("/callback")
async def oauth_callback(code: str):
    # No state check
    ...

# Safe: state generated, stored, and validated
@router.get("/callback")
async def oauth_callback(code: str, state: str, session: ...):
    if state != session.get("oauth_state"):
        raise HTTPException(status_code=400, detail="Invalid state")
    ...
```

**Checks:**
- [ ] `state` parameter is generated as a cryptographically random value (`secrets.token_urlsafe(32)`)
- [ ] `state` is stored server-side (Redis or session) before redirecting to Google
- [ ] `state` is validated on callback before exchanging the code
- [ ] `state` is single-use (deleted after validation)

---

### CHECK-3 (HIGH): Redis KEYS Command DoS Risk

**Location:** `backend/app/core/cache.py`

**Vulnerability:** Using `KEYS pattern` in Redis blocks the server for the entire scan duration. On large keyspaces, this can cause multi-second latency spikes and effectively DoS the cache layer.

**What to look for:**
```python
# Dangerous: KEYS blocks Redis
await redis.keys("property:search:*")

# Safe: SCAN iterates without blocking
async def scan_keys(pattern: str):
    cursor = 0
    keys = []
    while True:
        cursor, batch = await redis.scan(cursor, match=pattern, count=100)
        keys.extend(batch)
        if cursor == 0:
            break
    return keys
```

**Checks:**
- [ ] No `redis.keys(...)` calls in hot paths
- [ ] Cache invalidation uses `SCAN` or tag-based deletion
- [ ] Cache TTLs are set on all keys (no unbounded keyspace growth)

---

### CHECK-4 (HIGH): sort_by Injection in PropertyFilters

**Location:** `backend/app/api/v1/properties.py`, `backend/app/schemas/property.py`

**Vulnerability:** If `sort_by` or `order_by` query parameters are interpolated directly into SQL without an allowlist, attackers can inject arbitrary SQL expressions or exfiltrate data via timing channels.

**What to look for:**
```python
# Dangerous: sort_by from user input directly in query
query = query.order_by(text(f"{filters.sort_by} {filters.sort_dir}"))

# Safe: allowlist of permitted sort columns
ALLOWED_SORT_COLUMNS = {"price", "created_at", "square_feet", "year_built"}
if filters.sort_by not in ALLOWED_SORT_COLUMNS:
    raise HTTPException(status_code=422, detail="Invalid sort column")
col = getattr(Property, filters.sort_by)
query = query.order_by(col.asc() if filters.sort_dir == "asc" else col.desc())
```

**Checks:**
- [ ] All `sort_by` / `order_by` parameters validated against an explicit allowlist
- [ ] No raw `text()` interpolation of user-supplied column names
- [ ] Enum validator on `sort_by` field in Pydantic schema

---

### CHECK-5 (HIGH): Hardcoded SECRET_KEY Default

**Location:** `backend/app/core/config.py`

**Vulnerability:** If `SECRET_KEY` has a non-empty default value in the Pydantic Settings model, deployments that forget to set the env var will silently use the default. JWT tokens signed with the known default are forgeable by anyone who has read the source code.

**What to look for:**
```python
# Dangerous: default value allows silent misconfiguration
class Settings(BaseSettings):
    SECRET_KEY: str = "change-me-in-production"

# Safe: no default forces explicit configuration
class Settings(BaseSettings):
    SECRET_KEY: str  # No default — will raise ValidationError if unset

# Also safe: sentinel that refuses to start
class Settings(BaseSettings):
    SECRET_KEY: str = ""

    @validator("SECRET_KEY")
    def secret_key_must_be_set(cls, v):
        if not v or v == "change-me-in-production":
            raise ValueError("SECRET_KEY must be set to a strong random value")
        if len(v) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters")
        return v
```

**Checks:**
- [ ] `SECRET_KEY` has no weak default value
- [ ] A startup validator rejects empty or placeholder values
- [ ] `SECRET_KEY` is at least 32 characters / 256 bits of entropy

---

### CHECK-6 (MEDIUM): PostGIS Geometry Input Validation

**Location:** `backend/app/api/v1/territories.py`, `backend/app/schemas/territory.py`

**Vulnerability:** If GeoJSON geometry from the client is passed directly to PostGIS `ST_GeomFromGeoJSON` without validation, malformed input can trigger PostGIS errors or (in older versions) memory corruption. Overly large polygons can also cause expensive spatial queries.

**Checks:**
- [ ] GeoJSON geometry validated in Pydantic schema (valid type, coordinate bounds)
- [ ] Max vertex count enforced on polygon inputs
- [ ] Coordinate bounds checked (lat: -90/+90, lon: -180/+180)
- [ ] `ST_IsValid()` checked before storing geometry

---

### CHECK-7 (MEDIUM): Celery Task Deserialization

**Location:** `backend/app/tasks/celery_app.py`

**Vulnerability:** Celery's default serializer (`pickle`) allows arbitrary code execution if an attacker can inject messages into the Redis broker. Even with `json` serializer, ensure task inputs are validated.

**Checks:**
- [ ] `task_serializer = "json"` and `accept_content = ["json"]` in Celery config
- [ ] Pickle serializer is NOT enabled
- [ ] Redis broker is not publicly accessible
- [ ] Task arguments are validated before use

---

### CHECK-8 (MEDIUM): CORS Configuration

**Location:** `backend/app/main.py`

**Vulnerability:** Overly permissive CORS (e.g., `allow_origins=["*"]` with `allow_credentials=True`) allows cross-origin requests with credentials, enabling CSRF-like attacks from any origin.

**Checks:**
- [ ] `allow_origins` is an explicit list, not `["*"]`
- [ ] `allow_credentials=True` is only set when origins are explicitly listed
- [ ] `allow_methods` and `allow_headers` are restricted to what's needed

---

### CHECK-9 (MEDIUM): XSS via Unsanitized Map Data

**Location:** `frontend/components/map/property-info-panel.tsx`, `frontend/components/property/property-panel.tsx`

**Vulnerability:** Property data fetched from the API and rendered in the UI may contain HTML or JavaScript if not properly escaped. React's JSX escapes string values automatically, but `dangerouslySetInnerHTML` or third-party map popup libraries may not.

**Checks:**
- [ ] No `dangerouslySetInnerHTML` with unsanitized API data
- [ ] MapLibre popup content uses text methods (`setHTML` with sanitized content or `setDOMContent` with createElement)
- [ ] Property address, owner name, and description fields treated as untrusted text

---

### CHECK-10 (LOW): Prototype Pollution in API Client

**Location:** `frontend/lib/api/client.ts`

**Vulnerability:** Deep merge of API response objects (e.g., via lodash `merge` or manual spread) with attacker-controlled JSON can pollute `Object.prototype` if keys like `__proto__` are not filtered.

**Checks:**
- [ ] No `_.merge()` or recursive spread of API response data into plain objects
- [ ] If merging is needed, use `Object.assign({}, response)` (shallow) or a safe deep-clone library

---

## Phase 3: Variant Analysis

After identifying a vulnerability class, scan the entire codebase for variants.

### Semgrep Custom Rules

```yaml
# Sort-by injection variant analysis
rules:
  - id: sort-by-injection
    patterns:
      - pattern: order_by(text($X))
      - pattern-not: order_by(text("..."))
    message: Potential sort-by injection — ensure $X is from an allowlist
    languages: [python]
    severity: ERROR

  - id: redis-keys-blocking
    pattern: await $REDIS.keys($PATTERN)
    message: Redis KEYS blocks server — use SCAN instead
    languages: [python]
    severity: WARNING

  - id: jwt-no-algorithm
    pattern: jwt.decode($TOKEN, $KEY)
    message: jwt.decode called without explicit algorithms parameter
    languages: [python]
    severity: ERROR
```

---

## Phase 4: Finding Classification

Output findings using this format:

```
## Finding: <SHORT TITLE>
**Severity:** CRITICAL | HIGH | MEDIUM | LOW
**CWE:** CWE-XXX
**File:** path/to/file.py (line N)
**Description:** What the vulnerability is and how it can be exploited.
**Impact:** What an attacker can achieve.
**Reproduction:** Minimal steps to demonstrate the issue.
**Recommendation:** Specific fix with code example.
```

### Severity Criteria

| Severity | Criteria |
|----------|----------|
| CRITICAL | Remote code execution, authentication bypass, data exfiltration without auth |
| HIGH | Privilege escalation, significant data exposure, CSRF with real impact |
| MEDIUM | Information disclosure, DoS with moderate effort, logic errors |
| LOW | Defense-in-depth issues, missing headers, minor information leaks |

---

## Audit Checklist Summary

- [ ] CHECK-1: JWT algorithm confusion (python-jose)
- [ ] CHECK-2: OAuth state parameter validation (Google Ads)
- [ ] CHECK-3: Redis KEYS command DoS
- [ ] CHECK-4: sort_by injection in PropertyFilters
- [ ] CHECK-5: Hardcoded SECRET_KEY default
- [ ] CHECK-6: PostGIS geometry input validation
- [ ] CHECK-7: Celery task deserialization (pickle)
- [ ] CHECK-8: CORS configuration
- [ ] CHECK-9: XSS via unsanitized map data
- [ ] CHECK-10: Prototype pollution in API client
- [ ] CodeQL Python scan completed
- [ ] Semgrep TypeScript scan completed
- [ ] Variant analysis run for identified vulnerability classes
- [ ] All findings documented with severity, CWE, file, and recommendation
