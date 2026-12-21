"""Attack suite: tokens, tenant isolation, CSV upload binding."""

from __future__ import annotations

import os
import time
import uuid
from pathlib import Path

import httpx
import jwt
import pytest

PLANE = os.environ.get("PLANE_API_URL", "http://localhost:8080")


def _load_env() -> None:
    env_path = Path(__file__).resolve().parents[3] / "deploy" / "atelier" / "atelier.env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key, value.strip().strip('"').replace("\\n", "\n"))
    for pem_key in ("CONTROL_PLANE_JWT_PRIVATE_KEY",):
        raw = os.environ.get(pem_key)
        if raw:
            os.environ[pem_key] = raw.replace("\\n", "\n")


def _token(tenant: str, role: str = "admin", **extra) -> str:
    now = int(time.time())
    payload = {
        "iss": os.environ["CONTROL_PLANE_JWT_ISSUER"],
        "aud": "data-plane",
        "sub": "attack-user",
        "tenant": tenant,
        "role": role,
        "iat": now,
        "exp": now + 300,
        "jti": str(uuid.uuid4()),
        **extra,
    }
    return jwt.encode(
        payload,
        os.environ["CONTROL_PLANE_JWT_PRIVATE_KEY"],
        algorithm="EdDSA",
        headers={"kid": os.environ.get("CONTROL_PLANE_JWT_KID", "atelier"), "typ": "JWT"},
    )


def _call(method: str, path: str, token: str | None, **kwargs):
    headers = kwargs.pop("headers", {})
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return httpx.request(method, f"{PLANE}{path}", headers=headers, timeout=20, **kwargs)


@pytest.fixture(scope="module", autouse=True)
def _env():
    _load_env()


def test_missing_token_is_rejected():
    response = _call("GET", "/v1/tenant", None)
    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_INVALID_TOKEN"


def test_reader_cannot_write():
    token = _token("tattack00001", "reader")
    _call("POST", "/v1/tenant", _token("tattack00001", "admin"))
    response = _call(
        "POST",
        "/v1/connections",
        token,
        json={"connector": "csv", "name": "x", "config": {}},
    )
    assert response.status_code == 403


def test_foreign_tenant_cannot_read_connection():
    admin_a = _token("tattack00001", "admin")
    admin_b = _token("tattack00002", "admin")
    _call("POST", "/v1/tenant", admin_a)
    _call("POST", "/v1/tenant", admin_b)
    created = _call(
        "POST",
        "/v1/connections",
        admin_a,
        json={"connector": "csv", "name": f"iso-{uuid.uuid4().hex[:6]}", "config": {}},
    )
    assert created.status_code == 201
    connection_id = created.json()["id"]
    stolen = _call("GET", f"/v1/connections/{connection_id}", admin_b)
    assert stolen.status_code == 404


def test_impersonation_cannot_sign():
    token = _token("tattack00001", "admin", act="support-user")
    response = _call(
        "POST",
        "/v1/domains/saas_revenue/definition/sign",
        token,
        json={"content_hash": "x"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "IMPERSONATION_FORBIDDEN"
