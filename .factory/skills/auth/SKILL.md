---
name: auth
description: Implement JWT authentication across Maptelli — User model, FastAPI auth routes, Zustand user store, Axios token refresh, Next.js middleware route guard
version: 1.0.0
---

# Auth Implementation Skill

## Mission

Replace the hardcoded fake UUID returned by `get_current_user_id()` across the backend with a real JWT-based authentication system using python-jose. Implement registration and login endpoints, a proper dependency function for extracting and validating tokens, and wire up the frontend with login/register pages, a Zustand user store, and a refresh-token-aware Axios interceptor.

## Current State Assessment

### Broken (backend)

- `backend/app/api/v1/saved_searches.py` line 36-41: `get_current_user_id()` returns `UUID("00000000-0000-0000-0000-000000000001")` — hardcoded fake
- `backend/app/api/v1/territories.py`: same pattern, local `get_current_user_id()` mock
- `backend/app/api/v1/google_ads.py`: same pattern
- No User model exists anywhere in `backend/app/models/`
- No auth router registered in `backend/app/main.py`
- `backend/app/core/config.py` line 19: `ACCESS_TOKEN_EXPIRE_MINUTES: int = 30` — update to 15; add `REFRESH_TOKEN_EXPIRE_DAYS: int = 7`

### Missing (frontend)

- No login or register pages
- `frontend/lib/api/client.ts` line 34-39: 401 handler does `localStorage.removeItem` + redirect but no token refresh attempt
- No Zustand user store
- No Next.js middleware guarding authenticated routes

### Exists and reusable

- `backend/app/core/config.py`: `SECRET_KEY`, `ALGORITHM` ("HS256") already present
- `frontend/lib/api/client.ts`: request interceptor already reads `localStorage.getItem('auth_token')`
- `frontend/lib/stores/map-store.ts`: pattern to follow for new Zustand store

## 13-Step Implementation

### Step 1: Add User model

Create `backend/app/models/user.py`:

```python
import uuid
import secrets
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, nullable=False, index=True)
    hashed_password = Column(String, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    # Used by the unsubscribe system in UserEmailPreference
    unsubscribe_token = Column(String, default=lambda: secrets.token_urlsafe(32), unique=True)
```

Add `from app.models.user import User` to `backend/app/models/__init__.py`.

### Step 2: Update config for token lifetimes

Edit `backend/app/core/config.py`:
- Change `ACCESS_TOKEN_EXPIRE_MINUTES: int = 30` to `ACCESS_TOKEN_EXPIRE_MINUTES: int = 15`
- Add `REFRESH_TOKEN_EXPIRE_DAYS: int = 7` below it

### Step 3: Create auth dependencies module

Create `backend/app/api/v1/deps.py`:

```python
from uuid import UUID
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.user import User

# JWT Bearer authentication - configure token URL in production
# See FastAPI docs: https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    result = await db.execute(select(User).where(User.id == UUID(user_id)))
    user = result.scalar_one_or_none()
    if user is None or not user.is_active:
        raise credentials_exception
    return user


async def get_current_user_id(
    current_user: User = Depends(get_current_user),
) -> UUID:
    return current_user.id
```

### Step 4: Create auth router

Create `backend/app/api/v1/auth.py` with these endpoints:

- `POST /auth/register` — accepts `{email, password}`, hashes password with `passlib[bcrypt]`, creates User, generates `unsubscribe_token`, returns tokens
- `POST /auth/login` — accepts `application/x-www-form-urlencoded` (FastAPI OAuth2 form), verifies password, returns `{access_token, refresh_token, token_type: "bearer"}`
- `POST /auth/refresh` — accepts `{refresh_token}` in JSON body, validates it, returns new `access_token`
- `GET /auth/me` — returns current user profile

Token creation helper:

```python
from datetime import datetime, timedelta
from jose import jwt
from app.core.config import settings

def create_access_token(subject: str) -> str:
    expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(
        {"sub": subject, "exp": expire, "type": "access"},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )

def create_refresh_token(subject: str) -> str:
    expire = datetime.utcnow() + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    return jwt.encode(
        {"sub": subject, "exp": expire, "type": "refresh"},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
```

Password hashing: use `passlib.context.CryptContext(schemes=["bcrypt"])`.

### Step 5: Register auth router in main.py

Edit `backend/app/main.py` — add:

```python
from app.api.v1.auth import router as auth_router
app.include_router(auth_router, prefix="/api/v1")
```

