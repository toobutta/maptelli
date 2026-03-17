---
name: code-review
description: Structured code review covering correctness, security, performance, and maintainability
---

# Code Review — Structured Checklist

Perform reviews in a fixed order: correctness first, then security, then performance, then maintainability. Do not mix concerns.

## How to Invoke

Run against the current branch diff:
```bash
git diff main...HEAD
```
Or review a specific file:
```bash
git diff main...HEAD -- path/to/file.py
```

## Review Checklist

### 1. Correctness
- [ ] Does the code do what it claims to do? Trace the happy path manually.
- [ ] Are all error paths handled? Check for missing `try/except`, unhandled `None`, and unhandled promise rejections.
- [ ] Are edge cases covered? (empty lists, zero values, max values, concurrent access)
- [ ] Do the tests actually assert the right behavior, or do they just assert the code ran without error?
- [ ] Are async operations properly awaited? (missing `await` in Python async, missing `.then`/`await` in TS)
- [ ] Are database transactions used correctly? (atomic operations, no partial writes on failure)

### 2. Security
- [ ] Is user input validated at every entry point (API route, form field, URL param)?
- [ ] Are SQL queries parameterized? (No f-string SQL, no string concatenation into queries)
- [ ] Are secrets accessed via environment variables only? (No hardcoded keys, tokens, passwords)
- [ ] Are file uploads validated for type and size before processing?
- [ ] Are authorization checks present on every protected route? (Not just authentication)
- [ ] Are CORS, CSP, and rate limiting configured correctly for new endpoints?
- [ ] Does the Google Ads OAuth flow validate `state` parameter against CSRF?
- [ ] Are PostGIS geometry inputs sanitized before spatial queries?

### 3. Performance
- [ ] Are N+1 query patterns present? (Loop containing a DB query — use `selectinload`/`joinedload`)
- [ ] Should this response be Redis-cached? (Check `app/core/cache.py` TTL strategy)
- [ ] Are large result sets paginated? (No `SELECT *` without `LIMIT`)
- [ ] Are expensive computations in Celery tasks, not in the request/response cycle?
- [ ] Are React components memoized appropriately? (`React.memo`, `useMemo`, `useCallback` where render cost is measurable)
- [ ] Are map layers rendering only visible features? (Deck.gl viewport culling)
- [ ] Are bundle imports tree-shakeable? (No `import * as` from large libraries)

### 4. Maintainability
- [ ] Does the code follow existing patterns in the codebase? (Check adjacent files before introducing new patterns)
- [ ] Are functions single-responsibility and < ~50 lines?
- [ ] Are variable and function names descriptive enough to not require comments to understand?
- [ ] Are Pydantic schemas the source of truth for API contracts? (No ad-hoc `dict` returns from routes)
- [ ] Are TypeScript types explicit? (No `any`, no untyped function parameters)
- [ ] Is shared logic extracted to `lib/` (frontend) or `app/services/` (backend)?
- [ ] Are todos/fixmes linked to a tracked issue?

### 5. Tests
- [ ] Is new behavior covered by at least one test?
- [ ] Are tests testing behavior (what the code does) rather than implementation (how it does it)?
- [ ] Do tests clean up after themselves? (DB state, mocks restored, temp files deleted)
- [ ] Is test coverage meaningful, not just line coverage?

## Output Format

For each issue found, report:

```
[SEVERITY] File: path/to/file.py, Line ~N
Category: Correctness | Security | Performance | Maintainability
Issue: <one sentence describing the problem>
Why it matters: <one sentence on the impact>
Suggestion: <concrete fix or approach>
```

Severity levels: **BLOCKER** (must fix before merge), **MAJOR** (should fix), **MINOR** (nice to fix), **NIT** (style/preference).

## Rules

- Report blockers first; do not bury them in a list of nits.
- Suggest concrete alternatives, not just "this is wrong."
- If a pattern appears in 3+ places, flag it as a systemic issue rather than listing each instance.
- Acknowledge what the code does well — a review is a conversation, not an audit.
