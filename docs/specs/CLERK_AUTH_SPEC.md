# Clerk Authentication Implementation Specification

**Status**: Draft
**Created**: 2026-03-20
**Author**: AI Assistant
**Target Phase**: Sprint 4

---

## 1. Overview

### 1.1 Objective

Replace the current placeholder authentication system (hardcoded fake UUID) with Clerk, a managed authentication provider. This provides production-ready auth with minimal backend complexity while offering enterprise features like SSO, MFA, and social logins.

### 1.2 Current State

| Component | Status | Issue |
|-----------|--------|-------|
| Backend auth | Broken | 4 route files return hardcoded UUID `00000000-0000-0000-0000-000000000001` |
| User model | Missing | No User table exists |
| Frontend store | Implemented | Zustand store expects custom JWT |
| Login/Signup pages | Implemented | Custom forms with shadcn/ui |
| Middleware | Implemented | Cookie-based route guard |
| API client | Implemented | Token in sessionStorage, 401 redirect |

### 1.3 Target State

| Component | Solution |
|-----------|----------|
| Backend auth | Clerk SDK session token verification via JWKS |
| User model | Local User table synced via Clerk webhooks |
| Frontend auth | `@clerk/nextjs` hooks and components |
| Login/Signup | Clerk `<SignIn />` / `<SignUp />` or custom with `useClerk()` |
| Middleware | `clerkMiddleware()` from `@clerk/nextjs` |
| API client | Bearer token from `getToken()` |

---

## 2. Architecture

### 2.1 Authentication Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (Next.js)                        │
├─────────────────────────────────────────────────────────────────┤
│  1. User visits /login                                          │
│  2. Clerk <SignIn /> component handles auth                     │
│  3. On success: session created, redirected to /dashboard       │
│  4. useAuth() provides isAuthenticated, userId, orgId           │
│  5. getToken() returns JWT for API calls                        │
└─────────────────────┬───────────────────────────────────────────┘
                      │ Bearer: <clerk-session-token>
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                     BACKEND (FastAPI)                            │
├─────────────────────────────────────────────────────────────────┤
│  1. Middleware extracts Authorization header                     │
│  2. Validates JWT against Clerk JWKS endpoint                   │
│  3. Extracts clerk_user_id from token sub claim                 │
│  4. Queries local User table by clerk_user_id                   │
│  5. Returns user or triggers sync via webhook                   │
└─────────────────────┬───────────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                     CLERK DASHBOARD                              │
├─────────────────────────────────────────────────────────────────┤
│  - User management                                               │
│  - Session management                                            │
│  - Webhook configuration                                         │
│  - SSO/OAuth providers                                           │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 User Synchronization Strategy

Two options for maintaining local user data:

**Option A: Webhook-First (Recommended)**
- Clerk webhook triggers on `user.created`, `user.updated`, `user.deleted`
- Backend creates/updates/deletes local User record
- Auth middleware queries local DB by `clerk_user_id`

**Option B: JIT Provisioning**
- On first API call, if User not found, create from Clerk API
- Simpler but less control over user lifecycle

**Recommendation**: Option A (Webhook-First) for explicit control and auditability.

---

## 3. Backend Implementation

### 3.1 New Dependencies

Add to `backend/requirements.txt`:

```txt
# Clerk authentication
pyjwt>=2.8.0
cryptography>=41.0.0
httpx>=0.26.0  # Already present
```

Note: Clerk doesn't provide an official Python SDK. We'll implement JWKS verification manually using `pyjwt` and `cryptography`.

### 3.2 User Model

Create `backend/app/models/user.py`:

```python
import uuid
import secrets
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Text
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base


class User(Base):
    """Local user record synced from Clerk."""
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    clerk_user_id = Column(String, unique=True, nullable=False, index=True)
    email = Column(String, unique=True, nullable=False, index=True)
    first_name = Column(String, nullable=True)
    last_name = Column(String, nullable=True)
    image_url = Column(String, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # For email unsubscribe system
    unsubscribe_token = Column(
        String, 
        default=lambda: secrets.token_urlsafe(32), 
        unique=True
    )
    
    # Clerk metadata (optional)
    clerk_metadata = Column(Text, nullable=True)  # JSON string
```

### 3.3 Clerk Configuration

Update `backend/app/core/config.py`:

```python
class Settings(BaseSettings):
    # ... existing settings ...
    
    # Clerk Authentication
    CLERK_SECRET_KEY: Optional[str] = None  # For webhook signature verification
    CLERK_PUBLISHABLE_KEY: Optional[str] = None  # Frontend key (for reference)
    CLERK_JWKS_URL: str = "https://api.clerk.dev/v1/jwks"
    CLERK_API_URL: str = "https://api.clerk.dev/v1"
```

