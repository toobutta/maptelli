---
name: tdd
description: Test-driven development using red-green-refactor for pytest (backend) and Jest/Vitest (frontend)
---

# TDD — Red-Green-Refactor

Follow strict red-green-refactor discipline. Never write implementation code before a failing test exists.

## Cycle

1. **Red** — Write the smallest possible failing test that describes the desired behavior. Run it and confirm it fails for the right reason (not a syntax error or import failure).
2. **Green** — Write the minimum implementation that makes the test pass. Do not over-engineer; resist the urge to generalize yet.
3. **Refactor** — Clean up duplication and improve clarity in both production code and test code. Re-run tests after every refactor step to confirm green.

Repeat for each new behavior unit.

## Backend (pytest + FastAPI)

- Test files live in `backend/tests/` mirroring the source tree (e.g., `tests/api/v1/test_properties.py`).
- Use `pytest-asyncio` for async route and service tests; mark async tests with `@pytest.mark.asyncio`.
- Use `httpx.AsyncClient` with the FastAPI `app` for integration-style route tests.
- Fixture scope: `session` for DB engine/migrations, `function` for per-test DB state rollback.
- Mock external services (SendGrid, Google Ads) with `unittest.mock.AsyncMock` or `pytest-mock`.
- PostGIS/geometry assertions: compare WKT strings or use `shapely` for spatial assertions.
- Run a focused test: `pytest tests/path/to/test_file.py::test_function_name -v`
- Run all backend tests: `cd backend && pytest`

### Starter template (async route test)

```python
import pytest
from httpx import AsyncClient
from app.main import app

@pytest.mark.asyncio
async def test_<feature>_returns_<expected>():
    # Arrange
    payload = {...}

    # Act
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post("/api/v1/<route>", json=payload)

    # Assert
    assert response.status_code == 200
    data = response.json()
    assert data["field"] == expected_value
```

## Frontend (Jest + React Testing Library / Vitest)

- Test files co-located: `components/foo/foo.test.tsx` or `lib/hooks/use-foo.test.ts`.
- Use `@testing-library/react` for component tests; prefer queries that reflect user-visible behavior (`getByRole`, `getByLabelText`).
- Use `msw` (Mock Service Worker) to intercept API calls; never mock `fetch`/`axios` directly.
- React Query: wrap components in a `QueryClientProvider` with a fresh client per test.
- Run a single test: `npm test -- --testPathPattern=<filename>`
- Run all frontend tests: `cd frontend && npm test`

### Starter template (component test)

```tsx
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ComponentUnderTest } from "./ComponentUnderTest";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
);

describe("ComponentUnderTest", () => {
  it("should <behavior> when <condition>", async () => {
    // Arrange
    render(<ComponentUnderTest />, { wrapper });

    // Act
    await userEvent.click(screen.getByRole("button", { name: /submit/i }));

    // Assert
    expect(screen.getByText(/success/i)).toBeInTheDocument();
  });
});
```

## Rules

- One assertion concept per test; split multiple behaviors into separate test cases.
- Test names describe behavior, not implementation: `test_search_returns_empty_list_when_no_properties_match`, not `test_search_endpoint`.
- Never skip or `xfail` a test without a linked issue comment.
- Keep test setup in fixtures/helpers, not inline in each test.
- After the green step, always ask: "Is there duplication I should remove before continuing?"
