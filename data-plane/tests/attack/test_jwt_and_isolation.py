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


def test_foreign_tenant_cannot_read_run_logs():
    admin_a = _token("tattack00001", "admin")
    admin_b = _token("tattack00002", "admin")
    _call("POST", "/v1/tenant", admin_a)
    _call("POST", "/v1/tenant", admin_b)
    created = _call(
        "POST",
        "/v1/connections",
        admin_a,
        json={"connector": "csv", "name": f"logs-{uuid.uuid4().hex[:6]}", "config": {}},
    )
    assert created.status_code == 201
    connection_id = created.json()["id"]
    _call(
        "POST",
        "/v1/runs",
        admin_a,
        json={"kind": "load", "connection_id": connection_id},
    )
    runs = _call("GET", "/v1/runs", admin_a)
    assert runs.status_code == 200
    items = runs.json()
    assert items
    run_id = items[0]["id"]
    stolen = _call("GET", f"/v1/runs/{run_id}/logs", admin_b)
    assert stolen.status_code == 404
    own = _call("GET", f"/v1/runs/{run_id}/logs", admin_a)
    assert own.status_code == 200


def test_live_build_without_signature_is_refused():
    token = _token("tattack00001", "admin")
    _call("POST", "/v1/tenant", token)
    response = _call(
        "POST",
        "/v1/runs",
        token,
        json={"kind": "build", "domain": "discovered_accounts", "target": "live"},
    )
    assert response.status_code == 400
    assert response.json()["code"] == "VALIDATION_FAILED"


def test_reports_and_pbip_require_token():
    reports = _call("GET", "/v1/reports", None)
    assert reports.status_code == 401
    pbip = _call("GET", "/v1/exports/pbip", None)
    assert pbip.status_code == 401


def test_foreign_tenant_reports_are_empty_without_signature():
    admin_a = _token("tattack00001", "admin")
    admin_b = _token("tattack00002", "admin")
    _call("POST", "/v1/tenant", admin_a)
    _call("POST", "/v1/tenant", admin_b)
    listed = _call("GET", "/v1/reports", admin_b)
    assert listed.status_code == 200
    assert listed.json() == []


def test_reader_cannot_read_ontology_draft():
    admin = _token("tattack00001", "admin")
    reader = _token("tattack00001", "reader")
    _call("POST", "/v1/tenant", admin)
    denied = _call("GET", "/v1/ontology", reader)
    assert denied.status_code == 403
    allowed = _call("GET", "/v1/ontology", admin)
    assert allowed.status_code == 200
    body = allowed.json()
    assert body["published"] is False
    assert isinstance(body.get("domain_candidates", []), list)
    denied_knowledge = _call("GET", "/v1/ontology/knowledge", reader)
    assert denied_knowledge.status_code == 403
    allowed_knowledge = _call("GET", "/v1/ontology/knowledge", admin)
    assert allowed_knowledge.status_code == 200
    assert allowed_knowledge.json()["published"] is False
    denied_blast = _call(
        "GET",
        "/v1/ontology/blast-radius?domain=discovered_accounts&from_version=1&to_version=1",
        reader,
    )
    assert denied_blast.status_code == 403
    allowed_blast = _call(
        "GET",
        "/v1/ontology/blast-radius?domain=discovered_accounts&from_version=1&to_version=1",
        admin,
    )
    assert allowed_blast.status_code == 200
    assert allowed_blast.json()["published"] is False
    denied_retain = _call(
        "POST",
        "/v1/ontology/domains/retain",
        reader,
        json={"candidate_id": "discovered_tmp_import_deals"},
    )
    assert denied_retain.status_code == 403


def test_impersonation_cannot_sign():
    token = _token("tattack00001", "admin", act="support-user")
    response = _call(
        "POST",
        "/v1/domains/discovered_accounts/definition/sign",
        token,
        json={"content_hash": "x"},
    )
    assert response.status_code == 403
    assert response.json()["code"] == "IMPERSONATION_FORBIDDEN"
