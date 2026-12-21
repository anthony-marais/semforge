"""Connector contract: catalog, test, discover, extract.

A new source implements this module's four operations and registers in CONNECTORS.
"""

from __future__ import annotations

import csv
import io
import os
from datetime import date, datetime
from decimal import Decimal

import psycopg
from psycopg.rows import dict_row

from data_plane.core import PlaneError, host_forbidden, lake_key, storage

NOISE = ("backup", "tmp_", "stg_")


def excluded(stream: str) -> bool:
    name = stream.split(".")[-1].lower()
    return any(token in name for token in NOISE)


def connectors() -> list[dict]:
    return [
        {
            "id": "postgres",
            "label": "PostgreSQL",
            "config_schema": {
                "type": "object",
                "required": ["host", "database", "user"],
                "properties": {
                    "host": {"type": "string"},
                    "port": {"type": "integer", "default": 5432},
                    "database": {"type": "string"},
                    "user": {"type": "string"},
                    "sslmode": {"type": "string", "default": "disable"},
                    "schemas": {"type": "array", "items": {"type": "string"}, "default": ["public"]},
                },
            },
            "secret_fields": ["password"],
            "supports_append": True,
        },
        {
            "id": "stripe",
            "label": "Stripe",
            "config_schema": {
                "type": "object",
                "properties": {
                    "account_label": {"type": "string"},
                    "api_base": {"type": "string"},
                },
            },
            "secret_fields": ["api_key"],
            "supports_append": False,
        },
        {
            "id": "hubspot",
            "label": "HubSpot",
            "config_schema": {
                "type": "object",
                "properties": {
                    "account_label": {"type": "string"},
                    "api_base": {"type": "string"},
                },
            },
            "secret_fields": ["access_token"],
            "supports_append": False,
        },
        {
            "id": "csv",
            "label": "CSV",
            "config_schema": {
                "type": "object",
                "properties": {
                    "filename": {"type": "string"},
                    "stream": {"type": "string", "default": "csv.data"},
                },
            },
            "secret_fields": [],
            "supports_append": False,
        },
    ]


def connector_ids() -> set[str]:
    return {item["id"] for item in connectors()}


def pg_connect_source(config: dict, secret: dict):
    host = config["host"]
    if host_forbidden(host):
        raise PlaneError("SOURCE_HOST_FORBIDDEN", "host forbidden")
    return psycopg.connect(
        host=host,
        port=int(config.get("port") or 5432),
        dbname=config["database"],
        user=config["user"],
        password=secret.get("password", ""),
        sslmode=config.get("sslmode") or "disable",
        row_factory=dict_row,
    )


def stripe_fetch(config: dict, secret: dict, stream: str) -> list[dict]:
    api_base = config.get("api_base") or os.environ.get("STRIPE_API_BASE")
    if api_base:
        import httpx

        key = secret.get("api_key", "")
        response = httpx.get(
            f"{api_base.rstrip('/')}/v1/{stream}",
            headers={"Authorization": f"Bearer {key}"},
            timeout=30,
        )
        response.raise_for_status()
        payload = response.json()
        return payload.get("data", payload if isinstance(payload, list) else [])
    dsn = os.environ.get("RECETTE_DATABASE_URL")
    if not dsn:
        raise PlaneError("SOURCE_UNREACHABLE", "stripe source unavailable")
    with psycopg.connect(dsn, row_factory=dict_row) as conn:
        if stream == "customer":
            return list(conn.execute("SELECT * FROM stripe.customer").fetchall())
        if stream == "subscription_month":
            return list(conn.execute("SELECT * FROM stripe.subscription_month").fetchall())
    return []


def hubspot_fetch(config: dict, secret: dict, stream: str) -> list[dict]:
    api_base = config.get("api_base") or os.environ.get("HUBSPOT_API_BASE")
    if api_base:
        import httpx

        token = secret.get("access_token", "")
        response = httpx.get(
            f"{api_base.rstrip('/')}/crm/v3/objects/{stream}",
            headers={"Authorization": f"Bearer {token}"},
            timeout=30,
        )
        response.raise_for_status()
        payload = response.json()
        rows = payload.get("results", payload if isinstance(payload, list) else [])
        out = []
        for row in rows:
            props = row.get("properties") if isinstance(row, dict) else None
            if props:
                out.append({"id": row.get("id"), **props})
            else:
                out.append(row)
        return out
    dsn = os.environ.get("RECETTE_DATABASE_URL")
    if not dsn:
        raise PlaneError("SOURCE_UNREACHABLE", "hubspot source unavailable")
    with psycopg.connect(dsn, row_factory=dict_row) as conn:
        if stream == "companies":
            return list(conn.execute("SELECT * FROM hubspot.companies").fetchall())
        if stream == "contacts":
            exists = conn.execute(
                "SELECT 1 FROM information_schema.tables WHERE table_schema='hubspot' AND table_name='contacts'"
            ).fetchone()
            if exists:
                return list(conn.execute("SELECT * FROM hubspot.contacts").fetchall())
            return []
    return []


