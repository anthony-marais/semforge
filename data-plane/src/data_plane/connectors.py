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


def catalog_stream(
    stream: str,
    columns: list[dict],
    *,
    primary_key: list[str] | None = None,
    foreign_keys: list[dict] | None = None,
    selected: bool | None = None,
) -> dict:
    skip = excluded(stream)
    return {
        "stream": stream,
        "excluded": skip,
        "suggested_selected": (not skip) if selected is None else selected,
        "columns": columns,
        "primary_key": list(primary_key or []),
        "foreign_keys": list(foreign_keys or []),
    }


def _fk_row(column: str, ref_stream: str, ref_column: str) -> dict:
    return {"column": column, "ref_stream": ref_stream, "ref_column": ref_column}


def connectors() -> list[dict]:
    return [
        {
            "id": "postgres",
            "label": "PostgreSQL",
            "family": "database",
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
            "family": "saas",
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
            "family": "saas",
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
            "family": "file",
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
        {
            "id": "mysql",
            "label": "MySQL",
            "family": "database",
            "config_schema": {
                "type": "object",
                "required": ["host", "database", "user"],
                "properties": {
                    "host": {"type": "string"},
                    "port": {"type": "integer", "default": 3306},
                    "database": {"type": "string"},
                    "user": {"type": "string"},
                },
            },
            "secret_fields": ["password"],
            "supports_append": True,
        },
        {
            "id": "documents",
            "label": "Documents",
            "family": "document",
            "config_schema": {
                "type": "object",
                "properties": {
                    "filename": {"type": "string"},
                    "stream": {"type": "string", "default": "documents.body"},
                },
            },
            "secret_fields": [],
            "supports_append": False,
        },
        {
            "id": "sqlserver",
            "label": "SQL Server",
            "family": "database",
            "config_schema": {
                "type": "object",
                "required": ["host", "database", "user"],
                "properties": {
                    "host": {"type": "string"},
                    "port": {"type": "integer", "default": 1433},
                    "database": {"type": "string"},
                    "user": {"type": "string"},
                    "schemas": {"type": "array", "items": {"type": "string"}, "default": ["dbo"]},
                },
            },
            "secret_fields": ["password"],
            "supports_append": True,
        },
        {
            "id": "excel",
            "label": "Excel",
            "family": "file",
            "config_schema": {
                "type": "object",
                "properties": {
                    "filename": {"type": "string"},
                },
            },
            "secret_fields": [],
            "supports_append": False,
        },
        {
            "id": "parquet",
            "label": "Parquet",
            "family": "warehouse",
            "config_schema": {
                "type": "object",
                "properties": {
                    "filename": {"type": "string"},
                    "stream": {"type": "string", "default": "parquet.data"},
                },
            },
            "secret_fields": [],
            "supports_append": False,
        },
        {
            "id": "s3",
            "label": "S3",
            "family": "file",
            "config_schema": {
                "type": "object",
                "required": ["bucket"],
                "properties": {
                    "endpoint": {"type": "string"},
                    "region": {"type": "string", "default": "us-east-1"},
                    "bucket": {"type": "string"},
                    "prefix": {"type": "string"},
                },
            },
            "secret_fields": ["access_key", "secret_key"],
            "supports_append": False,
        },
        {
            "id": "jdbc",
            "label": "JDBC",
            "family": "generic",
            "config_schema": {
                "type": "object",
                "required": ["url", "user"],
                "properties": {
                    "url": {"type": "string"},
                    "user": {"type": "string"},
                    "schemas": {"type": "array", "items": {"type": "string"}},
                },
            },
            "secret_fields": ["password"],
            "supports_append": True,
        },
        {
            "id": "rest",
            "label": "REST",
            "family": "generic",
            "config_schema": {
                "type": "object",
                "required": ["base_url"],
                "properties": {
                    "base_url": {"type": "string"},
                    "openapi_url": {"type": "string"},
                    "streams": {"type": "string"},
                },
            },
            "secret_fields": ["token"],
            "supports_append": False,
        },
    ]


def connector_ids() -> set[str]:
    return {item["id"] for item in connectors()}


def _mysql_field(row: object, key: str, index: int) -> str:
    if isinstance(row, dict):
        if key in row:
            return str(row[key])
        upper = key.upper()
        if upper in row:
            return str(row[upper])
        lowered = {str(k).lower(): v for k, v in row.items()}
        return str(lowered[key])
    return str(row[index])  # type: ignore[index]


def mysql_connect_source(config: dict, secret: dict):
    host = config["host"]
    if host_forbidden(host):
        raise PlaneError("SOURCE_HOST_FORBIDDEN", "host forbidden")
    try:
        import pymysql
    except ImportError as exc:
        raise PlaneError("SOURCE_UNREACHABLE", "mysql driver missing") from exc
    return pymysql.connect(
        host=host,
        port=int(config.get("port") or 3306),
        user=config["user"],
        password=secret.get("password", ""),
        database=config["database"],
        cursorclass=pymysql.cursors.DictCursor,
    )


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


def sqlserver_connect_source(config: dict, secret: dict):
    host = config["host"]
    if host_forbidden(host):
        raise PlaneError("SOURCE_HOST_FORBIDDEN", "host forbidden")
    try:
        import pymssql
    except ImportError as exc:
        raise PlaneError("SOURCE_UNREACHABLE", "sqlserver driver missing") from exc
    return pymssql.connect(
        server=host,
        port=int(config.get("port") or 1433),
        user=config["user"],
        password=secret.get("password", ""),
        database=config["database"],
        as_dict=True,
    )


def parse_jdbc_url(url: str) -> dict:
    raw = (url or "").strip()
    if not raw.startswith("jdbc:"):
        raise PlaneError("VALIDATION_FAILED", "jdbc url must start with jdbc:")
    rest = raw[5:]
    if rest.startswith("postgresql://") or rest.startswith("postgres://"):
        parsed = rest.split("://", 1)[1]
        hostport, _, database = parsed.partition("/")
        host, _, port = hostport.partition(":")
        return {
            "driver": "postgres",
            "host": host,
            "port": int(port or 5432),
            "database": database.split("?")[0],
        }
    if rest.startswith("mysql://"):
        parsed = rest.split("://", 1)[1]
        hostport, _, database = parsed.partition("/")
        host, _, port = hostport.partition(":")
        return {
            "driver": "mysql",
            "host": host,
            "port": int(port or 3306),
            "database": database.split("?")[0],
        }
    if rest.startswith("sqlserver://"):
        parsed = rest.split("://", 1)[1]
        hostport, _, tail = parsed.partition(";")
        host, _, port = hostport.partition(":")
        database = ""
        for part in tail.split(";"):
            if part.lower().startswith("databasename="):
                database = part.split("=", 1)[1]
        return {
            "driver": "sqlserver",
            "host": host,
            "port": int(port or 1433),
            "database": database,
        }
    raise PlaneError("VALIDATION_FAILED", "jdbc driver must be postgresql, mysql, or sqlserver")


def jdbc_target(config: dict) -> tuple[str, dict]:
    parsed = parse_jdbc_url(str(config.get("url") or ""))
    target = {
        "host": parsed["host"],
        "port": parsed["port"],
        "database": parsed["database"],
        "user": config["user"],
        "schemas": config.get("schemas"),
    }
    return parsed["driver"], target


def _upload_bytes(config: dict) -> bytes:
    tenant = config.get("tenant_id")
    upload_id = config.get("upload_id")
    filename = config.get("filename") or "upload.bin"
    if not tenant or not upload_id:
        raise PlaneError("VALIDATION_FAILED", "upload missing")
    return storage.get_bytes(lake_key(tenant, "uploads", upload_id, filename))


def _columns_from_rows(rows: list[dict]) -> list[dict]:
    names = list(rows[0].keys()) if rows else []
    return [{"name": name, "type": "text", "nullable": True} for name in names]


def excel_discover(config: dict) -> list[dict]:
    try:
        from openpyxl import load_workbook
    except ImportError as exc:
        raise PlaneError("SOURCE_UNREACHABLE", "excel reader missing") from exc
    workbook = load_workbook(io.BytesIO(_upload_bytes(config)), read_only=True, data_only=True)
    out = []
    for sheet in workbook.worksheets:
        rows = sheet.iter_rows(values_only=True)
        header = next(rows, None) or ()
        columns = [
            {"name": str(name), "type": "text", "nullable": True}
            for name in header
            if name is not None and str(name).strip()
        ]
        stream = f"excel.{sheet.title}"
        out.append(
            {
                "stream": stream,
                "excluded": excluded(stream),
                "suggested_selected": not excluded(stream),
                "columns": columns,
            }
        )
    workbook.close()
    return out


def excel_extract(config: dict, stream: str) -> list[dict]:
    from openpyxl import load_workbook

    sheet_name = stream.split(".", 1)[1] if stream.startswith("excel.") else stream
    workbook = load_workbook(io.BytesIO(_upload_bytes(config)), read_only=True, data_only=True)
    if sheet_name not in workbook.sheetnames:
        workbook.close()
        raise PlaneError("NOT_FOUND", "sheet not found")
    sheet = workbook[sheet_name]
    rows_iter = sheet.iter_rows(values_only=True)
    header = [str(name) for name in (next(rows_iter, None) or ()) if name is not None]
    out = []
    for values in rows_iter:
        row = {}
        for index, name in enumerate(header):
            row[name] = values[index] if index < len(values) else None
        out.append(row)
    workbook.close()
    return out


def parquet_rows(raw: bytes) -> list[dict]:
    import pyarrow.parquet as pq

    table = pq.read_table(io.BytesIO(raw))
    return table.to_pylist()


def parquet_discover(config: dict) -> list[dict]:
    rows = parquet_rows(_upload_bytes(config))
    stream = config.get("stream") or "parquet.data"
    return [
        {
            "stream": stream,
            "excluded": False,
            "suggested_selected": True,
            "columns": _columns_from_rows(rows) or [{"name": "value", "type": "text", "nullable": True}],
        }
    ]


def s3_client(config: dict, secret: dict):
    import boto3

    endpoint = config.get("endpoint") or None
    if endpoint:
        from urllib.parse import urlparse

        host = urlparse(endpoint).hostname or ""
        if host and host_forbidden(host):
            raise PlaneError("SOURCE_HOST_FORBIDDEN", "host forbidden")
    from botocore.client import Config

    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        region_name=config.get("region") or "us-east-1",
        aws_access_key_id=secret.get("access_key") or "",
        aws_secret_access_key=secret.get("secret_key") or "",
        config=Config(s3={"addressing_style": "path"}),
    )