Place this before the other v1 routers.

### Step 6: Replace fake get_current_user_id in all three route files

For each of these files, delete the local fake `get_current_user_id` function and replace its import with:

```python
from app.api.v1.deps import get_current_user_id
```

Files to update:
- `backend/app/api/v1/saved_searches.py` — remove lines 36-41, add import
- `backend/app/api/v1/territories.py` — find and remove equivalent local mock, add import
- `backend/app/api/v1/google_ads.py` — find and remove equivalent local mock, add import

Verify every `Depends(get_current_user_id)` call still compiles — the signature `async def get_current_user_id(...) -> UUID` is preserved in `deps.py`.

### Step 7: Alembic migration for users table

Run from `backend/`:

```bash
alembic revision --autogenerate -m "add_users_table"
alembic upgrade head
```

Verify the generated migration includes:
- `users` table with all columns
- Unique index on `email`
- Unique index on `unsubscribe_token`

### Step 8: Add python-jose and passlib to requirements

Edit `backend/requirements.txt` — ensure these lines exist:

```
python-jose[cryptography]>=3.3.0
passlib[bcrypt]>=1.7.4
```

Run `pip install -r requirements.txt` to verify no conflicts.

### Step 9: Zustand user store (frontend)

Create `frontend/lib/stores/user-store.ts`:

```typescript
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UserState {
  accessToken: string | null
  refreshToken: string | null
  userId: string | null
  email: string | null
  setTokens: (access: string, refresh: string) => void
  setUser: (userId: string, email: string) => void
  clearAuth: () => void
  isAuthenticated: () => boolean
}

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      userId: null,
      email: null,
      setTokens: (accessToken, refreshToken) => set({ accessToken, refreshToken }),
      setUser: (userId, email) => set({ userId, email }),
      clearAuth: () => set({ accessToken: null, refreshToken: null, userId: null, email: null }),
      isAuthenticated: () => get().accessToken !== null,
    }),
    { name: 'maptelli-auth' }
  )
)
```

### Step 10: Update Axios interceptors in client.ts

Edit `frontend/lib/api/client.ts` to:

1. Request interceptor: read `accessToken` from `useUserStore.getState().accessToken` instead of `localStorage.getItem('auth_token')` directly (the store already persists to localStorage under key `maptelli-auth`)
2. Response interceptor (401 path): before redirecting, attempt a refresh:

```typescript
const { refreshToken, setTokens, clearAuth } = useUserStore.getState()
if (refreshToken) {
  try {
    const res = await axios.post('/api/v1/auth/refresh', { refresh_token: refreshToken })
    setTokens(res.data.access_token, refreshToken)
    // retry original request
    error.config!.headers!['Authorization'] = `Bearer ${res.data.access_token}`
    return apiClient(error.config!)
  } catch {
    clearAuth()
    window.location.href = '/login'
  }
} else {
  clearAuth()
  window.location.href = '/login'
}
```

Import `useUserStore` at the top of client.ts using `import { useUserStore } from '@/lib/stores/user-store'`. Because this is outside a React component, use `.getState()` (Zustand supports this for non-hook access).

### Step 11: Create login page

Create `frontend/app/(auth)/login/page.tsx`:

- Form with email + password fields using shadcn/ui `Input`, `Button`, `Card`
- On submit: `POST /api/v1/auth/login` (form-encoded for OAuth2 compatibility)
- On success: call `useUserStore.getState().setTokens(...)` and `setUser(...)`, then `router.push('/dashboard')`
- Link to `/register`
- Show error message on 401

### Step 12: Create register page

Create `frontend/app/(auth)/register/page.tsx`:

- Form with email, password, confirm password
- On submit: `POST /api/v1/auth/register` with JSON body
- On success: auto-login (call login endpoint), then redirect to `/dashboard`
- Link to `/login`

Create `frontend/app/(auth)/layout.tsx` — centered layout with Maptelli logo, no AppShell sidebar.

### Step 13: Next.js middleware

Create `frontend/middleware.ts` at the project root (`frontend/middleware.ts`):

```typescript
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

const PUBLIC_PATHS = ['/login', '/register', '/unsubscribe']

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next()
  }

  // Read from the persisted Zustand store cookie/localStorage
  // Next.js middleware cannot read localStorage; use a cookie instead
  const token = request.cookies.get('maptelli-access-token')?.value

  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|public).*)'],
}
```

