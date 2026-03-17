---
name: maptelli-testing
description: Comprehensive testing skill for Maptelli covering pytest (backend), Jest/React Testing Library (frontend), and integration tests for the full stack.
version: 1.0.0
---

# Maptelli Testing Skill

## Testing Stack

### Backend (pytest)

- **Location**: `backend/tests/` (mirror structure of `app/`)
- **Naming**: `test_<module>.py`, functions `test_<behavior>()`
- **Async**: Use `pytest-asyncio` with `async def test_...`
- **Fixtures**: Define in `conftest.py`

### Frontend (Jest + React Testing Library)

- **Location**: `__tests__/` or `*.test.tsx`
- **Run**: `npm run test` from `frontend/`

## Commands

```bash
# Backend
cd backend
pytest                                    # Run all tests
pytest tests/test_properties.py           # Run specific file
pytest tests/test_properties.py::test_search_cached  # Run single test
pytest --cov=app --cov-report=html       # With coverage

# Frontend
cd frontend
npm run test                              # Run all tests
npm run test -- --watch                   # Watch mode
```

## Test Patterns

### Backend Async Test

```python
import pytest
from httpx import AsyncClient
from app.main import app

@pytest.mark.asyncio
async def test_property_search():
    async with AsyncClient(app=app, base_url="http://test") as client:
        response = await client.post("/api/v1/properties/search", json={
            "min_price": 100000,
            "max_price": 500000
        })
    assert response.status_code == 200
```

### Frontend Component Test

```typescript
import { render, screen } from '@testing-library/react';
import { PropertyCard } from '@/components/property/property-card';

test('displays property address', () => {
  render(<PropertyCard property={mockProperty} />);
  expect(screen.getByText('123 Main St')).toBeInTheDocument();
});
```

## Coverage Goals

- Backend: 80%+ coverage
- Frontend: 70%+ coverage for components, 90%+ for hooks

## CI Integration

Tests run automatically in GitHub Actions:

- On every PR
- Before merge to main
- Coverage reports uploaded to artifacts
