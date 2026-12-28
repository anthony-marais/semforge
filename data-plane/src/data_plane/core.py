"""Configuration, database, JWT, storage, crypto, policy, errors."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import time
import uuid
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterator
from urllib.parse import urlparse

import jwt
import psycopg
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.serialization import load_pem_private_key
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

TENANT_RE = re.compile(r"^t[a-z0-9]{11}$")
ATELIER_MARKERS = (
    "atelier-s3-secret",
    "atelier-plane",
)

ERROR_HTTP = {
    "AUTH_INVALID_TOKEN": 401,
    "AUTH_FORBIDDEN": 403,
    "IMPERSONATION_FORBIDDEN": 403,
    "TENANT_NOT_FOUND": 404,
    "TENANT_ERASED": 410,
    "NOT_FOUND": 404,
    "VALIDATION_FAILED": 400,
    "CONNECTION_IN_USE": 409,
    "DEFINITION_HASH_MISMATCH": 409,
    "DRAFT_NOT_BUILT": 409,
    "DRAFT_TESTS_FAILED": 409,
    "METRIC_NOT_SIGNED": 404,
    "NO_LIVE_BATCH": 409,
    "UNKNOWN_DIMENSION": 422,
    "OUT_OF_PERIMETER": 422,
    "RATE_LIMITED": 429,
    "QUERY_TIMEOUT": 503,
    "PLANE_UNAVAILABLE": 503,
    "SOURCE_HOST_FORBIDDEN": 400,
    "SOURCE_UNREACHABLE": 400,
    "SOURCE_AUTH_FAILED": 400,
}


class PlaneError(Exception):
    def __init__(self, code: str, message: str, detail: Any = None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.detail = detail
        self.status = ERROR_HTTP.get(code, 400)


def env(name: str, default: str | None = None) -> str:
    value = os.environ.get(name, default)
    if value is None:
        raise RuntimeError(f"missing env {name}")
    return value.replace("\\n", "\n")


def load_atelier_env() -> None:
    here = Path(__file__).resolve()
    for parent in here.parents:
        candidate = parent / "deploy" / "atelier" / "atelier.env"
        if candidate.exists():
            for line in candidate.read_text(encoding="utf-8").splitlines():
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                os.environ.setdefault(key, value.strip().strip('"').replace("\\n", "\n"))
            return


load_atelier_env()


@dataclass
class Settings:
    placement: str = os.environ.get("DATA_PLANE_PLACEMENT", "atelier")
    site: str = os.environ.get("DATA_PLANE_SITE", "local")
    version: str = os.environ.get("PLANE_VERSION", "1.0.0-dev")
    database_url: str = os.environ.get(
        "PLANE_DATABASE_URL",
        "postgresql://plane_api:atelier-plane-api@localhost:5432/plane",
    )
    owner_database_url: str = os.environ.get(
        "PLANE_OWNER_DATABASE_URL",
        "postgresql://plane_owner:atelier-plane-owner@localhost:5432/plane",
    )
    s3_endpoint: str = os.environ.get("S3_ENDPOINT", "http://localhost:3900")
    s3_region: str = os.environ.get("S3_REGION", "us-east-1")
    s3_bucket: str = os.environ.get("S3_BUCKET", "lake")
    s3_access_key: str = os.environ.get("S3_ACCESS_KEY_ID", "atelier")
    s3_secret_key: str = os.environ.get("S3_SECRET_ACCESS_KEY", "atelier-s3-secret")
    lake_dir: str = os.environ.get("PLANE_LAKE_DIR", "")
    secret_key: str = os.environ.get("PLANE_SECRET_KEY", "")
    hash_key: str = os.environ.get("PLANE_HASH_KEY", "")
    jwt_issuer: str = os.environ.get("CONTROL_PLANE_JWT_ISSUER", "http://localhost:3000")
    jwt_jwks: str = os.environ.get("CONTROL_PLANE_JWT_PUBLIC_KEYS", "{}")
    events_url: str = os.environ.get("CONTROL_PLANE_EVENTS_URL", "")
    events_private_key: str = os.environ.get("PLANE_EVENTS_PRIVATE_KEY", "")
    plane_slug: str = os.environ.get("PLANE_SLUG", "atelier")
    tmp_dir: str = os.environ.get("PLANE_TMP_DIR", "/tmp/plane")


settings = Settings()


def refresh_settings() -> None:
    global settings
    settings = Settings()


def assert_boot() -> None:
    refresh_settings()
    if settings.placement != "atelier":
        blob = json.dumps(os.environ)
        if any(marker in blob for marker in ATELIER_MARKERS):
            raise RuntimeError("atelier keys refused outside atelier")
    Path(settings.tmp_dir).mkdir(parents=True, exist_ok=True)


@contextmanager
def connect(url: str | None = None) -> Iterator[psycopg.Connection]:
    conn = psycopg.connect(url or settings.database_url, row_factory=dict_row)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def jsonb(value: Any) -> Jsonb:
    return Jsonb(value)


def new_id() -> str:
    return str(uuid.uuid4())


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def hash_value(value: str) -> str:
    key = base64.b64decode(settings.hash_key)
    return hmac.new(key, value.encode("utf-8"), hashlib.sha256).hexdigest()


def encrypt_secret(payload: dict) -> bytes:
    key = base64.b64decode(settings.secret_key)
    nonce = os.urandom(12)
    token = AESGCM(key).encrypt(nonce, json.dumps(payload).encode("utf-8"), None)
    return nonce + token


def decrypt_secret(blob: bytes) -> dict:
    key = base64.b64decode(settings.secret_key)
    nonce, token = blob[:12], blob[12:]
    return json.loads(AESGCM(key).decrypt(nonce, token, None))


def _jwks() -> dict:
    raw = settings.jwt_jwks
    return json.loads(raw) if raw else {"keys": []}


def verify_jwt(token: str) -> dict:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise PlaneError("AUTH_INVALID_TOKEN", "invalid token") from exc
    if header.get("alg") != "EdDSA":
        raise PlaneError("AUTH_INVALID_TOKEN", "invalid alg")
    kid = header.get("kid")
    key = next((k for k in _jwks().get("keys", []) if k.get("kid") == kid), None)
    if not key:
        raise PlaneError("AUTH_INVALID_TOKEN", "unknown kid")
    try:
        from jwt.algorithms import OKPAlgorithm

        public = OKPAlgorithm.from_jwk(json.dumps(key))
        claims = jwt.decode(
            token,
            public,
            algorithms=["EdDSA"],
            audience="data-plane",
            issuer=settings.jwt_issuer,
            leeway=30,
        )
    except jwt.PyJWTError as exc:
        raise PlaneError("AUTH_INVALID_TOKEN", "invalid token") from exc
    if claims.get("exp", 0) - claims.get("iat", 0) > 300:
        raise PlaneError("AUTH_INVALID_TOKEN", "ttl too long")
    if not TENANT_RE.match(str(claims.get("tenant", ""))):
        raise PlaneError("AUTH_INVALID_TOKEN", "bad tenant")
    if claims.get("role") not in {"admin", "editor", "reader"}:
        raise PlaneError("AUTH_INVALID_TOKEN", "bad role")
    if not claims.get("sub"):
        raise PlaneError("AUTH_INVALID_TOKEN", "empty sub")
    return claims


POLICY = {
    "tenant.open": {"admin"},
    "tenant.read": {"admin", "editor", "reader"},
    "tenant.erase": {"admin"},
    "catalog.read": {"admin", "editor", "reader"},
    "connection.read": {"admin", "editor"},
    "connection.write": {"admin", "editor"},
    "run.read": {"admin", "editor"},
    "run.write": {"admin", "editor"},
    "domain.read": {"admin", "editor", "reader"},
    "domain.write": {"admin", "editor"},
    "domain.forget": {"admin"},
    "domain.rollback": {"admin"},
    "definition.read": {"admin", "editor", "reader"},
    "definition.write": {"admin", "editor"},
    "definition.sign": {"admin"},
    "metric.read": {"admin", "editor", "reader"},
    "metric.read_draft": {"admin", "editor"},
    "report.read": {"admin", "editor", "reader"},
    "assistant.ask": {"admin", "editor", "reader"},
    "export.pbip": {"admin", "editor"},
    "bi.credentials": {"admin"},
    "lineage.read": {"admin", "editor"},
    "status.read": {"admin", "editor", "reader"},
    "usage.read": {"admin"},
}
IMPERSONATION_BLOCKED = {"definition.sign", "domain.forget", "tenant.erase", "bi.credentials"}


@dataclass
class Caller:
    tenant: str
    sub: str
    role: str
    act: str | None
    trace_id: str


def authorize(caller: Caller, action: str) -> None:
    allowed = POLICY.get(action, set())
    if caller.role not in allowed:
        raise PlaneError("AUTH_FORBIDDEN", "forbidden")
    if caller.act and action in IMPERSONATION_BLOCKED:
        raise PlaneError("IMPERSONATION_FORBIDDEN", "forbidden under impersonation")
    if caller.act and caller.sub == caller.act and not action.endswith(".read") and action not in {
        "catalog.read",
        "metric.read",
        "report.read",
        "status.read",
        "tenant.read",
        "domain.read",
        "definition.read",
    }:
        if not action.endswith("read") and action not in {"assistant.ask"}:
            raise PlaneError("IMPERSONATION_FORBIDDEN", "support token is read-only")


def lake_key(tenant: str, *parts: str) -> str:
    if not TENANT_RE.match(tenant):
        raise PlaneError("VALIDATION_FAILED", "bad tenant")
    clean = []
    for part in parts:
        if not re.fullmatch(r"[a-zA-Z0-9_\-.]+", part) or ".." in part:
            raise PlaneError("VALIDATION_FAILED", "bad lake key")
        clean.append(part)
    return "/".join([tenant, *clean])


class Storage:
    def __init__(self) -> None:
        self.local = Path(settings.lake_dir) if settings.lake_dir else None
        self._client = None

    def client(self):
        if self._client is None:
            import boto3
            from botocore.client import Config

            self._client = boto3.client(
                "s3",
                endpoint_url=settings.s3_endpoint,
                region_name=settings.s3_region,
                aws_access_key_id=settings.s3_access_key,
                aws_secret_access_key=settings.s3_secret_key,
                config=Config(s3={"addressing_style": "path"}),
            )
        return self._client

    def ping(self) -> bool:
        try:
            if self.local:
                self.local.mkdir(parents=True, exist_ok=True)
                return True
            self.client().head_bucket(Bucket=settings.s3_bucket)
            return True
        except Exception:
            try:
                if not self.local:
                    self.client().create_bucket(Bucket=settings.s3_bucket)
                    return True
            except Exception:
                return False
            return False

    def put_bytes(self, key: str, data: bytes, content_type: str = "application/octet-stream") -> None:
        if self.local:
            path = self.local / key
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            return
        self.client().put_object(Bucket=settings.s3_bucket, Key=key, Body=data, ContentType=content_type)

    def get_bytes(self, key: str) -> bytes:
        if self.local:
            return (self.local / key).read_bytes()
        return self.client().get_object(Bucket=settings.s3_bucket, Key=key)["Body"].read()

    def exists(self, key: str) -> bool:
        if self.local:
            return (self.local / key).exists()
        try:
            self.client().head_object(Bucket=settings.s3_bucket, Key=key)
            return True
        except Exception:
            return False

    def delete_prefix(self, prefix: str) -> None:
        if self.local:
            root = self.local / prefix
            if root.exists():
                for path in sorted(root.rglob("*"), reverse=True):
                    if path.is_file():
                        path.unlink()
                    elif path.is_dir():
                        path.rmdir()
                if root.exists() and root.is_dir():
                    root.rmdir()
            return
        client = self.client()
        token = None
        while True:
            kwargs = {"Bucket": settings.s3_bucket, "Prefix": f"{prefix}/"}
            if token:
                kwargs["ContinuationToken"] = token
            listed = client.list_objects_v2(**kwargs)
            objects = [{"Key": item["Key"]} for item in listed.get("Contents") or []]
            if objects:
                client.delete_objects(Bucket=settings.s3_bucket, Delete={"Objects": objects})
            if not listed.get("IsTruncated"):
                break
            token = listed.get("NextContinuationToken")

    def local_path(self, key: str) -> Path:
        if self.local:
            path = self.local / key
            path.parent.mkdir(parents=True, exist_ok=True)
            return path
        cache = Path(settings.tmp_dir) / "lake" / key
        cache.parent.mkdir(parents=True, exist_ok=True)
        if not cache.exists():
            cache.write_bytes(self.get_bytes(key))
        return cache


storage = Storage()


def pem_env(value: str) -> str:
    return (value or "").replace("\\n", "\n").strip().strip('"')


def upload_token(tenant: str, upload_id: str) -> str:
    key = base64.b64decode(settings.hash_key)
    return hmac.new(key, f"{tenant}:{upload_id}".encode(), hashlib.sha256).hexdigest()


def sign_event_body(body: bytes) -> str:
    pem = pem_env(settings.events_private_key).encode("utf-8")
    key = load_pem_private_key(pem, password=None)
    return base64.urlsafe_b64encode(key.sign(body)).decode("ascii").rstrip("=")


def emit_event(tenant: str, event_type: str, extra: dict | None = None) -> None:
    if not settings.events_url or not settings.events_private_key:
        return
    payload = {
        "event_id": new_id(),
        "tenant": tenant,
        "type": event_type,
        "at": utcnow().isoformat(),
        **(extra or {}),
    }
    body = json.dumps(payload, separators=(",", ":"), sort_keys=True).encode("utf-8")
    try:
        import httpx

        httpx.post(
            settings.events_url,
            content=body,
            headers={
                "Content-Type": "application/json",
                "X-Semforge-Signature": sign_event_body(body),
            },
            timeout=90,
        )
    except Exception:
        pass


def host_forbidden(host: str) -> bool:
    if settings.placement == "atelier":
        return False
    lowered = host.lower()
    return lowered in {"localhost", "127.0.0.1", "::1"} or lowered.endswith(".internal")


def canonical_hash(payload: dict) -> str:
    blob = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)
    return "sha256:" + hashlib.sha256(blob.encode("utf-8")).hexdigest()


def content_hash(definition: dict) -> str:
    payload = {
        "pack_version": definition["pack_version"],
        "bindings": definition["bindings"],
        "parameters": definition["parameters"],
        "metrics_meta": definition.get("metrics_meta") or {},
    }
    if definition.get("matches_hash"):
        payload["matches_hash"] = definition["matches_hash"]
    pack_id = definition.get("domain") or definition.get("pack_id") or "saas_revenue"
    version = str(definition.get("pack_version") or "1.0.0")
    tenant_ossie = definition.get("ossie_hash") or (definition.get("metrics_meta") or {}).get("ossie_hash")
    if tenant_ossie:
        payload["ossie_hash"] = tenant_ossie
    else:
        from data_plane.ossie import ossie_hash

        payload["ossie_hash"] = ossie_hash(pack_id, version)
    payload["domain"] = pack_id
    return canonical_hash(payload)