### 3.4 Auth Dependencies Module

Create `backend/app/api/v1/deps.py`:

```python
import jwt
import httpx
from uuid import UUID
from typing import Optional
from functools import lru_cache
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from cryptography.hazmat.primitives import serialization

from app.core.config import settings
from app.core.database import get_db
from app.models.user import User

security = HTTPBearer()


@lru_cache()
async def get_clerk_jwks() -> dict:
    """Fetch Clerk's JWKS (cached)."""
    async with httpx.AsyncClient() as client:
        response = await client.get(settings.CLERK_JWKS_URL)
        response.raise_for_status()
        return response.json()


def get_public_key(jwks: dict, kid: str) -> str:
    """Extract public key from JWKS for token verification."""
    for key in jwks.get("keys", []):
        if key.get("kid") == kid:
            return jwt.algorithms.RSAAlgorithm.from_jwk(key)
    raise ValueError(f"Key {kid} not found in JWKS")


async def verify_clerk_token(token: str) -> dict:
    """Verify Clerk session token and return payload."""
    try:
        # Decode header to get key ID
        unverified = jwt.decode(token, options={"verify_signature": False})
        header = jwt.get_unverified_header(token)
        kid = header.get("kid")
        
        if not kid:
            raise ValueError("No key ID in token header")
        
        # Get JWKS and find matching key
        jwks = await get_clerk_jwks()
        public_key = get_public_key(jwks, kid)
        
        # Verify token
        payload = jwt.decode(
            token,
            public_key,
            algorithms=["RS256"],
            options={"verify_aud": False}  # Clerk doesn't use aud claim
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired"
        )
    except jwt.InvalidTokenError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {str(e)}"
        )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Get current user from Clerk session token."""
    token = credentials.credentials
    payload = await verify_clerk_token(token)
    
    clerk_user_id = payload.get("sub")
    if not clerk_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token: missing user ID"
        )
    
    # Query local user by Clerk ID
    result = await db.execute(
        select(User).where(User.clerk_user_id == clerk_user_id)
    )
    user = result.scalar_one_or_none()
    
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found in local database"
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is disabled"
        )
    
    return user


async def get_current_user_id(
    current_user: User = Depends(get_current_user),
) -> UUID:
    """Get current user's UUID for route handlers."""
    return current_user.id
```

### 3.5 Webhook Handler

Create `backend/app/api/v1/webhooks.py`:

```python
import json
import hmac
import hashlib
from uuid import uuid4
from fastapi import APIRouter, Request, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.config import settings
from app.models.user import User

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


def verify_clerk_webhook(payload: bytes, signature: str) -> bool:
    """Verify Clerk webhook signature."""
    if not settings.CLERK_SECRET_KEY:
        return False
    
    expected = hmac.new(
        settings.CLERK_SECRET_KEY.encode(),
        payload,
        hashlib.sha256
    ).hexdigest()
    
    return hmac.compare_digest(expected, signature)


@router.post("/clerk")
async def clerk_webhook(request: Request):
    """Handle Clerk webhooks for user lifecycle events."""
    payload = await request.body()
    signature = request.headers.get("X-Clerk-Signature", "")
    
    if not verify_clerk_webhook(payload, signature):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid webhook signature"
        )
    
    data = json.loads(payload)
    event_type = data.get("type")
    
    db: AsyncSession = await get_db()
    
    if event_type == "user.created":
        await handle_user_created(db, data["data"])
    elif event_type == "user.updated":
        await handle_user_updated(db, data["data"])
    elif event_type == "user.deleted":
        await handle_user_deleted(db, data["data"])
    
    await db.commit()
    return {"status": "ok"}


async def handle_user_created(db: AsyncSession, user_data: dict):
    """Create local user from Clerk user.created event."""
    clerk_user_id = user_data["id"]
    
    # Check if already exists
    result = await db.execute(
        select(User).where(User.clerk_user_id == clerk_user_id)
    )
    if result.scalar_one_or_none():
        return  # Already synced
    
    user = User(
        id=uuid4(),
        clerk_user_id=clerk_user_id,
        email=user_data["email_addresses"][0]["email_address"],
        first_name=user_data.get("first_name"),
        last_name=user_data.get("last_name"),
        image_url=user_data.get("image_url"),
        is_active=True,
        clerk_metadata=json.dumps(user_data.get("public_metadata", {}))
    )
    db.add(user)


async def handle_user_updated(db: AsyncSession, user_data: dict):
    """Update local user from Clerk user.updated event."""
    clerk_user_id = user_data["id"]
    
    result = await db.execute(
        select(User).where(User.clerk_user_id == clerk_user_id)
    )
    user = result.scalar_one_or_none()
    
    if user:
        user.email = user_data["email_addresses"][0]["email_address"]
        user.first_name = user_data.get("first_name")
        user.last_name = user_data.get("last_name")
        user.image_url = user_data.get("image_url")
        user.clerk_metadata = json.dumps(user_data.get("public_metadata", {}))


async def handle_user_deleted(db: AsyncSession, user_data: dict):
    """Soft-delete local user from Clerk user.deleted event."""
    clerk_user_id = user_data["id"]
    
    result = await db.execute(
        select(User).where(User.clerk_user_id == clerk_user_id)
    )
    user = result.scalar_one_or_none()
    
    if user:
        user.is_active = False
```