def test_connection(connector: str, config: dict, secret: dict) -> dict:
    from datetime import timezone

    started = datetime.now(timezone.utc)
    try:
        if connector == "postgres":
            with pg_connect_source(config, secret) as conn:
                conn.execute("SELECT 1")
        elif connector == "stripe":
            rows = stripe_fetch(config, secret, "subscription_month")
            _ = rows[:1]
        elif connector == "hubspot":
            rows = hubspot_fetch(config, secret, "companies")
            _ = rows[:1]
        elif connector == "csv":
            pass
        else:
            raise PlaneError("VALIDATION_FAILED", "unknown connector")
        ms = int((datetime.now(timezone.utc) - started).total_seconds() * 1000)
        return {"ok": True, "latency_ms": ms}
    except PlaneError:
        raise
    except Exception as exc:
        return {"ok": False, "code": "SOURCE_UNREACHABLE", "message": str(exc), "latency_ms": 0}


def discover(connector: str, config: dict, secret: dict) -> list[dict]:
    if connector == "postgres":
        schemas = config.get("schemas") or ["public"]
        with pg_connect_source(config, secret) as conn:
            tables = conn.execute(
                """
                SELECT table_schema, table_name
                FROM information_schema.tables
                WHERE table_schema = ANY(%s) AND table_type IN ('BASE TABLE','VIEW')
                ORDER BY 1,2
                """,
                (schemas,),
            ).fetchall()
            out = []
            for table in tables:
                cols = conn.execute(
                    """
                    SELECT column_name, data_type, is_nullable
                    FROM information_schema.columns
                    WHERE table_schema=%s AND table_name=%s
                    ORDER BY ordinal_position
                    """,
                    (table["table_schema"], table["table_name"]),
                ).fetchall()
                stream = f"{table['table_schema']}.{table['table_name']}"
                out.append(
                    {
                        "stream": stream,
                        "excluded": excluded(stream),
                        "suggested_selected": not excluded(stream),
                        "columns": [
                            {
                                "name": c["column_name"],
                                "type": c["data_type"],
                                "nullable": c["is_nullable"] == "YES",
                            }
                            for c in cols
                        ],
                    }
                )
            return out
    if connector == "stripe":
        streams = []
        for name in ["customer", "subscription_month"]:
            rows = stripe_fetch(config, secret, name)
            cols = sorted({k for row in rows[:1] for k in row.keys()}) if rows else ["id"]
            streams.append(
                {
                    "stream": name,
                    "excluded": False,
                    "suggested_selected": True,
                    "columns": [{"name": c, "type": "text", "nullable": True} for c in cols],
                }
            )
        return streams
    if connector == "hubspot":
        streams = []
        for name in ["companies", "contacts"]:
            rows = hubspot_fetch(config, secret, name)
            if name == "contacts" and not rows:
                continue
            cols = sorted({k for row in rows[:1] for k in row.keys()}) if rows else ["id"]
            streams.append(
                {
                    "stream": name,
                    "excluded": False,
                    "suggested_selected": name == "companies",
                    "columns": [{"name": c, "type": "text", "nullable": True} for c in cols],
                }
            )
        return streams
    if connector == "csv":
        upload_id = config.get("upload_id")
        filename = config.get("filename") or "data.csv"
        tenant = config.get("tenant_id")
        if not upload_id or not tenant:
            return []
        key = lake_key(tenant, "uploads", upload_id, filename)
        raw = storage.get_bytes(key).decode("utf-8")
        reader = csv.DictReader(io.StringIO(raw))
        columns = [{"name": name, "type": "text", "nullable": True} for name in (reader.fieldnames or [])]
        stream = config.get("stream") or "csv.data"
        return [{"stream": stream, "excluded": False, "suggested_selected": True, "columns": columns}]
    raise PlaneError("VALIDATION_FAILED", "unknown connector")


def extract_rows(connector: str, config: dict, secret: dict, stream: str, tenant: str) -> list[dict]:
    if connector == "postgres":
        schema, table = stream.split(".", 1)
        with pg_connect_source(config, secret) as conn:
            return list(conn.execute(f'SELECT * FROM "{schema}"."{table}"').fetchall())
    if connector == "stripe":
        return stripe_fetch(config, secret, stream)
    if connector == "hubspot":
        return hubspot_fetch(config, secret, stream)
    if connector == "csv":
        upload_id = config.get("upload_id")
        key = lake_key(tenant, "uploads", upload_id, config.get("filename", "data.csv"))
        raw = storage.get_bytes(key).decode("utf-8")
        return list(csv.DictReader(io.StringIO(raw)))
    raise PlaneError("VALIDATION_FAILED", "unknown connector")


def jsonable(value: object) -> object:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    return value