Important: since Next.js middleware cannot read localStorage, update the user store to also write the access token to a cookie named `maptelli-access-token` whenever `setTokens` is called:

```typescript
// inside setTokens:
document.cookie = `maptelli-access-token=${access}; path=/; max-age=900; SameSite=Lax`
```

And clear it in `clearAuth`:

```typescript
document.cookie = 'maptelli-access-token=; path=/; max-age=0'
```

## File Manifest

| Action | File Path | Description |
|--------|-----------|-------------|
| CREATE | `backend/app/models/user.py` | User ORM model with UUID PK, email, hashed_password, unsubscribe_token |
| EDIT | `backend/app/models/__init__.py` | Import User model |
| EDIT | `backend/app/core/config.py` | Add REFRESH_TOKEN_EXPIRE_DAYS, fix ACCESS_TOKEN_EXPIRE_MINUTES to 15 |
| CREATE | `backend/app/api/v1/deps.py` | Real get_current_user_id dependency using JWT |
| CREATE | `backend/app/api/v1/auth.py` | Register, login, refresh, me endpoints |
| EDIT | `backend/app/main.py` | Register auth_router |
| EDIT | `backend/app/api/v1/saved_searches.py` | Remove fake auth, import from deps |
| EDIT | `backend/app/api/v1/territories.py` | Remove fake auth, import from deps |
| EDIT | `backend/app/api/v1/google_ads.py` | Remove fake auth, import from deps |
| EDIT | `backend/requirements.txt` | Add python-jose[cryptography], passlib[bcrypt] |
| CREATE | `backend/alembic/versions/xxxx_add_users_table.py` | Generated by alembic autogenerate |
| CREATE | `frontend/lib/stores/user-store.ts` | Zustand auth store persisted to localStorage + cookie |
| EDIT | `frontend/lib/api/client.ts` | Token refresh on 401, read from user store |
| CREATE | `frontend/app/(auth)/layout.tsx` | Centered auth layout |
| CREATE | `frontend/app/(auth)/login/page.tsx` | Login form |
| CREATE | `frontend/app/(auth)/register/page.tsx` | Register form |
| CREATE | `frontend/middleware.ts` | Route guard redirecting to /login |

## External Dependencies

| Dependency | Purpose |
|------------|---------|
| `python-jose[cryptography]` | JWT encode/decode (HS256) |
| `passlib[bcrypt]` | Password hashing |
| `SECRET_KEY` env var | JWT signing key — must be random 32+ bytes in production |
| `ALGORITHM=HS256` | Already in config |
| `ACCESS_TOKEN_EXPIRE_MINUTES=15` | Short-lived access token |
| `REFRESH_TOKEN_EXPIRE_DAYS=7` | Refresh token lifetime |

## Rollback Guidance

If auth implementation causes regressions:

```bash
# Revert the users table migration
cd backend && alembic downgrade -1

# The three route files (saved_searches, territories, google_ads) will break
# because get_current_user_id no longer exists in deps.py.
# Temporarily restore the local fake UUID function in each file until re-implementing.

# Frontend rollback: remove the user-store.ts file and revert client.ts interceptors.
# The app will fall back to unauthenticated mode.
```

**Never** delete `backend/app/api/v1/deps.py` without also reverting the `from app.api.v1.deps import get_current_user_id` imports in saved_searches, territories, and google_ads route files.

## Verification Checklist

- [ ] `POST /api/v1/auth/register` returns 201 with access_token and refresh_token
- [ ] `POST /api/v1/auth/login` returns 200 with access_token and refresh_token
- [ ] `POST /api/v1/auth/refresh` with valid refresh_token returns new access_token
- [ ] `GET /api/v1/auth/me` with valid Bearer token returns user email
- [ ] `GET /api/v1/saved-searches` without token returns 401 (not 200 with hardcoded data)
- [ ] `GET /api/v1/territories` without token returns 401
- [ ] `GET /api/v1/google-ads/accounts` without token returns 401
- [ ] Alembic migration runs cleanly: `alembic upgrade head`
- [ ] Frontend: visiting `/dashboard` without token redirects to `/login`
- [ ] Frontend: successful login stores tokens and redirects to `/dashboard`
- [ ] Frontend: 401 response triggers refresh attempt before redirecting
- [ ] No hardcoded UUID `00000000-0000-0000-0000-000000000001` remains in any .py file
- [ ] `pip install -r requirements.txt` succeeds with no conflicts