def s3_keys(config: dict, secret: dict) -> list[str]:
    client = s3_client(config, secret)
    prefix = config.get("prefix") or ""
    keys: list[str] = []
    token = None
    while True:
        kwargs = {"Bucket": config["bucket"], "Prefix": prefix}
        if token:
            kwargs["ContinuationToken"] = token
        listed = client.list_objects_v2(**kwargs)
        for item in listed.get("Contents") or []:
            key = item["Key"]
            lowered = key.lower()
            if lowered.endswith((".csv", ".xlsx", ".parquet")):
                keys.append(key)
        if not listed.get("IsTruncated"):
            break
        token = listed.get("NextContinuationToken")
    return keys


def s3_object_rows(config: dict, secret: dict, key: str) -> list[dict]:
    raw = s3_client(config, secret).get_object(Bucket=config["bucket"], Key=key)["Body"].read()
    lowered = key.lower()
    if lowered.endswith(".csv"):
        return list(csv.DictReader(io.StringIO(raw.decode("utf-8"))))
    if lowered.endswith(".xlsx"):
        from openpyxl import load_workbook

        workbook = load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
        sheet = workbook.worksheets[0]
        rows_iter = sheet.iter_rows(values_only=True)
        header = [str(name) for name in (next(rows_iter, None) or ()) if name is not None]
        out = []
        for values in rows_iter:
            row = {name: values[index] if index < len(values) else None for index, name in enumerate(header)}
            out.append(row)
        workbook.close()
        return out
    if lowered.endswith(".parquet"):
        return parquet_rows(raw)
    raise PlaneError("VALIDATION_FAILED", "unsupported s3 object")