### 3.6 Register Routes

Update `backend/app/main.py`:

```python
from app.api.v1.webhooks import router as webhooks_router

# Add before other routers (webhooks don't need auth)
app.include_router(webhooks_router, prefix="/api/v1")
```

### 3.7 Remove Fake Auth

Delete the hardcoded `get_current_user_id()` functions from:
- `backend/app/api/v1/territories.py` (lines 33-35)
- `backend/app/api/v1/saved_searches.py` (lines 36-39)
- `backend/app/api/v1/google_ads.py` (lines 49-51)
- `backend/app/api/v1/analytics.py` (lines 24-26)

Replace with import:
```python
from app.api.v1.deps import get_current_user_id
```

---

## 4. Frontend Implementation

### 4.1 Install Clerk

```bash
cd frontend
npm install @clerk/nextjs
```

### 4.2 Environment Variables

Create/update `frontend/.env.local`:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/login
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/signup
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/dashboard
```

### 4.3 Clerk Provider

Update `frontend/app/layout.tsx`:

```tsx
import { ClerkProvider } from '@clerk/nextjs'

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  )
}
```

### 4.4 Middleware

Replace `frontend/middleware.ts`:

```typescript
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isProtectedRoute = createRouteMatcher([
  '/dashboard(.*)',
  '/map(.*)',
  '/settings(.*)',
  '/integrations(.*)',
])

const isPublicRoute = createRouteMatcher([
  '/login(.*)',
  '/signup(.*)',
  '/api/webhooks(.*)',
])

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect()
  }
})

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
}
```

### 4.5 Update Login Page

Update `frontend/app/(auth)/login/page.tsx`:

```tsx
'use client'

import { SignIn } from '@clerk/nextjs'
import { MapPin } from 'lucide-react'

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted/50 p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
              <MapPin className="w-6 h-6 text-primary-foreground" />
            </div>
          </div>
          <h1 className="text-3xl font-bold">Maptelli</h1>
          <p className="text-muted-foreground mt-2">
            Sign in to your account
          </p>
        </div>

        <SignIn 
          appearance={{
            elements: {
              rootBox: "mx-auto",
              card: "bg-card border shadow-sm",
            }
          }}
        />
      </div>
    </div>
  )
}
```

### 4.6 Update Signup Page

Update `frontend/app/(auth)/signup/page.tsx`:

```tsx
'use client'

import { SignUp } from '@clerk/nextjs'
import { MapPin } from 'lucide-react'

export default function SignupPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background to-muted/50 p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 rounded-full bg-primary flex items-center justify-center">
              <MapPin className="w-6 h-6 text-primary-foreground" />
            </div>
          </div>
          <h1 className="text-3xl font-bold">Maptelli</h1>
          <p className="text-muted-foreground mt-2">
            Create your account
          </p>
        </div>

        <SignUp 
          appearance={{
            elements: {
              rootBox: "mx-auto",
              card: "bg-card border shadow-sm",
            }
          }}
        />
      </div>
    </div>
  )
}
```

### 4.7 Update API Client

Update `frontend/lib/api/client.ts`:

```typescript
import axios, { AxiosError } from 'axios'
import { useAuth } from '@clerk/nextjs'

