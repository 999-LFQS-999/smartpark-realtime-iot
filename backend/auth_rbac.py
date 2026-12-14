"""Autenticación JWT HS256 (stdlib puro) y control de acceso RBAC para SmartPark Vision v2.0."""

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Dict, Set

from fastapi import Depends, Header, HTTPException

JWT_SECRET = os.getenv("JWT_SECRET", "dev-smartpark-secret-change-in-production")
JWT_TTL_SECONDS = 12 * 60 * 60

ROLE_PERMISSIONS: Dict[str, Set[str]] = {
    "admin": {"*"},
    "operador": {
        "shifts:manage",
        "gates:operate",
        "gates:manual",
        "entries:write",
        "exits:write",
        "kiosk:read",
    },
    "finanzas": {
        "finance:read",
        "finance:export",
        "shifts:read",
        "kiosk:read",
    },
}


def hash_password(password: str, salt: str | None = None) -> str:
    salt_val = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_val.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt_val}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, salt_val, expected_hex = stored_hash.split("$", 2)
        if algo != "pbkdf2_sha256":
            return False
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_val.encode("utf-8"), 120_000).hex()
        return hmac.compare_digest(candidate, expected_hex)
    except Exception:
        return False


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_jwt(payload: dict, secret: str = JWT_SECRET, ttl_seconds: int = JWT_TTL_SECONDS) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    body = {**payload, "iat": int(time.time()), "exp": int(time.time()) + ttl_seconds}
    h_enc = _b64url_encode(json.dumps(header, separators=(",", ":")).encode("utf-8"))
    b_enc = _b64url_encode(json.dumps(body, separators=(",", ":")).encode("utf-8"))
    signing_input = f"{h_enc}.{b_enc}".encode("ascii")
    sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{h_enc}.{b_enc}.{_b64url_encode(sig)}"


def verify_jwt(token: str, secret: str = JWT_SECRET) -> dict:
    try:
        parts = token.split(".")
        if len(parts) != 3:
            raise ValueError("Formato JWT inválido")
        h_enc, b_enc, s_enc = parts
        signing_input = f"{h_enc}.{b_enc}".encode("ascii")
        expected_sig = hmac.new(secret.encode("utf-8"), signing_input, hashlib.sha256).digest()
        if not hmac.compare_digest(expected_sig, _b64url_decode(s_enc)):
            raise ValueError("Firma inválida")
        payload = json.loads(_b64url_decode(b_enc).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            raise ValueError("Token expirado")
        return payload
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Token inválido: {exc}") from exc


def has_permission(role: str, permission: str) -> bool:
    perms = ROLE_PERMISSIONS.get(role, set())
    return "*" in perms or permission in perms


def get_current_user(authorization: str | None = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token Bearer requerido")
    token = authorization[7:].strip()
    return verify_jwt(token)


def require_permission(permission: str):
    def _checker(user: dict = Depends(get_current_user)) -> dict:
        if not has_permission(user.get("role", ""), permission):
            raise HTTPException(
                status_code=403,
                detail=f"Acceso denegado: rol '{user.get('role')}' sin permiso '{permission}'",
            )
        return user

    return _checker