def rest_host(config: dict) -> str:
    from urllib.parse import urlparse

    base = str(config.get("base_url") or "")
    host = urlparse(base).hostname or ""
    if not host:
        raise PlaneError("VALIDATION_FAILED", "rest base_url required")
    if host_forbidden(host):
        raise PlaneError("SOURCE_HOST_FORBIDDEN", "host forbidden")
    return base.rstrip("/")


def rest_headers(secret: dict) -> dict:
    token = secret.get("token") or ""
    if not token:
        return {}
    return {"Authorization": f"Bearer {token}"}


def rest_declared_streams(config: dict) -> list[dict]:
    raw = config.get("streams")
    if not raw:
        return []
    if isinstance(raw, list):
        return raw
    import json

    parsed = json.loads(raw) if isinstance(raw, str) else []
    return parsed if isinstance(parsed, list) else []


def rest_pointer(payload: object, pointer: str | None) -> list[dict]:
    current = payload
    if pointer:
        for part in pointer.strip("/").split("/"):
            if not part:
                continue
            if isinstance(current, dict):
                current = current.get(part)
            else:
                current = None
                break
    if isinstance(current, list):
        return [row if isinstance(row, dict) else {"value": row} for row in current]
    if isinstance(current, dict):
        return [current]
    return []


def rest_fetch(config: dict, secret: dict, stream: str) -> list[dict]:
    import httpx

    base = rest_host(config)
    declared = {item.get("stream"): item for item in rest_declared_streams(config)}
    spec = declared.get(stream) or {"path": stream, "pointer": None}
    path = str(spec.get("path") or stream)
    url = path if path.startswith("http") else f"{base}/{path.lstrip('/')}"
    response = httpx.get(url, headers=rest_headers(secret), timeout=30)
    response.raise_for_status()
    return rest_pointer(response.json(), spec.get("pointer"))