export const apiClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor - add Clerk token
apiClient.interceptors.request.use(
  async (config) => {
    // Note: In components, use useAuth().getToken()
    // This interceptor is for non-React contexts
    const token = typeof window !== 'undefined' 
      ? sessionStorage.getItem('clerk-token')
      : null
    
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      // Clerk handles session refresh automatically
      // If we get 401, redirect to login
      if (typeof window !== 'undefined') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

// Helper to set token (called from components with useAuth)
export function setAuthToken(token: string): void {
  if (typeof window !== 'undefined') {
    sessionStorage.setItem('clerk-token', token)
  }
}

export function clearAuthToken(): void {
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem('clerk-token')
  }
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined
    return data?.message || error.message || 'An error occurred'
  }
  if (error instanceof Error) {
    return error.message
  }
  return 'An unknown error occurred'
}
```

### 4.8 Create Auth Hook Wrapper

Create `frontend/lib/hooks/use-clerk-auth.ts`:

```typescript
'use client'

import { useAuth, useUser } from '@clerk/nextjs'
import { useEffect } from 'react'
import { setAuthToken, clearAuthToken } from '@/lib/api/client'

export function useClerkAuth() {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth()
  const { user } = useUser()

  // Sync token to API client
  useEffect(() => {
    if (isSignedIn) {
      getToken().then((token) => {
        if (token) setAuthToken(token)
      })
    } else {
      clearAuthToken()
    }
  }, [isSignedIn, getToken])

  return {
    isLoaded,
    isSignedIn,
    userId,
    user,
    getToken,
    email: user?.primaryEmailAddress?.emailAddress,
    firstName: user?.firstName,
    lastName: user?.lastName,
    imageUrl: user?.imageUrl,
  }
}
```

### 4.9 Delete Obsolete Files

After Clerk is working, remove:
- `frontend/lib/stores/user-store.ts` (replaced by Clerk hooks)
- `frontend/lib/hooks/use-auth.ts` (replaced by useClerkAuth)
- `frontend/lib/api/auth.ts` (Clerk handles login/signup)
- `frontend/components/auth/login-form.tsx` (if using Clerk components)
- `frontend/components/auth/signup-form.tsx` (if using Clerk components)

---

## 5. Database Migration

### 5.1 Create Migration

```bash
cd backend
alembic revision --autogenerate -m "add_users_table_for_clerk"
alembic upgrade head
```

### 5.2 Expected Migration Content

```python
def upgrade():
    op.create_table(
        'users',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('clerk_user_id', sa.String(), nullable=False),
        sa.Column('email', sa.String(), nullable=False),
        sa.Column('first_name', sa.String(), nullable=True),
        sa.Column('last_name', sa.String(), nullable=True),
        sa.Column('image_url', sa.String(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, default=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.Column('unsubscribe_token', sa.String(), nullable=True),
        sa.Column('clerk_metadata', sa.Text(), nullable=True),
    )
    op.create_index('ix_users_clerk_user_id', 'users', ['clerk_user_id'])
    op.create_index('ix_users_email', 'users', ['email'])
    op.create_unique_constraint('uq_users_clerk_user_id', 'users', ['clerk_user_id'])
    op.create_unique_constraint('uq_users_email', 'users', ['email'])
    op.create_unique_constraint('uq_users_unsubscribe_token', 'users', ['unsubscribe_token'])
```

---

## 6. Clerk Dashboard Configuration

### 6.1 Required Settings

1. **Application URL**: `http://localhost:3000` (dev) / `https://maptelli.com` (prod)
2. **Sign-in URL**: `/login`
3. **Sign-up URL**: `/signup`
4. **After sign-in**: `/dashboard`
5. **After sign-up**: `/dashboard`

### 6.2 Webhook Configuration

Create webhook endpoint in Clerk Dashboard:

| Field | Value |
|-------|-------|
| Endpoint URL | `https://api.maptelli.com/api/v1/webhooks/clerk` |
| Events | `user.created`, `user.updated`, `user.deleted` |
| Secret | Store as `CLERK_SECRET_KEY` in Infisical |

### 6.3 OAuth Providers (Optional)

Enable in Clerk Dashboard:
- Google
- Microsoft
- LinkedIn

---

## 7. Testing Checklist

### 7.1 Backend Tests

- [ ] JWKS fetching and caching works
- [ ] Token verification accepts valid Clerk tokens
- [ ] Token verification rejects expired tokens
- [ ] Token verification rejects tampered tokens
- [ ] `get_current_user` returns user for valid token
- [ ] `get_current_user` returns 401 for missing user
- [ ] `get_current_user` returns 403 for disabled user
- [ ] Webhook `user.created` creates local user
- [ ] Webhook `user.updated` updates local user
- [ ] Webhook `user.deleted` soft-deletes user
- [ ] Webhook signature verification works
- [ ] All 4 route files use new `deps.py` import

### 7.2 Frontend Tests

- [ ] ClerkProvider wraps app correctly
- [ ] Middleware protects `/dashboard/*` routes
- [ ] Middleware allows `/login`, `/signup`
- [ ] Login page renders Clerk SignIn component
- [ ] Signup page renders Clerk SignUp component
- [ ] Successful login redirects to `/dashboard`
- [ ] Successful signup redirects to `/dashboard`
- [ ] `useClerkAuth` hook returns user data
- [ ] API client receives Bearer token
- [ ] 401 response redirects to login

### 7.3 Integration Tests

- [ ] End-to-end: signup → user created in DB → can access protected routes
- [ ] End-to-end: login → token in API calls → backend returns user data
- [ ] End-to-end: logout → session cleared → redirected to login

---

## 8. Rollback Plan

If Clerk causes issues:

1. **Revert frontend changes**:
   ```bash
   git revert <clerk-commit>
   npm uninstall @clerk/nextjs
   ```

2. **Revert backend changes**:
   ```bash
   cd backend
   alembic downgrade -1
   git revert <clerk-commit>
   ```

3. **Restore fake auth temporarily**:
   Add back hardcoded `get_current_user_id()` to route files.

4. **Alternative**: Complete custom JWT implementation per `/auth` skill.

---

## 9. Security Considerations

| Risk | Mitigation |
|------|------------|
| Token interception | HTTPS only, short-lived tokens (Clerk default) |
| Webhook spoofing | HMAC signature verification with `CLERK_SECRET_KEY` |
| Stale JWKS | Cache with TTL refresh, handle key rotation |
| Missing user in DB | Return 401, trigger webhook retry or JIT provisioning |
| Session hijacking | Clerk handles session binding, use secure cookies |

---

## 10. File Manifest

| Action | File | Description |
|--------|------|-------------|
| CREATE | `backend/app/models/user.py` | User model with clerk_user_id |
| EDIT | `backend/app/models/__init__.py` | Import User model |
| EDIT | `backend/app/core/config.py` | Add Clerk config vars |
| CREATE | `backend/app/api/v1/deps.py` | Clerk token verification + auth deps |
| CREATE | `backend/app/api/v1/webhooks.py` | Clerk webhook handlers |
| EDIT | `backend/app/main.py` | Register webhooks router |
| EDIT | `backend/app/api/v1/territories.py` | Replace fake auth with deps import |
| EDIT | `backend/app/api/v1/saved_searches.py` | Replace fake auth with deps import |
| EDIT | `backend/app/api/v1/google_ads.py` | Replace fake auth with deps import |
| EDIT | `backend/app/api/v1/analytics.py` | Replace fake auth with deps import |
| EDIT | `backend/requirements.txt` | Add pyjwt, cryptography |
| CREATE | `backend/alembic/versions/xxx_add_users_table.py` | Migration |
| EDIT | `frontend/package.json` | Add @clerk/nextjs |
| EDIT | `frontend/app/layout.tsx` | Wrap with ClerkProvider |
| EDIT | `frontend/middleware.ts` | Replace with clerkMiddleware |
| EDIT | `frontend/app/(auth)/login/page.tsx` | Use Clerk SignIn |
| EDIT | `frontend/app/(auth)/signup/page.tsx` | Use Clerk SignUp |
| EDIT | `frontend/lib/api/client.ts` | Clerk token integration |
| CREATE | `frontend/lib/hooks/use-clerk-auth.ts` | Auth hook wrapper |
| DELETE | `frontend/lib/stores/user-store.ts` | Replaced by Clerk |
| DELETE | `frontend/lib/hooks/use-auth.ts` | Replaced by useClerkAuth |
| DELETE | `frontend/lib/api/auth.ts` | Replaced by Clerk |

---

## 11. Estimated Effort

| Phase | Tasks | Hours |
|-------|-------|-------|
| Backend setup | User model, deps.py, webhooks | 4h |
| Frontend setup | Clerk install, provider, middleware | 2h |
| Auth pages | Login/signup with Clerk components | 1h |
| API integration | Token sync, client updates | 2h |
| Testing | Unit + integration tests | 3h |
| Clerk config | Dashboard setup, webhooks | 1h |
| **Total** | | **13h** |

---

## 12. Dependencies

### External
- Clerk account (free tier available)
- Clerk application configured in dashboard
- Infisical secrets for `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`

### Internal
- PostgreSQL database running
- Alembic migrations working
- Backend/frontend dev servers operational

---

*Document Version: 1.0*
*Last Updated: 2026-03-20*
