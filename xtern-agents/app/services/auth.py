"""
Supabase JWT validation for FastAPI.

Supports both:
  - Legacy HS256: Uses SUPABASE_JWT_SECRET (from Supabase > JWT Keys > Legacy JWT Secret)
  - New ECC/RS256: Uses JWKS from SUPABASE_URL/auth/v1/.well-known/jwks.json

When REQUIRE_AUTH=false (default for local dev / demo), auth is skipped
and a mock user is injected so existing logic continues to work unchanged.
"""

import os
from typing import Optional

import jwt
try:
    from jwt import PyJWKClient
except ImportError:
    PyJWKClient = None  # Install PyJWT[crypto] for ES256/RS256 support
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_SECRET", "")
REQUIRE_AUTH = os.getenv("REQUIRE_AUTH", "false").lower() == "true"

_bearer = HTTPBearer(auto_error=False)

# Lazy JWKS client for ES256/RS256 (only created when needed)
_jwks_client: Optional[PyJWKClient] = None


def _get_jwks_client() -> Optional[PyJWKClient]:
    global _jwks_client
    if _jwks_client is not None:
        return _jwks_client
    if not SUPABASE_URL:
        return None
    try:
        jwks_uri = f"{SUPABASE_URL}/auth/v1/.well-known/jwks.json"
        _jwks_client = PyJWKClient(jwks_uri, cache_jwk_set=True, lifespan=3600)
        return _jwks_client
    except Exception:
        return None


class AuthUser:
    def __init__(self, user_id: str, email: str, role: str):
        self.user_id = user_id
        self.email = email
        self.role = role  # "tech" | "supervisor" (from Supabase user_metadata)


_ANONYMOUS = AuthUser(user_id="anonymous", email="demo@cummins.local", role="tech")


def _decode_token(token: str) -> dict:
    """Decode and verify JWT. Supports HS256 (legacy) and ES256/RS256 (JWKS)."""
    unverified = jwt.get_unverified_header(token)
    alg = unverified.get("alg", "HS256")

    if alg in ("ES256", "RS256"):
        # Asymmetric: use JWKS (requires PyJWT[crypto])
        client = _get_jwks_client()
        if client is None:
            raise jwt.InvalidTokenError(
                "ES256/RS256 requires SUPABASE_URL and PyJWT[crypto]. "
                "Install with: pip install 'PyJWT[crypto]'"
            )
        signing_key = client.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            signing_key.key,
            algorithms=[alg],
            audience="authenticated",
        )
    elif alg == "HS256":
        # Legacy: use shared secret
        if not SUPABASE_JWT_SECRET:
            raise jwt.InvalidTokenError("HS256 requires SUPABASE_JWT_SECRET")
        return jwt.decode(
            token,
            SUPABASE_JWT_SECRET,
            algorithms=["HS256"],
            audience="authenticated",
        )
    else:
        raise jwt.InvalidTokenError(f"Unsupported algorithm: {alg}")


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
) -> AuthUser:
    """FastAPI dependency — resolves the current authenticated user."""
    if not REQUIRE_AUTH:
        return _ANONYMOUS

    # Need at least one verification method when REQUIRE_AUTH is true
    if not SUPABASE_JWT_SECRET and not SUPABASE_URL:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Auth required but SUPABASE_JWT_SECRET or SUPABASE_URL not configured",
        )

    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Authorization header",
        )

    try:
        payload = _decode_token(credentials.credentials)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expired")
    except jwt.InvalidTokenError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=f"Invalid token: {exc}")

    user_id = payload.get("sub", "")
    email = payload.get("email", "")
    metadata = payload.get("user_metadata", {}) or {}
    role = metadata.get("role", "tech")

    return AuthUser(user_id=user_id, email=email, role=role)


async def require_supervisor(user: AuthUser = Depends(get_current_user)) -> AuthUser:
    """Dependency that additionally asserts the user is a supervisor."""
    if REQUIRE_AUTH and user.role != "supervisor":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Supervisor role required",
        )
    return user