def rest_discover(config: dict, secret: dict) -> list[dict]:
    declared = rest_declared_streams(config)
    if not declared:
        import httpx

        openapi = config.get("openapi_url") or f"{rest_host(config)}/openapi.json"
        response = httpx.get(openapi, headers=rest_headers(secret), timeout=30)
        response.raise_for_status()
        paths = (response.json() or {}).get("paths") or {}
        declared = []
        for path, methods in paths.items():
            if not isinstance(methods, dict) or "get" not in methods:
                continue
            declared.append({"stream": path.strip("/").replace("/", ".") or "root", "path": path, "pointer": None})
    out = []
    for item in declared:
        stream = str(item.get("stream") or item.get("path") or "rest.data")
        rows = rest_fetch({**config, "streams": declared}, secret, stream)
        out.append(
            {
                "stream": stream,
                "excluded": False,
                "suggested_selected": True,
                "columns": _columns_from_rows(rows) or [{"name": "id", "type": "text", "nullable": True}],
            }
        )
    return out


def sqlserver_discover(config: dict, secret: dict) -> list[dict]:
    schemas = config.get("schemas") or ["dbo"]
    with sqlserver_connect_source(config, secret) as conn:
        with conn.cursor() as cur:
            placeholders = ",".join(["%s"] * len(schemas))
            cur.execute(
                f"""
                SELECT table_schema, table_name
                FROM information_schema.tables
                WHERE table_schema IN ({placeholders}) AND table_type IN ('BASE TABLE','VIEW')
                ORDER BY 1,2
                """,
                tuple(schemas),
            )
            tables = cur.fetchall()
            placeholders = ",".join(["%s"] * len(schemas))
            cur.execute(
                f"""
                SELECT tc.table_schema, tc.table_name, kcu.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu
                  ON tc.constraint_name = kcu.constraint_name
                 AND tc.table_schema = kcu.table_schema
                WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema IN ({placeholders})
                """,
                tuple(schemas),
            )
            pk_rows = cur.fetchall()
            cur.execute(
                f"""
                SELECT
                  tc.table_schema, tc.table_name, kcu.column_name,
                  ccu.table_schema AS foreign_schema,
                  ccu.table_name AS foreign_table,
                  ccu.column_name AS foreign_column
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu
                  ON tc.constraint_name = kcu.constraint_name
                 AND tc.table_schema = kcu.table_schema
                JOIN information_schema.constraint_column_usage ccu
                  ON ccu.constraint_name = tc.constraint_name
                 AND ccu.table_schema = tc.table_schema
                WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema IN ({placeholders})
                """,
                tuple(schemas),
            )
            fk_rows = cur.fetchall()
            primary: dict[str, list[str]] = {}
            for row in pk_rows:
                schema = row["table_schema"] if isinstance(row, dict) else row[0]
                name = row["table_name"] if isinstance(row, dict) else row[1]
                column = row["column_name"] if isinstance(row, dict) else row[2]
                primary.setdefault(f"{schema}.{name}", []).append(column)
            foreign: dict[str, list[dict]] = {}
            for row in fk_rows:
                schema = row["table_schema"] if isinstance(row, dict) else row[0]
                name = row["table_name"] if isinstance(row, dict) else row[1]
                column = row["column_name"] if isinstance(row, dict) else row[2]
                foreign_schema = row["foreign_schema"] if isinstance(row, dict) else row[3]
                foreign_table = row["foreign_table"] if isinstance(row, dict) else row[4]
                foreign_column = row["foreign_column"] if isinstance(row, dict) else row[5]
                foreign.setdefault(f"{schema}.{name}", []).append(
                    _fk_row(column, f"{foreign_schema}.{foreign_table}", foreign_column)
                )
            out = []
            for table in tables:
                schema = table["table_schema"] if isinstance(table, dict) else table[0]
                name = table["table_name"] if isinstance(table, dict) else table[1]
                cur.execute(
                    """
                    SELECT column_name, data_type, is_nullable
                    FROM information_schema.columns
                    WHERE table_schema=%s AND table_name=%s
                    ORDER BY ordinal_position
                    """,
                    (schema, name),
                )
                cols = cur.fetchall()
                stream = f"{schema}.{name}"
                out.append(
                    catalog_stream(
                        stream,
                        [
                            {
                                "name": (c["column_name"] if isinstance(c, dict) else c[0]),
                                "type": (c["data_type"] if isinstance(c, dict) else c[1]),
                                "nullable": (c["is_nullable"] if isinstance(c, dict) else c[2]) == "YES",
                            }
                            for c in cols
                        ],
                        primary_key=primary.get(stream) or [],
                        foreign_keys=foreign.get(stream) or [],
                    )
                )
            return out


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
    if os.environ.get("DATA_PLANE_PLACEMENT", "atelier") != "atelier":
        raise PlaneError("SOURCE_UNREACHABLE", "stripe api_base required")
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
    if os.environ.get("DATA_PLANE_PLACEMENT", "atelier") != "atelier":
        raise PlaneError("SOURCE_UNREACHABLE", "hubspot api_base required")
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
        elif connector == "documents":
            pass
        elif connector == "mysql":
            with mysql_connect_source(config, secret) as conn:
                conn.cursor().execute("SELECT 1")
        elif connector == "sqlserver":
            with sqlserver_connect_source(config, secret) as conn:
                conn.cursor().execute("SELECT 1")
        elif connector == "excel":
            _ = excel_discover(config)
        elif connector == "parquet":
            _ = parquet_discover(config)
        elif connector == "s3":
            s3_client(config, secret).list_objects_v2(Bucket=config["bucket"], Prefix=config.get("prefix") or "", MaxKeys=1)
        elif connector == "jdbc":
            driver, target = jdbc_target(config)
            nested = test_connection(driver, target, secret)
            if not nested.get("ok"):
                return nested
        elif connector == "rest":
            rest_host(config)
            _ = rest_discover(config, secret)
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
            pk_rows = conn.execute(
                """
                SELECT tc.table_schema, tc.table_name, kcu.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu
                  ON tc.constraint_name = kcu.constraint_name
                 AND tc.table_schema = kcu.table_schema
                WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema = ANY(%s)
                ORDER BY tc.table_schema, tc.table_name, kcu.ordinal_position
                """,
                (schemas,),
            ).fetchall()
            fk_rows = conn.execute(
                """
                SELECT
                  tc.table_schema, tc.table_name, kcu.column_name,
                  ccu.table_schema AS foreign_schema,
                  ccu.table_name AS foreign_table,
                  ccu.column_name AS foreign_column
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu
                  ON tc.constraint_name = kcu.constraint_name
                 AND tc.table_schema = kcu.table_schema
                JOIN information_schema.constraint_column_usage ccu
                  ON ccu.constraint_name = tc.constraint_name
                 AND ccu.table_schema = tc.table_schema
                WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = ANY(%s)
                """,
                (schemas,),
            ).fetchall()
            primary: dict[str, list[str]] = {}
            for row in pk_rows:
                stream = f"{row['table_schema']}.{row['table_name']}"
                primary.setdefault(stream, []).append(row["column_name"])
            foreign: dict[str, list[dict]] = {}
            for row in fk_rows:
                stream = f"{row['table_schema']}.{row['table_name']}"
                foreign.setdefault(stream, []).append(
                    _fk_row(
                        row["column_name"],
                        f"{row['foreign_schema']}.{row['foreign_table']}",
                        row["foreign_column"],
                    )
                )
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
                    catalog_stream(
                        stream,
                        [
                            {
                                "name": c["column_name"],
                                "type": c["data_type"],
                                "nullable": c["is_nullable"] == "YES",
                            }
                            for c in cols
                        ],
                        primary_key=primary.get(stream) or [],
                        foreign_keys=foreign.get(stream) or [],
                    )
                )
            return out
    if connector == "stripe":
        streams = []
        for name in ["customer", "subscription_month"]:
            rows = stripe_fetch(config, secret, name)
            cols = sorted({k for row in rows[:1] for k in row.keys()}) if rows else ["id"]
            streams.append(
                catalog_stream(
                    name,
                    [{"name": c, "type": "text", "nullable": True} for c in cols],
                    selected=True,
                )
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
                catalog_stream(
                    name,
                    [{"name": c, "type": "text", "nullable": True} for c in cols],
                    selected=name == "companies",
                )
            )
        return streams
    if connector == "mysql":
        with mysql_connect_source(config, secret) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT table_name
                    FROM information_schema.tables
                    WHERE table_schema=%s AND table_type='BASE TABLE'
                    ORDER BY table_name
                    """,
                    (config["database"],),
                )
                tables = cur.fetchall()
                cur.execute(
                    """
                    SELECT table_name, column_name
                    FROM information_schema.key_column_usage
                    WHERE table_schema=%s AND constraint_name='PRIMARY'
                    ORDER BY table_name, ordinal_position
                    """,
                    (config["database"],),
                )
                pk_rows = cur.fetchall()
                cur.execute(
                    """
                    SELECT table_name, column_name, referenced_table_name, referenced_column_name
                    FROM information_schema.key_column_usage
                    WHERE table_schema=%s AND referenced_table_name IS NOT NULL
                    """,
                    (config["database"],),
                )
                fk_rows = cur.fetchall()
                primary: dict[str, list[str]] = {}
                for row in pk_rows:
                    table_name = _mysql_field(row, "table_name", 0)
                    primary.setdefault(table_name, []).append(_mysql_field(row, "column_name", 1))
                foreign: dict[str, list[dict]] = {}
                for row in fk_rows:
                    table_name = _mysql_field(row, "table_name", 0)
                    foreign.setdefault(table_name, []).append(
                        _fk_row(
                            _mysql_field(row, "column_name", 1),
                            f"{config['database']}.{_mysql_field(row, 'referenced_table_name', 2)}",
                            _mysql_field(row, "referenced_column_name", 3),
                        )
                    )
                out = []
                for table in tables:
                    name = _mysql_field(table, "table_name", 0)
                    cur.execute(
                        """
                        SELECT column_name, data_type, is_nullable
                        FROM information_schema.columns
                        WHERE table_schema=%s AND table_name=%s
                        ORDER BY ordinal_position
                        """,
                        (config["database"], name),
                    )
                    cols = cur.fetchall()
                    stream = f"{config['database']}.{name}"
                    out.append(
                        catalog_stream(
                            stream,
                            [
                                {
                                    "name": _mysql_field(c, "column_name", 0),
                                    "type": _mysql_field(c, "data_type", 1),
                                    "nullable": _mysql_field(c, "is_nullable", 2) == "YES",
                                }
                                for c in cols
                            ],
                            primary_key=primary.get(name) or [],
                            foreign_keys=foreign.get(name) or [],
                        )
                    )
                return out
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
        return [catalog_stream(stream, columns, selected=True)]
    if connector == "documents":
        stream = config.get("stream") or "documents.body"
        return [
            catalog_stream(
                stream,
                [
                    {"name": "filename", "type": "text", "nullable": False},
                    {"name": "text", "type": "text", "nullable": False},
                ],
                selected=True,
            )
        ]
    if connector == "sqlserver":
        return sqlserver_discover(config, secret)
    if connector == "excel":
        return excel_discover(config)
    if connector == "parquet":
        return parquet_discover(config)
    if connector == "s3":
        out = []
        for key in s3_keys(config, secret):
            rows = s3_object_rows(config, secret, key)
            stream = f"s3.{key.replace('/', '.')}"
            out.append(
                {
                    "stream": stream,
                    "excluded": excluded(stream),
                    "suggested_selected": not excluded(stream),
                    "columns": _columns_from_rows(rows) or [{"name": "value", "type": "text", "nullable": True}],
                }
            )
        return out
    if connector == "jdbc":
        driver, target = jdbc_target(config)
        return discover(driver, target, secret)
    if connector == "rest":
        return rest_discover(config, secret)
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
    if connector == "mysql":
        _database, table = stream.split(".", 1)
        with mysql_connect_source(config, secret) as conn:
            with conn.cursor() as cur:
                cur.execute(f"SELECT * FROM `{table}`")
                return list(cur.fetchall())
    if connector == "csv":
        upload_id = config.get("upload_id")
        key = lake_key(tenant, "uploads", upload_id, config.get("filename", "data.csv"))
        raw = storage.get_bytes(key).decode("utf-8")
        return list(csv.DictReader(io.StringIO(raw)))
    if connector == "documents":
        from data_plane.rag import extract_document_text

        upload_id = config.get("upload_id")
        filename = config.get("filename") or "document.txt"
        key = lake_key(tenant, "uploads", upload_id, filename)
        raw = storage.get_bytes(key)
        return [{"filename": filename, "text": extract_document_text(filename, raw)}]
    if connector == "sqlserver":
        schema, table = stream.split(".", 1)
        with sqlserver_connect_source(config, secret) as conn:
            with conn.cursor() as cur:
                cur.execute(f"SELECT * FROM [{schema}].[{table}]")
                return list(cur.fetchall())
    if connector == "excel":
        config = {**config, "tenant_id": tenant}
        return excel_extract(config, stream)
    if connector == "parquet":
        config = {**config, "tenant_id": tenant}
        return parquet_rows(_upload_bytes(config))
    if connector == "s3":
        key = stream[3:].replace(".", "/") if stream.startswith("s3.") else stream
        # stream uses dots; recover original key from discover listing
        for candidate in s3_keys(config, secret):
            if f"s3.{candidate.replace('/', '.')}" == stream:
                return s3_object_rows(config, secret, candidate)
        return s3_object_rows(config, secret, key)
    if connector == "jdbc":
        driver, target = jdbc_target(config)
        return extract_rows(driver, target, secret, stream, tenant)
    if connector == "rest":
        return rest_fetch(config, secret, stream)
    raise PlaneError("VALIDATION_FAILED", "unknown connector")


def jsonable(value: object) -> object:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    return value
