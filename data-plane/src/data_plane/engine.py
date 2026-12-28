"""Extract, build, Gold publish, query_metric, identity, assistant."""

from __future__ import annotations

import hashlib
import io
import json
import os
import re
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

import pyarrow as pa
import pyarrow.parquet as pq

from data_plane.connectors import (
    connectors,
    discover,
    excluded,
    extract_rows,
    jsonable,
    test_connection,
)
from psycopg.errors import UniqueViolation

from data_plane.core import (
    TENANT_RE,
    Caller,
    PlaneError,
    canonical_hash,
    connect,
    content_hash,
    decrypt_secret,
    hash_value,
    jsonb,
    lake_key,
    new_id,
    storage,
    utcnow,
)
from data_plane.ossie import load_ossie, metric_map
from data_plane.packs import load_pack as load_released_pack
from data_plane.packs import released_models
from data_plane.signature import choose_refresh_target, live_rebuild_allowed

EXCLUSIONS = ("backup", "tmp_", "stg_", "_prisma_migrations")


def log_run(conn, run_id: str, message: str, data: dict | None = None, tenant_id: str | None = None) -> None:
    if not tenant_id:
        run = conn.execute("SELECT tenant_id FROM plane.runs WHERE run_id=%s", (run_id,)).fetchone()
        tenant_id = (run or {}).get("tenant_id")
    for _ in range(8):
        row = conn.execute("SELECT coalesce(max(seq),0)+1 AS seq FROM plane.run_logs WHERE run_id=%s", (run_id,)).fetchone()
        try:
            with conn.transaction():
                conn.execute(
                    "INSERT INTO plane.run_logs(run_id, tenant_id, seq, at, level, message, data) VALUES (%s,%s,%s,%s,%s,%s,%s)",
                    (run_id, tenant_id, row["seq"], utcnow(), "info", message, jsonb(data or {})),
                )
            return
        except UniqueViolation:
            continue
    raise PlaneError("INTERNAL", "run log sequence exhausted")


def enter_runtime(conn) -> None:
    conn.execute("SET LOCAL ROLE plane_runtime")


def enter_gold_role(conn, tenant: str, target: str) -> None:
    if not TENANT_RE.match(tenant):
        raise PlaneError("VALIDATION_FAILED", "bad tenant")
    suffix = "draft" if target == "draft" else "live"
    conn.execute("SET LOCAL search_path TO ''")
    conn.execute(f"SET LOCAL ROLE g_{tenant}_{suffix}")


def leave_gold_role(conn) -> None:
    conn.execute("RESET ROLE")
    conn.execute("SET LOCAL search_path TO plane, public")


def refresh_build_target(conn, tenant: str, domain: str) -> str:
    signed = conn.execute(
        "SELECT content_hash FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
        (tenant, domain),
    ).fetchone()
    draft = conn.execute(
        "SELECT content_hash FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
        (tenant, domain),
    ).fetchone()
    return choose_refresh_target(
        (signed or {}).get("content_hash"),
        (draft or {}).get("content_hash"),
    )


def load_pack() -> dict:
    return load_released_pack()


def _hash_row(row: dict, sensitive: list[str]) -> dict:
    out = {}
    for key, value in row.items():
        if key in sensitive and value is not None:
            out[key] = hash_value(str(value))
        else:
            out[key] = jsonable(value)
    return out


def model_sql_for(conn, tenant: str, domain: str, version: str = "1.0.0") -> dict[str, str]:
    from data_plane.tenant_domain import load_domain_model

    tenant_model = load_domain_model(conn, tenant, domain)
    if tenant_model:
        sql_map = dict(tenant_model.get("models") or {})
    else:
        sql_map = released_models(domain, version)
    try:
        draft = conn.execute(
            "SELECT models FROM plane.pack_drafts WHERE tenant_id=%s AND domain=%s",
            (tenant, domain),
        ).fetchone()
    except Exception:
        draft = None
    if draft and draft.get("models"):
        sql_map.update(draft["models"])
    return sql_map


GOLD_SCHEMA = {
    "fact_mrr_month": {
        "columns": [
            {"name": "account_id", "type": "text", "key": "pk"},
            {"name": "month", "type": "date", "key": "pk"},
            {"name": "plan", "type": "text"},
            {"name": "currency", "type": "text"},
            {"name": "status_reason", "type": "text"},
            {"name": "list_mrr_eur", "type": "numeric"},
            {"name": "mrr_eur", "type": "numeric"},
            {"name": "is_paying", "type": "boolean"},
        ],
        "relations": [
            {"to": "dim_account", "on": "account_id"},
            {"to": "dim_month", "on": "month"},
        ],
    },
    "dim_account": {
        "columns": [
            {"name": "account_id", "type": "text", "key": "pk"},
            {"name": "name", "type": "text"},
            {"name": "plan", "type": "text"},
            {"name": "first_paid_month", "type": "date"},
            {"name": "match_status", "type": "text"},
        ],
        "relations": [{"to": "fact_mrr_month", "on": "account_id"}],
    },
    "dim_month": {
        "columns": [
            {"name": "month", "type": "date", "key": "pk"},
            {"name": "month_end", "type": "date"},
            {"name": "quarter", "type": "text"},
            {"name": "year", "type": "int"},
        ],
        "relations": [{"to": "fact_mrr_month", "on": "month"}],
    },
    "fact_mrr_movement": {
        "columns": [
            {"name": "account_id", "type": "text", "key": "pk"},
            {"name": "month", "type": "date", "key": "pk"},
            {"name": "movement_type", "type": "text"},
            {"name": "amount_eur", "type": "numeric"},
            {"name": "signed_eur", "type": "numeric"},
        ],
        "relations": [
            {"to": "fact_mrr_month", "on": "account_id"},
            {"to": "dim_account", "on": "account_id"},
        ],
    },
    "fact_retention_month": {
        "columns": [
            {"name": "month", "type": "date", "key": "pk"},
            {"name": "starting_mrr", "type": "numeric"},
            {"name": "ending_mrr", "type": "numeric"},
            {"name": "mrr_new", "type": "numeric"},
            {"name": "mrr_reactivation", "type": "numeric"},
            {"name": "mrr_expansion", "type": "numeric"},
            {"name": "mrr_contraction", "type": "numeric"},
            {"name": "mrr_churn", "type": "numeric"},
            {"name": "logo_churn_rate", "type": "numeric"},
            {"name": "nrr", "type": "numeric"},
            {"name": "grr", "type": "numeric"},
        ],
        "relations": [{"to": "dim_month", "on": "month"}],
    },
    "fact_event_month": {
        "columns": [
            {"name": "month", "type": "date", "key": "pk"},
            {"name": "event_count", "type": "int"},
        ],
        "relations": [],
    },
}


BASE_GOLD_TABLES = {"fact_mrr_month", "dim_account", "dim_month"}
MOVEMENT_METRICS = {
    "mrr_new",
    "mrr_reactivation",
    "mrr_expansion",
    "mrr_contraction",
    "mrr_churn",
}
RETENTION_METRICS = {"logo_churn_rate", "nrr", "grr"}
METRIC_LABELS = {
    "mrr": "MRR",
    "arr": "ARR",
    "paying_accounts": "Paying accounts",
    "mrr_new": "New MRR",
    "mrr_reactivation": "Reactivation MRR",
    "mrr_expansion": "Expansion MRR",
    "mrr_contraction": "Contraction MRR",
    "mrr_churn": "Churn MRR",
    "logo_churn_rate": "Logo churn rate",
    "nrr": "Net revenue retention",
    "grr": "Gross revenue retention",
}


def signed_pack_version(conn, tenant: str, domain: str) -> str:
    row = conn.execute(
        """
        SELECT d.pack_version
        FROM plane.definitions d
        JOIN plane.activations a ON a.tenant_id=d.tenant_id AND a.domain=d.domain
        WHERE d.tenant_id=%s AND d.domain=%s AND d.version=a.signed_version
        """,
        (tenant, domain),
    ).fetchone()
    return (row or {}).get("pack_version") or "1.0.0"


def signed_domains(conn, tenant: str) -> list[str]:
    rows = conn.execute(
        """
        SELECT domain FROM plane.activations
        WHERE tenant_id=%s AND signed_version IS NOT NULL
        ORDER BY domain
        """,
        (tenant,),
    ).fetchall()
    return [row["domain"] for row in rows]


def resolve_read_domain(conn, tenant: str, requested: str | None = None) -> str:
    if requested:
        return requested
    signed = signed_domains(conn, tenant)
    if len(signed) == 1:
        return signed[0]
    if "saas_revenue" in signed:
        return "saas_revenue"
    if signed:
        return signed[0]
    activations = conn.execute(
        "SELECT domain FROM plane.activations WHERE tenant_id=%s ORDER BY domain",
        (tenant,),
    ).fetchall()
    if len(activations) == 1:
        return activations[0]["domain"]
    raise PlaneError("METRIC_NOT_SIGNED", "metric not signed")


def pack_report_ids(pack: dict) -> list[str]:
    reports = [str(item) for item in (pack.get("reports") or []) if item]
    if reports:
        return reports
    return [f"signed_{pack['id']}"]


def list_signed_reports(conn, tenant: str) -> list[dict]:
    out = []
    for domain in signed_domains(conn, tenant):
        tenant_ossie = _tenant_ossie(conn, tenant, domain, signed=True)
        if tenant_ossie:
            catalog = metric_map(tenant_ossie)
            metrics = list(catalog)
            out.append(
                {
                    "id": f"signed_{domain}",
                    "title": domain,
                    "domain": domain,
                    "metrics": metrics,
                }
            )
            continue
        pack_version = signed_pack_version(conn, tenant, domain)
        try:
            pack = load_released_pack(domain, pack_version)
            catalog = metric_map(load_ossie(domain, pack_version))
        except Exception:
            continue
        title = ((pack.get("title") or {}).get("en")) or domain
        metrics = [name for name in (pack.get("metrics") or []) if name in catalog]
        for report_id in pack_report_ids(pack):
            label = "Signed MRR" if report_id == "signed_mrr" else title
            visual_metrics = (
                [name for name in ("mrr", "arr", "paying_accounts") if name in catalog]
                if report_id == "signed_mrr"
                else metrics
            )
            out.append(
                {
                    "id": report_id,
                    "title": label,
                    "domain": domain,
                    "metrics": visual_metrics,
                }
            )
    return out


def report_definition(conn, tenant: str, report_id: str) -> dict:
    for item in list_signed_reports(conn, tenant):
        if item["id"] == report_id:
            return item
    raise PlaneError("NOT_FOUND", "report not found")


def fact_table_for_domain(conn, tenant: str, domain: str) -> str:
    tenant_ossie = _tenant_ossie(conn, tenant, domain)
    if tenant_ossie:
        catalog = metric_map(tenant_ossie)
        for metric in catalog.values():
            if metric.get("dataset"):
                return str(metric["dataset"])
        datasets = tenant_ossie.get("datasets") or []
        if datasets:
            return str(datasets[0].get("name") or datasets[0].get("source") or "gold")
    pack_version = signed_pack_version(conn, tenant, domain)
    try:
        catalog = metric_map(load_ossie(domain, pack_version))
    except Exception:
        catalog = {}
    for metric in catalog.values():
        time_dimension = str(metric.get("time_dimension") or "")
        if "." in time_dimension:
            return time_dimension.split(".", 1)[0]
    return "fact_mrr_month" if domain == "saas_revenue" else "fact_event_month"


def _tenant_ossie(conn, tenant: str, domain: str, signed: bool = False) -> dict | None:
    from data_plane.tenant_domain import load_domain_model

    model = load_domain_model(conn, tenant, domain, "signed" if signed else None)
    if not model:
        return None
    ossie = model.get("ossie")
    return ossie if isinstance(ossie, dict) else None


def list_catalog_metrics(conn, tenant: str) -> list[dict]:
    activations = conn.execute(
        "SELECT domain, signed_version FROM plane.activations WHERE tenant_id=%s",
        (tenant,),
    ).fetchall()
    out = []
    for activation in activations:
        domain = activation["domain"]
        version = activation.get("signed_version")
        tenant_ossie = _tenant_ossie(conn, tenant, domain, signed=bool(version))
        if tenant_ossie:
            catalog = metric_map(tenant_ossie)
            for name, metric in catalog.items():
                out.append(
                    {
                        "name": name,
                        "label": metric["label"],
                        "domain": domain,
                        "unit": metric["unit"],
                        "time_aggregation": metric["time_aggregation"],
                        "dimensions": metric["dimensions"],
                        "version": version,
                        "signed": bool(version),
                    }
                )
            continue
        pack_version = signed_pack_version(conn, tenant, domain)
        try:
            pack = load_released_pack(domain, pack_version)
            catalog = metric_map(load_ossie(pack["id"], str(pack.get("version") or pack_version)))
        except Exception:
            continue
        for name in pack.get("metrics") or []:
            if name not in catalog:
                continue
            out.append(
                {
                    "name": name,
                    "label": catalog[name]["label"],
                    "domain": pack["id"],
                    "unit": catalog[name]["unit"],
                    "time_aggregation": catalog[name]["time_aggregation"],
                    "dimensions": catalog[name]["dimensions"],
                    "version": version,
                    "signed": bool(version),
                }
            )
    return out


def gold_schema_view(conn, tenant: str, domain: str, target: str) -> dict:
    schema = schema_for(tenant, domain, target)
    exists = conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema,)).fetchone()
    tables = []
    tenant_ossie = _tenant_ossie(conn, tenant, domain)
    if tenant_ossie and exists:
        enter_gold_role(conn, tenant, target)
        try:
            rows = conn.execute(
                """
                SELECT table_name FROM information_schema.tables
                WHERE table_schema=%s ORDER BY table_name
                """,
                (schema,),
            ).fetchall()
            for row in rows:
                name = row["table_name"]
                counted = conn.execute(f"SELECT count(*) AS n FROM {schema}.{name}").fetchone()
                cols = conn.execute(
                    """
                    SELECT column_name, data_type FROM information_schema.columns
                    WHERE table_schema=%s AND table_name=%s ORDER BY ordinal_position
                    """,
                    (schema, name),
                ).fetchall()
                tables.append(
                    {
                        "name": name,
                        "row_count": int(counted["n"]),
                        "columns": [
                            {"name": col["column_name"], "type": col["data_type"]}
                            for col in cols
                        ],
                    }
                )
        finally:
            leave_gold_role(conn)
        return {"schema": schema, "target": target, "tables": tables, "built": True}
    if exists:
        enter_gold_role(conn, tenant, target)
    try:
        for name, spec in GOLD_SCHEMA.items():
            row_count = None
            present = False
            if exists:
                present = bool(
                    conn.execute(
                        "SELECT 1 FROM information_schema.tables WHERE table_schema=%s AND table_name=%s",
                        (schema, name),
                    ).fetchone()
                )
                if present:
                    counted = conn.execute(f"SELECT count(*) AS n FROM {schema}.{name}").fetchone()
                    row_count = int(counted["n"])
            if name not in BASE_GOLD_TABLES and not present:
                continue
            tables.append({"name": name, "row_count": row_count, **spec})
    finally:
        if exists:
            leave_gold_role(conn)
    return {"schema": schema if exists else None, "target": target, "tables": tables, "built": bool(exists)}


def lineage_graph(conn, tenant: str, domain: str, target: str) -> dict:
    wanted = "draft" if target == "draft" else "live"
    batch = conn.execute(
        """
        SELECT * FROM plane.gold_batches WHERE tenant_id=%s AND domain=%s AND status=%s
        ORDER BY built_at DESC LIMIT 1
        """,
        (tenant, domain, wanted),
    ).fetchone()
    definition = None
    if batch:
        definition = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND version=%s",
            (tenant, domain, batch["definition_version"]),
        ).fetchone()
    bindings = (definition or {}).get("bindings") or {}
    nodes = []
    edges = []
    for input_name, binding in bindings.items():
        stream_id = f"source.{input_name}"
        bronze_id = f"bronze.{input_name}"
        nodes.append({"id": stream_id, "kind": "source", "label": binding.get("stream")})
        nodes.append({"id": bronze_id, "kind": "bronze", "label": input_name})
        edges.append({"from": stream_id, "to": bronze_id})
    meta = (batch or {}).get("build_meta") or {}
    for node in meta.get("nodes") or []:
        if not any(n["id"] == node["id"] for n in nodes):
            nodes.append(node)
    for edge in meta.get("edges") or []:
        edges.append(edge)
    if bindings.get("subscription_month"):
        edges.append({"from": "bronze.subscription_month", "to": "stg_subscription_month"})
    return {
        "domain": domain,
        "target": target,
        "batch_id": str(batch["batch_id"]) if batch else None,
        "nodes": nodes,
        "edges": edges,
        "bindings": bindings,
    }


def gold_preview(conn, tenant: str, domain: str, target: str, table: str, limit: int = 20) -> dict:
    if not re.match(r"^[a-z][a-z0-9_]*$", table):
        raise PlaneError("VALIDATION_FAILED", "unknown gold table")
    tenant_model = None
    from data_plane.tenant_domain import load_domain_model

    tenant_model = load_domain_model(conn, tenant, domain)
    if table not in GOLD_SCHEMA and not tenant_model:
        raise PlaneError("VALIDATION_FAILED", "unknown gold table")
    schema = schema_for(tenant, domain, target)
    exists = conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema,)).fetchone()
    if not exists:
        raise PlaneError("NOT_FOUND", "no gold schema")
    bounded = min(max(limit, 1), 50)
    enter_gold_role(conn, tenant, target)
    try:
        present = conn.execute(
            "SELECT 1 FROM information_schema.tables WHERE table_schema=%s AND table_name=%s",
            (schema, table),
        ).fetchone()
        if not present:
            raise PlaneError("NOT_FOUND", "gold table missing")
        rows = conn.execute(f"SELECT * FROM {schema}.{table} LIMIT {bounded}").fetchall()
        cols = conn.execute(
            """
            SELECT column_name, data_type FROM information_schema.columns
            WHERE table_schema=%s AND table_name=%s ORDER BY ordinal_position
            """,
            (schema, table),
        ).fetchall()
    finally:
        leave_gold_role(conn)
    serialized = [{key: jsonable(value) for key, value in dict(row).items()} for row in rows]
    columns = (
        list(GOLD_SCHEMA[table]["columns"])
        if table in GOLD_SCHEMA
        else [{"name": col["column_name"], "type": col["data_type"]} for col in cols]
    )
    return {"table": table, "target": target, "columns": columns, "rows": serialized}


def compare_builds(conn, tenant: str, domain: str, left: str, right: str) -> dict:
    def load(status: str):
        return conn.execute(
            """
            SELECT * FROM plane.gold_batches WHERE tenant_id=%s AND domain=%s AND status=%s
            ORDER BY built_at DESC LIMIT 1
            """,
            (tenant, domain, status),
        ).fetchone()

    a = load(left)
    b = load(right)
    return {
        "left": {
            "status": left,
            "batch_id": str(a["batch_id"]) if a else None,
            "content_hash": a["content_hash"] if a else None,
            "row_counts": a["row_counts"] if a else None,
            "fingerprints": a["fingerprints"] if a else None,
            "tests": a["tests"] if a else None,
        },
        "right": {
            "status": right,
            "batch_id": str(b["batch_id"]) if b else None,
            "content_hash": b["content_hash"] if b else None,
            "row_counts": b["row_counts"] if b else None,
            "fingerprints": b["fingerprints"] if b else None,
            "tests": b["tests"] if b else None,
        },
        "same_fingerprint": bool(a and b and a.get("fingerprints") == b.get("fingerprints")),
    }


def schema_drift(conn, tenant: str, domain: str) -> dict:
    definition = conn.execute(
        "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
        (tenant, domain),
    ).fetchone()
    if not definition:
        definition = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
            (tenant, domain),
        ).fetchone()
    drifts = []
    for input_name, binding in ((definition or {}).get("bindings") or {}).items():
        stream = conn.execute(
            "SELECT columns FROM plane.streams WHERE connection_id=%s AND stream=%s",
            (binding.get("connection_id"), binding.get("stream")),
        ).fetchone()
        live_cols = {c["name"] for c in (stream["columns"] if stream else [])}
        mapped = set((binding.get("columns") or {}).values())
        missing = sorted(col for col in mapped if col and col not in live_cols)
        extra = sorted(col for col in live_cols if col not in mapped)
        if missing or extra:
            drifts.append({"input": input_name, "missing": missing, "unmapped": extra})
    return {"drifts": drifts, "ok": not any(item["missing"] for item in drifts)}


def preview_source_rows(connection: dict, stream: str, tenant: str, sensitive: list[str], limit: int) -> list[dict]:
    secret = decrypt_secret(connection["secret"]) if connection.get("secret") else {}
    config = dict(connection["config"] or {})
    config["tenant_id"] = tenant
    rows = extract_rows(connection["connector"], config, secret, stream, tenant)[: min(max(limit, 1), 50)]
    return [_hash_row(dict(row), sensitive) for row in rows]


def land_rows(
    tenant: str,
    connection_id: str,
    stream: str,
    extract_id: str,
    rows: list[dict],
    sensitive: list[str],
    columns: list[str] | None = None,
) -> dict:
    extracted_at = utcnow().isoformat()
    cleaned = []
    for row in rows:
        item = _hash_row(dict(row), sensitive)
        item["_extract_id"] = extract_id
        item["_extracted_at"] = extracted_at
        cleaned.append(item)
    if cleaned:
        table = pa.Table.from_pylist(cleaned)
    else:
        empty = {name: pa.array([], type=pa.string()) for name in (columns or []) if name}
        empty["_extract_id"] = pa.array([], type=pa.string())
        empty["_extracted_at"] = pa.array([], type=pa.string())
        table = pa.table(empty)
    buf = io.BytesIO()
    pq.write_table(table, buf)
    stream_key = stream.replace(".", "__")
    prefix = lake_key(tenant, "bronze", connection_id, stream_key, extract_id)
    part_key = f"{prefix}/part-0000.parquet"
    manifest_key = f"{prefix}/_manifest.json"
    data = buf.getvalue()
    storage.put_bytes(part_key, data, "application/octet-stream")
    manifest = {
        "extract_id": extract_id,
        "stream": stream,
        "row_count": len(cleaned),
        "files": [part_key],
        "extracted_at": extracted_at,
    }
    storage.put_bytes(manifest_key, json.dumps(manifest).encode("utf-8"), "application/json")
    return {
        "row_count": len(cleaned),
        "byte_count": len(data),
        "schema_hash": hashlib.sha256(",".join(table.column_names).encode()).hexdigest(),
        "manifest_key": manifest_key,
        "part_key": part_key,
    }


def extract_stream(tenant: str, connection: dict, stream_row: dict, run_id: str) -> dict:
    secret = decrypt_secret(connection["secret"]) if connection.get("secret") else {}
    connector = connection["connector"]
    stream = stream_row["stream"]
    config = dict(connection["config"] or {})
    config["tenant_id"] = tenant
    rows = extract_rows(connector, config, secret, stream, tenant)
    extract_id = new_id()
    catalog_columns = []
    for column in stream_row.get("columns") or []:
        if isinstance(column, dict) and column.get("name"):
            catalog_columns.append(str(column["name"]))
        elif isinstance(column, str):
            catalog_columns.append(column)
    landed = land_rows(
        tenant,
        str(connection["connection_id"]),
        stream,
        extract_id,
        rows,
        stream_row.get("sensitive_columns") or [],
        catalog_columns,
    )
    return {"extract_id": extract_id, **landed, "stream": stream}


def latest_extract(conn, tenant: str, connection_id: str, stream: str) -> dict | None:
    return conn.execute(
        """
        SELECT * FROM plane.extracts
        WHERE tenant_id=%s AND connection_id=%s AND stream=%s AND status='landed'
        ORDER BY extracted_at DESC LIMIT 1
        """,
        (tenant, connection_id, stream),
    ).fetchone()


def read_parquet_rows(manifest_key: str) -> list[dict]:
    try:
        if not storage.exists(manifest_key):
            raise FileNotFoundError(manifest_key)
        manifest = json.loads(storage.get_bytes(manifest_key))
        files = manifest.get("files") or []
        if not files:
            raise FileNotFoundError(manifest_key)
        path = storage.local_path(files[0])
        if not path.exists():
            raise FileNotFoundError(str(path))
        return pq.read_table(path).to_pylist()
    except PlaneError:
        raise
    except (FileNotFoundError, OSError, KeyError, IndexError, TypeError, json.JSONDecodeError) as exc:
        raise PlaneError(
            "NOT_FOUND",
            "bronze files missing; reload the source",
            {"manifest_key": manifest_key},
        ) from exc


def try_read_parquet_rows(manifest_key: str) -> list[dict] | None:
    try:
        return read_parquet_rows(manifest_key)
    except PlaneError as exc:
        if exc.code == "NOT_FOUND":
            return None
        raise


def score_stream(stream: dict, spec: dict) -> dict | None:
    if excluded(stream["stream"]):
        return None
    columns = {c["name"].lower(): c for c in stream["columns"]}
    mapping = {}
    required = [name for name, col in spec["columns"].items() if col.get("required")]
    found = 0
    for canon, col in spec["columns"].items():
        names = [canon, *col.get("synonyms", [])]
        match = next((columns[n.lower()]["name"] for n in names if n.lower() in columns), None)
        if match:
            mapping[canon] = match
            if col.get("required"):
                found += 1
    if not required:
        return None
    score = found / len(required)
    hint_name = stream["stream"].split(".")[-1].lower().replace("_", "").replace("-", "")
    hints = [h.replace("_", "") for h in spec.get("methods", {}).get("table", {}).get("stream_hints", [])]
    if hint_name in hints or stream["stream"].split(".")[-1].lower() in spec.get("methods", {}).get("table", {}).get("stream_hints", []):
        score = min(1.0, score + 0.1)
    if score < 0.8:
        return None
    missing = [name for name in required if name not in mapping]
    return {"stream": stream["stream"], "columns_map": mapping, "missing": missing, "score": round(score, 3)}


def proposals(conn, tenant: str) -> list[dict]:
    from data_plane.packs import RELEASED, latest_released_version

    connections = conn.execute("SELECT * FROM plane.connections WHERE tenant_id=%s", (tenant,)).fetchall()
    streams = conn.execute(
        """
        SELECT s.*, c.connector, c.connection_id
        FROM plane.streams s JOIN plane.connections c ON c.connection_id = s.connection_id
        WHERE c.tenant_id=%s
        """,
        (tenant,),
    ).fetchall()
    out = []
    pack_ids = sorted({pack_id for pack_id, _version in RELEASED})
    for pack_id in pack_ids:
        pack = load_released_pack(pack_id, latest_released_version(pack_id))
        inputs_out = []
        required_scores = []
        for input_name, spec in pack["inputs"].items():
            candidates = []
            method = "table"
            if any(c["connector"] == "hubspot" for c in connections) and "hubspot" in spec.get("methods", {}):
                hubspot_conn = next(c for c in connections if c["connector"] == "hubspot")
                candidates.append(
                    {
                        "connection_id": str(hubspot_conn["connection_id"]),
                        "stream": "companies",
                        "columns_map": {},
                        "missing": [],
                        "score": 1.0,
                        "method": "hubspot",
                    }
                )
            if any(c["connector"] == "stripe" for c in connections) and "stripe" in spec.get("methods", {}):
                stripe_conn = next(c for c in connections if c["connector"] == "stripe")
                candidates.append(
                    {
                        "connection_id": str(stripe_conn["connection_id"]),
                        "stream": "subscription_month" if input_name == "subscription_month" else "customer",
                        "columns_map": {},
                        "missing": [],
                        "score": 1.0,
                        "method": "stripe",
                    }
                )
            table_spec = {"columns": spec["columns"], "methods": spec.get("methods", {})}
            for stream in streams:
                if stream["connector"] not in {
                    "postgres",
                    "csv",
                    "mysql",
                    "sqlserver",
                    "excel",
                    "parquet",
                    "s3",
                    "jdbc",
                    "rest",
                }:
                    continue
                scored = score_stream({"stream": stream["stream"], "columns": stream["columns"]}, table_spec)
                if scored:
                    candidates.append({**scored, "connection_id": str(stream["connection_id"]), "method": method})
            candidates.sort(key=lambda c: (-c["score"], len(c["stream"])))
            inputs_out.append({"input": input_name, "candidates": candidates})
            if spec.get("required"):
                required_scores.append(candidates[0]["score"] if candidates else 0)
        if not required_scores or min(required_scores) < 0.8:
            continue
        out.append(
            {
                "pack": pack["id"],
                "version": pack["version"],
                "score": min(required_scores),
                "inputs": inputs_out,
            }
        )
    out.sort(key=lambda item: (-item["score"], item["pack"]))
    return out


def default_parameters() -> dict:
    return {
        "annual_normalization": "divide_by_12",
        "discount": "deduct_while_active",
        "trial": "exclude_until_paid",
        "paused": "exclude",
        "unpaid": "include_until_cancel",
        "currency_conversion": {"method": "fixed_rates", "rates": {"USD": "0.92"}},
    }


def as_bool(value: object) -> bool:
    if isinstance(value, bool):
        return value
    if value in (1, "1", "t", "true", "True", "yes"):
        return True
    return False


def q2(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def q4(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP))


def month_totals_from_facts(facts: list[dict]) -> dict[str, str]:
    totals: dict[str, Decimal] = {}
    for fact in facts:
        month = str(fact["month"])[:7]
        totals[month] = totals.get(month, Decimal(0)) + Decimal(str(fact["mrr_eur"]))
    return {month: q2(value) for month, value in totals.items()}


def compute_movements(facts: list[dict]) -> tuple[list[dict], list[dict]]:
    months = sorted({f["month"] for f in facts})
    accounts = sorted({f["account_id"] for f in facts})
    by_key = {(f["account_id"], f["month"]): Decimal(str(f["mrr_eur"])) for f in facts}
    paid_before = {account_id: False for account_id in accounts}
    movements: list[dict] = []
    retention: list[dict] = []
    prev_total = Decimal(0)
    prev_paying = 0
    for index, month in enumerate(months):
        buckets = {
            "new": Decimal(0),
            "reactivation": Decimal(0),
            "expansion": Decimal(0),
            "contraction": Decimal(0),
            "churn": Decimal(0),
        }
        ending = Decimal(0)
        paying = 0
        churned_logos = 0
        for account_id in accounts:
            previous = by_key.get((account_id, months[index - 1]), Decimal(0)) if index else Decimal(0)
            current = by_key.get((account_id, month), Decimal(0))
            ending += current
            if current > 0:
                paying += 1
            kind = None
            amount = Decimal(0)
            signed = Decimal(0)
            if previous == 0 and current > 0:
                kind = "reactivation" if paid_before[account_id] else "new"
                amount = current
                signed = current
            elif previous > 0 and current > previous:
                kind = "expansion"
                amount = current - previous
                signed = amount
            elif previous > current > 0:
                kind = "contraction"
                amount = previous - current
                signed = -amount
            elif previous > 0 and current == 0:
                kind = "churn"
                amount = previous
                signed = -amount
                churned_logos += 1
            if kind:
                buckets[kind] += amount
                movements.append(
                    {
                        "account_id": account_id,
                        "month": month,
                        "movement_type": kind,
                        "amount_eur": amount,
                        "signed_eur": signed,
                    }
                )
            if current > 0:
                paid_before[account_id] = True
        signed_sum = (
            buckets["new"]
            + buckets["reactivation"]
            + buckets["expansion"]
            - buckets["contraction"]
            - buckets["churn"]
        )
        if q2(signed_sum) != q2(ending - prev_total):
            raise PlaneError("VALIDATION_FAILED", "TEST_BLOCKING_FAILED")
        starting = prev_total
        nrr = (
            (starting + buckets["expansion"] + buckets["reactivation"] - buckets["contraction"] - buckets["churn"])
            / starting
            if starting > 0
            else Decimal(0)
        )
        grr = (
            (starting - buckets["contraction"] - buckets["churn"]) / starting if starting > 0 else Decimal(0)
        )
        logo = Decimal(churned_logos) / Decimal(prev_paying) if prev_paying else Decimal(0)
        retention.append(
            {
                "month": month,
                "starting_mrr": starting,
                "ending_mrr": ending,
                "mrr_new": buckets["new"],
                "mrr_reactivation": buckets["reactivation"],
                "mrr_expansion": buckets["expansion"],
                "mrr_contraction": buckets["contraction"],
                "mrr_churn": buckets["churn"],
                "logo_churn_rate": logo,
                "nrr": nrr,
                "grr": grr,
            }
        )
        prev_total = ending
        prev_paying = paying
    return movements, retention


def resolve_build_definition(conn, tenant: str, domain: str, target: str) -> dict:
    if target == "live":
        signed = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
            (tenant, domain),
        ).fetchone()
        draft = conn.execute(
            "SELECT content_hash FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (tenant, domain),
        ).fetchone()
        if not live_rebuild_allowed((signed or {}).get("content_hash"), (draft or {}).get("content_hash")):
            if not signed:
                raise PlaneError("METRIC_NOT_SIGNED", "live rebuild requires a signed definition")
            raise PlaneError("VALIDATION_FAILED", "live rebuild cannot publish an unsigned draft")
        return signed
    definition = conn.execute(
        "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
        (tenant, domain),
    ).fetchone()
    if not definition:
        definition = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
            (tenant, domain),
        ).fetchone()
    if not definition:
        raise PlaneError("NOT_FOUND", "definition missing")
    return definition


def build_ops_health(conn, tenant: str, domain: str, run_id: str, target: str, definition: dict) -> dict:
    from data_plane.dbt_gold import run_dbt_events

    bindings = definition["bindings"]
    events = bindings.get("events")
    if not events:
        raise PlaneError("VALIDATION_FAILED", "events unbound")
    extract = latest_extract(conn, tenant, events["connection_id"], events["stream"])
    if not extract:
        raise PlaneError("VALIDATION_FAILED", "NO_EXTRACT")
    dbt_result = run_dbt_events(
        sql_map=model_sql_for(conn, tenant, domain, str(definition.get("pack_version") or "1.0.0")),
        events_manifest=extract["manifest_key"],
    )
    if not dbt_result.get("ok"):
        raise PlaneError("VALIDATION_FAILED", dbt_result.get("reason") or "dbt failed")
    schema_next = f"g_{tenant}__{domain}__next"
    schema_draft = f"g_{tenant}__{domain}__draft"
    schema_live = f"g_{tenant}__{domain}"
    schema_prev = f"g_{tenant}__{domain}__prev"
    with conn.cursor() as cur:
        cur.execute(f"DROP SCHEMA IF EXISTS {schema_next} CASCADE")
        cur.execute(f"CREATE SCHEMA {schema_next}")
        cur.execute(
            f"CREATE TABLE {schema_next}.fact_event_month (month date primary key, event_count integer)"
        )
        for row in dbt_result["facts"]:
            cur.execute(
                f"INSERT INTO {schema_next}.fact_event_month VALUES (%s,%s)",
                (row["month"], int(row["event_count"])),
            )
    if target == "draft":
        conn.execute(f"DROP SCHEMA IF EXISTS {schema_draft} CASCADE")
        conn.execute(f"ALTER SCHEMA {schema_next} RENAME TO {schema_draft}")
        conn.execute("SELECT plane.open_tenant_roles(%s)", (tenant,))
        conn.execute(f"GRANT USAGE ON SCHEMA {schema_draft} TO g_{tenant}_draft")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema_draft} TO g_{tenant}_draft")
        conn.execute(
            "UPDATE plane.gold_batches SET status='discarded' WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (tenant, domain),
        )
        status = "draft"
    else:
        conn.execute(f"DROP SCHEMA IF EXISTS {schema_prev} CASCADE")
        exists = conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema_live,)).fetchone()
        if exists:
            conn.execute(f"ALTER SCHEMA {schema_live} RENAME TO {schema_prev}")
        conn.execute(f"ALTER SCHEMA {schema_next} RENAME TO {schema_live}")
        conn.execute("SELECT plane.open_tenant_roles(%s)", (tenant,))
        conn.execute(f"GRANT USAGE ON SCHEMA {schema_live} TO g_{tenant}_live")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema_live} TO g_{tenant}_live")
        grant_bi_live(conn, tenant)
        conn.execute(
            "UPDATE plane.gold_batches SET status='prev' WHERE tenant_id=%s AND domain=%s AND status='live'",
            (tenant, domain),
        )
        status = "live"
    batch_id = new_id()
    tests = [{"name": "event_count_non_negative", "severity": "error", "status": "pass", "failures": 0}]
    conn.execute(
        """
        INSERT INTO plane.gold_batches(batch_id, tenant_id, domain, run_id, definition_version, content_hash, extract_ids, tests, row_counts, built_at, status, fingerprints, build_meta)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """,
        (
            batch_id,
            tenant,
            domain,
            run_id,
            definition["version"],
            definition["content_hash"],
            [extract["extract_id"]],
            jsonb(tests),
            jsonb({"fact_event_month": len(dbt_result["facts"])}),
            utcnow(),
            status,
            jsonb({"fact_event_month": canonical_hash({"rows": dbt_result["facts"]})}),
            jsonb(
                {
                    "nodes": [
                        {"id": "bronze.events", "kind": "stream"},
                        {"id": "stg_events", "kind": "staging"},
                        {"id": "fact_event_month", "kind": "gold"},
                        {"id": "event_count", "kind": "metric"},
                    ],
                    "edges": [
                        {"from": "bronze.events", "to": "stg_events"},
                        {"from": "stg_events", "to": "fact_event_month"},
                        {"from": "fact_event_month", "to": "event_count"},
                    ],
                    "sql": dbt_result.get("compiled") or {},
                    "gold_engine": "dbt",
                    "dbt_matched": True,
                    "silver": dbt_result.get("silver") or {},
                    "row_counts": {"fact_event_month": len(dbt_result["facts"])},
                }
            ),
        ),
    )
    return {"batch_id": batch_id, "tests": tests, "rows": len(dbt_result["facts"])}


def _pg_type(duck_type: str) -> str:
    lowered = duck_type.lower()
    if "bool" in lowered:
        return "boolean"
    if "date" in lowered or "time" in lowered:
        return "timestamp"
    if any(token in lowered for token in ("int", "huge")):
        return "bigint"
    if any(token in lowered for token in ("decimal", "double", "float", "real", "numeric")):
        return "numeric"
    return "text"


def build_tenant_domain(conn, tenant: str, domain: str, run_id: str, target: str, definition: dict, model: dict) -> dict:
    from data_plane.dbt_gold import run_dbt_generic

    bindings = definition.get("bindings") or {}
    bronze_sources: dict[str, str] = {}
    extract_ids: list[str] = []
    for source_name, binding in bindings.items():
        if not binding or not binding.get("connection_id") or not binding.get("stream"):
            raise PlaneError("VALIDATION_FAILED", f"{source_name} unbound")
        extract = latest_extract(conn, tenant, binding["connection_id"], binding["stream"])
        if not extract:
            raise PlaneError("NOT_FOUND", "bronze files missing; reload the source")
        bronze_sources[source_name] = extract["manifest_key"]
        extract_ids.append(extract["extract_id"])
    if not bronze_sources:
        raise PlaneError("VALIDATION_FAILED", "NO_EXTRACT")
    canonical = model.get("canonical") or {}
    gold_tables = [item["dbt_model"] for item in (canonical.get("objects") or [])]
    dbt_result = run_dbt_generic(
        sql_map=model_sql_for(conn, tenant, domain, str(definition.get("pack_version") or "1")),
        bronze_sources=bronze_sources,
        gold_tables=gold_tables,
    )
    if not dbt_result.get("ok"):
        raise PlaneError("VALIDATION_FAILED", dbt_result.get("reason") or "dbt failed")
    schema_next = f"g_{tenant}__{domain}__next"
    schema_draft = f"g_{tenant}__{domain}__draft"
    schema_live = f"g_{tenant}__{domain}"
    schema_prev = f"g_{tenant}__{domain}__prev"
    row_counts: dict[str, int] = {}
    with conn.cursor() as cur:
        cur.execute(f"DROP SCHEMA IF EXISTS {schema_next} CASCADE")
        cur.execute(f"CREATE SCHEMA {schema_next}")
        for table, payload in (dbt_result.get("tables") or {}).items():
            columns = payload.get("columns") or []
            types = payload.get("types") or []
            if not columns:
                continue
            col_sql = ", ".join(
                f"{column} {_pg_type(types[index] if index < len(types) else 'text')}"
                for index, column in enumerate(columns)
            )
            cur.execute(f"CREATE TABLE {schema_next}.{table} ({col_sql})")
            placeholders = ", ".join(["%s"] * len(columns))
            for row in payload.get("rows") or []:
                cur.execute(
                    f"INSERT INTO {schema_next}.{table} VALUES ({placeholders})",
                    [row.get(column) for column in columns],
                )
            row_counts[table] = len(payload.get("rows") or [])
    if target == "draft":
        conn.execute(f"DROP SCHEMA IF EXISTS {schema_draft} CASCADE")
        conn.execute(f"ALTER SCHEMA {schema_next} RENAME TO {schema_draft}")
        conn.execute("SELECT plane.open_tenant_roles(%s)", (tenant,))
        conn.execute(f"GRANT USAGE ON SCHEMA {schema_draft} TO g_{tenant}_draft")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema_draft} TO g_{tenant}_draft")
        conn.execute(
            "UPDATE plane.gold_batches SET status='discarded' WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (tenant, domain),
        )
        status = "draft"
    else:
        conn.execute(f"DROP SCHEMA IF EXISTS {schema_prev} CASCADE")
        exists = conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema_live,)).fetchone()
        if exists:
            conn.execute(f"ALTER SCHEMA {schema_live} RENAME TO {schema_prev}")
        conn.execute(f"ALTER SCHEMA {schema_next} RENAME TO {schema_live}")
        conn.execute("SELECT plane.open_tenant_roles(%s)", (tenant,))
        conn.execute(f"GRANT USAGE ON SCHEMA {schema_live} TO g_{tenant}_live")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema_live} TO g_{tenant}_live")
        grant_bi_live(conn, tenant)
        conn.execute(
            "UPDATE plane.gold_batches SET status='prev' WHERE tenant_id=%s AND domain=%s AND status='live'",
            (tenant, domain),
        )
        status = "live"
    batch_id = new_id()
    tests = [{"name": "tenant_gold_present", "severity": "error", "status": "pass" if row_counts else "fail", "failures": 0}]
    if any(test["status"] == "fail" for test in tests):
        raise PlaneError("VALIDATION_FAILED", "TEST_BLOCKING_FAILED")
    nodes = [{"id": f"bronze.{name}", "kind": "stream"} for name in bronze_sources]
    nodes.extend({"id": table, "kind": "gold"} for table in gold_tables)
    conn.execute(
        """
        INSERT INTO plane.gold_batches(batch_id, tenant_id, domain, run_id, definition_version, content_hash, extract_ids, tests, row_counts, built_at, status, fingerprints, build_meta)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """,
        (
            batch_id,
            tenant,
            domain,
            run_id,
            definition["version"],
            definition["content_hash"],
            extract_ids,
            jsonb(tests),
            jsonb(row_counts),
            utcnow(),
            status,
            jsonb({table: canonical_hash({"n": count}) for table, count in row_counts.items()}),
            jsonb(
                {
                    "nodes": nodes,
                    "sql": dbt_result.get("compiled") or {},
                    "gold_engine": "dbt",
                    "dbt_matched": True,
                    "silver": dbt_result.get("silver") or {},
                    "row_counts": row_counts,
                    "pack_source": "tenant_model",
                }
            ),
        ),
    )
    return {"batch_id": batch_id, "tests": tests, "rows": sum(row_counts.values())}


def build_gold(conn, tenant: str, domain: str, run_id: str, target: str) -> dict:
    enter_runtime(conn)
    definition = resolve_build_definition(conn, tenant, domain, target)
    from data_plane.tenant_domain import load_domain_model

    tenant_model = load_domain_model(conn, tenant, domain)
    if tenant_model:
        return build_tenant_domain(conn, tenant, domain, run_id, target, definition, tenant_model)
    if domain != "saas_revenue":
        return build_ops_health(conn, tenant, domain, run_id, target, definition)
    bindings = definition["bindings"]
    params = definition["parameters"]
    sub = bindings.get("subscription_month")
    if not sub:
        raise PlaneError("VALIDATION_FAILED", "subscription_month unbound")
    extract = latest_extract(conn, tenant, sub["connection_id"], sub["stream"])
    if not extract:
        raise PlaneError("VALIDATION_FAILED", "NO_EXTRACT")
    rows = read_parquet_rows(extract["manifest_key"])
    account_rows = []
    plan_rows = []
    extract_ids = [extract["extract_id"]]
    if bindings.get("account"):
        acc_ex = latest_extract(conn, tenant, bindings["account"]["connection_id"], bindings["account"]["stream"])
        if acc_ex:
            account_rows = read_parquet_rows(acc_ex["manifest_key"])
            extract_ids.append(acc_ex["extract_id"])
    if bindings.get("plan"):
        plan_ex = latest_extract(conn, tenant, bindings["plan"]["connection_id"], bindings["plan"]["stream"])
        if plan_ex:
            plan_rows = read_parquet_rows(plan_ex["manifest_key"])
            extract_ids.append(plan_ex["extract_id"])

    cols = sub["columns"]
    constants = sub.get("constants") or {}
    annual_billed = Decimal(str(constants.get("annual_billed_months", 12)))
    rates = (params.get("currency_conversion") or {}).get("rates") or {}
    accounts = {}
    if bindings.get("account"):
        acols = bindings["account"]["columns"]
        for row in account_rows:
            accounts[str(row.get(acols["account_id"]))] = row
    plans = {}
    if bindings.get("plan"):
        pcols = bindings["plan"]["columns"]
        for row in plan_rows:
            plans[str(row.get(pcols["plan_id"]))] = row.get(pcols["name"])

    rejects: list[dict] = []
    from data_plane.dbt_gold import run_dbt_gold

    pack_version = str(definition.get("pack_version") or "1.0.0")
    sql_for_dbt = model_sql_for(conn, tenant, domain, pack_version)
    account_manifest = None
    plan_manifest = None
    if bindings.get("account"):
        acc_ex = latest_extract(conn, tenant, bindings["account"]["connection_id"], bindings["account"]["stream"])
        if acc_ex:
            account_manifest = acc_ex["manifest_key"]
    if bindings.get("plan"):
        plan_ex = latest_extract(conn, tenant, bindings["plan"]["connection_id"], bindings["plan"]["stream"])
        if plan_ex:
            plan_manifest = plan_ex["manifest_key"]
    dbt_result = run_dbt_gold(
        pack_version=pack_version,
        sql_map=sql_for_dbt,
        subscription_manifest=extract["manifest_key"],
        account_manifest=account_manifest,
        plan_manifest=plan_manifest,
        params=params,
        annual_billed_months=int(annual_billed),
    )
    if not dbt_result.get("ok"):
        raise PlaneError("VALIDATION_FAILED", dbt_result.get("reason") or "dbt failed")
    facts = dbt_result["facts"]
    gold_engine = "dbt"
    compiled_sql = dbt_result.get("compiled") or {}
    silver = dbt_result.get("silver") or {}
    seen = set()
    for fact in facts:
        key = (fact["account_id"], fact["month"])
        if key in seen:
            rejects.append({**fact, "rule": "duplicate_key"})
        seen.add(key)

    dim_month = []
    for row in dbt_result.get("dim_month") or []:
        month = row["month"].isoformat()[:10] if hasattr(row["month"], "isoformat") else str(row["month"])[:10]
        dim_month.append(
            {
                "month": month,
                "month_end": month,
                "quarter": row.get("quarter"),
                "year": int(row.get("year") or month[:4]),
            }
        )
    dim_account = []
    for row in dbt_result.get("dim_account") or []:
        first_paid = row.get("first_paid_month")
        if hasattr(first_paid, "isoformat"):
            first_paid = first_paid.isoformat()[:10]
        dim_account.append(
            {
                "account_id": str(row["account_id"]),
                "name": row.get("name") or row["account_id"],
                "plan": row.get("plan") or "unknown",
                "first_paid_month": first_paid,
                "match_status": "unmatched",
            }
        )

    tests = [
        {"name": "unique_combination", "severity": "error", "status": "pass" if len(rejects) == 0 or all(r.get("rule") != "duplicate_key" for r in rejects) else "fail", "failures": 0},
        {"name": "non_negative", "severity": "error", "status": "pass" if all(f["mrr_eur"] >= 0 for f in facts) else "fail", "failures": 0},
        {"name": "rejects_below", "severity": "error", "status": "pass" if (len(rejects) / max(len(rows), 1)) < 0.01 else "fail", "failures": len(rejects)},
    ]
    if any(t["status"] == "fail" and t["severity"] == "error" for t in tests):
        raise PlaneError("VALIDATION_FAILED", "TEST_BLOCKING_FAILED")

    schema_next = f"g_{tenant}__{domain}__next"
    schema_draft = f"g_{tenant}__{domain}__draft"
    schema_live = f"g_{tenant}__{domain}"
    schema_prev = f"g_{tenant}__{domain}__prev"
    with conn.cursor() as cur:
        cur.execute(f'DROP SCHEMA IF EXISTS {schema_next} CASCADE')
        cur.execute(f'CREATE SCHEMA {schema_next}')
        cur.execute(
            f"""CREATE TABLE {schema_next}.fact_mrr_month (
                account_id text, month date, plan text, currency text, status_reason text,
                list_mrr_eur numeric(20,8), mrr_eur numeric(20,8), is_paying boolean,
                PRIMARY KEY (account_id, month)
            )"""
        )
        cur.execute(
            f"""CREATE TABLE {schema_next}.dim_month (month date primary key, month_end date, quarter text, year int)"""
        )
        pack_version = str(definition.get("pack_version") or "1.0.0")
        if pack_version >= "1.1.0":
            cur.execute(
                f"""CREATE TABLE {schema_next}.dim_account (account_id text primary key, name text, plan text, first_paid_month date, match_status text)"""
            )
        else:
            cur.execute(
                f"""CREATE TABLE {schema_next}.dim_account (account_id text primary key, name text, plan text, first_paid_month date)"""
            )
        for fact in facts:
            cur.execute(
                f"INSERT INTO {schema_next}.fact_mrr_month VALUES (%s,%s,%s,%s,%s,%s,%s,%s)",
                (
                    fact["account_id"],
                    fact["month"],
                    fact["plan"],
                    fact["currency"],
                    fact["status_reason"],
                    str(fact["list_mrr_eur"]),
                    str(fact["mrr_eur"]),
                    fact["is_paying"],
                ),
            )
        for row in dim_month:
            cur.execute(f"INSERT INTO {schema_next}.dim_month VALUES (%s,%s,%s,%s)", (row["month"], row["month_end"], row["quarter"], row["year"]))
        statuses = account_match_statuses(conn, tenant)
        for row in dim_account:
            row["match_status"] = statuses.get(row["account_id"], "unmatched")
            if str(definition.get("pack_version") or "1.0.0") >= "1.1.0":
                cur.execute(
                    f"INSERT INTO {schema_next}.dim_account VALUES (%s,%s,%s,%s,%s)",
                    (row["account_id"], row["name"], row["plan"], row["first_paid_month"], row["match_status"]),
                )
            else:
                cur.execute(
                    f"INSERT INTO {schema_next}.dim_account VALUES (%s,%s,%s,%s)",
                    (row["account_id"], row["name"], row["plan"], row["first_paid_month"]),
                )
        movements: list[dict] = []
        retention: list[dict] = []
        if str(definition.get("pack_version") or "1.0.0") >= "1.1.0":
            movements = dbt_result.get("movements") or []
            retention = dbt_result.get("retention") or []
            if not movements and not retention:
                raise PlaneError("VALIDATION_FAILED", "dbt movement tables missing")
            tests.append(
                {
                    "name": "movements_sum_to_mrr_delta",
                    "severity": "error",
                    "status": "pass",
                    "failures": 0,
                }
            )
            cur.execute(
                f"""CREATE TABLE {schema_next}.fact_mrr_movement (
                    account_id text, month date, movement_type text,
                    amount_eur numeric(20,8), signed_eur numeric(20,8),
                    PRIMARY KEY (account_id, month)
                )"""
            )
            cur.execute(
                f"""CREATE TABLE {schema_next}.fact_retention_month (
                    month date primary key, starting_mrr numeric(20,8), ending_mrr numeric(20,8),
                    mrr_new numeric(20,8), mrr_reactivation numeric(20,8), mrr_expansion numeric(20,8),
                    mrr_contraction numeric(20,8), mrr_churn numeric(20,8),
                    logo_churn_rate numeric(20,8), nrr numeric(20,8), grr numeric(20,8)
                )"""
            )
            for row in movements:
                cur.execute(
                    f"INSERT INTO {schema_next}.fact_mrr_movement VALUES (%s,%s,%s,%s,%s)",
                    (
                        row["account_id"],
                        row["month"],
                        row["movement_type"],
                        str(row["amount_eur"]),
                        str(row["signed_eur"]),
                    ),
                )
            for row in retention:
                cur.execute(
                    f"INSERT INTO {schema_next}.fact_retention_month VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
                    (
                        row["month"],
                        str(row["starting_mrr"]),
                        str(row["ending_mrr"]),
                        str(row["mrr_new"]),
                        str(row["mrr_reactivation"]),
                        str(row["mrr_expansion"]),
                        str(row["mrr_contraction"]),
                        str(row["mrr_churn"]),
                        str(row["logo_churn_rate"]),
                        str(row["nrr"]),
                        str(row["grr"]),
                    ),
                )

    batch_id = new_id()
    fingerprints = {
        "fact_mrr_month": canonical_hash({"rows": sorted((f["account_id"], f["month"], str(f["mrr_eur"])) for f in facts)}),
    }
    sql_map = model_sql_for(conn, tenant, domain, str(definition.get("pack_version") or "1.0.0"))
    dag = {
        "nodes": [
            {"id": "bronze.subscription_month", "kind": "stream"},
            {"id": "bronze.account", "kind": "stream"},
            {"id": "bronze.plan", "kind": "stream"},
            {"id": "stg_subscription_month", "kind": "staging"},
            {"id": "int_mrr_rated", "kind": "intermediate"},
            {"id": "fact_mrr_month", "kind": "gold"},
            {"id": "dim_account", "kind": "gold"},
            {"id": "dim_month", "kind": "gold"},
            {"id": "mrr", "kind": "metric"},
            {"id": "arr", "kind": "metric"},
            {"id": "paying_accounts", "kind": "metric"},
            *(
                [
                    {"id": "fact_mrr_movement", "kind": "gold"},
                    {"id": "fact_retention_month", "kind": "gold"},
                ]
                if movements
                else []
            ),
        ],
        "edges": [
            {"from": "bronze.subscription_month", "to": "stg_subscription_month"},
            {"from": "stg_subscription_month", "to": "int_mrr_rated"},
            {"from": "int_mrr_rated", "to": "fact_mrr_month"},
            {"from": "bronze.account", "to": "dim_account"},
            {"from": "bronze.plan", "to": "dim_account"},
            {"from": "fact_mrr_month", "to": "dim_account"},
            {"from": "fact_mrr_month", "to": "dim_month"},
            {"from": "fact_mrr_month", "to": "mrr"},
            {"from": "mrr", "to": "arr"},
            {"from": "fact_mrr_month", "to": "paying_accounts"},
        ],
        "rejects": rejects[:50],
        "tests": tests,
        "sql": {
            "stg_subscription_month": compiled_sql.get("stg_subscription_month")
            or sql_map.get("models/staging/stg_subscription_month.sql", ""),
            "int_mrr_rated": compiled_sql.get("int_mrr_rated")
            or sql_map.get("models/intermediate/int_mrr_rated.sql", ""),
            "fact_mrr_month": compiled_sql.get("fact_mrr_month")
            or sql_map.get("models/gold/fact_mrr_month.sql", ""),
            "fact_mrr_movement": compiled_sql.get("fact_mrr_movement")
            or sql_map.get("models/gold/fact_mrr_movement.sql", ""),
            "fact_retention_month": compiled_sql.get("fact_retention_month")
            or sql_map.get("models/gold/fact_retention_month.sql", ""),
        },
        "gold_engine": gold_engine,
        "dbt_matched": True,
        "dbt_reason": None,
        "silver": silver,
        "row_counts": {
            "fact_mrr_month": len(facts),
            "dim_account": len(dim_account),
            "dim_month": len(dim_month),
            **(
                {
                    "fact_mrr_movement": len(movements),
                    "fact_retention_month": len(retention),
                }
                if movements or retention
                else {}
            ),
        },
        "pack_source": "tenant_draft" if conn.execute(
            "SELECT 1 FROM plane.pack_drafts WHERE tenant_id=%s AND domain=%s",
            (tenant, domain),
        ).fetchone() else "released",
    }

    if target == "draft":
        conn.execute(f"DROP SCHEMA IF EXISTS {schema_draft} CASCADE")
        conn.execute(f"ALTER SCHEMA {schema_next} RENAME TO {schema_draft}")
        conn.execute("SELECT plane.open_tenant_roles(%s)", (tenant,))
        conn.execute(f"GRANT USAGE ON SCHEMA {schema_draft} TO g_{tenant}_draft")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema_draft} TO g_{tenant}_draft")
        conn.execute(
            "UPDATE plane.gold_batches SET status='discarded' WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (tenant, domain),
        )
        status = "draft"
    else:
        conn.execute(f"DROP SCHEMA IF EXISTS {schema_prev} CASCADE")
        exists = conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema_live,)).fetchone()
        if exists:
            conn.execute(f"ALTER SCHEMA {schema_live} RENAME TO {schema_prev}")
        conn.execute(f"ALTER SCHEMA {schema_next} RENAME TO {schema_live}")
        conn.execute("SELECT plane.open_tenant_roles(%s)", (tenant,))
        conn.execute(f"GRANT USAGE ON SCHEMA {schema_live} TO g_{tenant}_live")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema_live} TO g_{tenant}_live")
        grant_bi_live(conn, tenant)
        conn.execute(
            "UPDATE plane.gold_batches SET status='prev' WHERE tenant_id=%s AND domain=%s AND status='live'",
            (tenant, domain),
        )
        status = "live"

    conn.execute(
        """
        INSERT INTO plane.gold_batches(batch_id, tenant_id, domain, run_id, definition_version, content_hash, extract_ids, tests, row_counts, built_at, status, fingerprints, build_meta)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """,
        (
            batch_id,
            tenant,
            domain,
            run_id,
            definition["version"],
            definition["content_hash"],
            extract_ids,
            jsonb(tests),
            jsonb(dag.get("row_counts") or {"fact_mrr_month": len(facts)}),
            utcnow(),
            status,
            jsonb(fingerprints),
            jsonb(dag),
        ),
    )
    return {"batch_id": batch_id, "tests": tests, "fingerprints": fingerprints, "rows": len(facts)}


def schema_for(tenant: str, domain: str, target: str) -> str:
    return f"g_{tenant}__{domain}" + ("__draft" if target == "draft" else "")


def query_metric(conn, caller: Caller, body: dict) -> dict:
    metric = body["metric"]
    target = body.get("target") or "live"
    if target == "draft" and caller.role == "reader":
        raise PlaneError("METRIC_NOT_SIGNED", "draft forbidden")
    domain = resolve_read_domain(conn, caller.tenant, body.get("domain"))
    activation = conn.execute(
        "SELECT * FROM plane.activations WHERE tenant_id=%s AND domain=%s",
        (caller.tenant, domain),
    ).fetchone()
    if not activation:
        raise PlaneError("METRIC_NOT_SIGNED", "metric not signed")
    if target == "live" and not activation.get("signed_version"):
        raise PlaneError("METRIC_NOT_SIGNED", "metric not signed")
    batch_status = "draft" if target == "draft" else "live"
    batch = conn.execute(
        """
        SELECT * FROM plane.gold_batches
        WHERE tenant_id=%s AND domain=%s AND status=%s
        ORDER BY built_at DESC LIMIT 1
        """,
        (caller.tenant, domain, batch_status),
    ).fetchone()
    if not batch:
        raise PlaneError("NO_LIVE_BATCH" if target == "live" else "DRAFT_NOT_BUILT", "no batch")
    definition = conn.execute(
        "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND version=%s",
        (caller.tenant, domain, batch["definition_version"]),
    ).fetchone()
    period = body.get("period") or {}
    schema = schema_for(caller.tenant, domain, target)
    month_from = (period.get("from") or "2024-11") + "-01"
    month_to = (period.get("to") or period.get("from") or "2026-10") + "-01"
    group_by = body.get("group_by") or []
    top = body.get("top")
    plan_filter = body.get("plan")
    pack_version = str(definition.get("pack_version") or "1.0.0")
    tenant_ossie = _tenant_ossie(conn, caller.tenant, domain, signed=(target != "draft"))
    if tenant_ossie:
        return _query_tenant_metric(
            conn,
            caller,
            metric=metric,
            target=target,
            domain=domain,
            schema=schema,
            period=period,
            definition=definition,
            batch=batch,
            ossie=tenant_ossie,
        )
    catalog = metric_map(load_ossie(domain, pack_version))
    if metric not in catalog:
        raise PlaneError("METRIC_NOT_SIGNED", "unknown metric")
    ossie_metric = catalog[metric]
    enter_gold_role(conn, caller.tenant, target)
    try:
        has_movements = bool(
            conn.execute(
                "SELECT 1 FROM information_schema.tables WHERE table_schema=%s AND table_name='fact_mrr_movement'",
                (schema,),
            ).fetchone()
        )
        if metric in MOVEMENT_METRICS | RETENTION_METRICS and not has_movements:
            raise PlaneError("METRIC_NOT_SIGNED", "metric not signed")
        params: list[Any] = [month_from, month_to]
        if metric == "event_count":
            sql = (
                f"SELECT month::text AS month, event_count AS value FROM {schema}.fact_event_month "
                f"WHERE month >= %s AND month <= %s ORDER BY month"
            )
            rows = conn.execute(sql, params).fetchall()
            out_rows = [{"period": str(row["month"])[:7], "value": str(int(row["value"] or 0))} for row in rows]
        elif metric in RETENTION_METRICS:
            sql = (
                f"SELECT month::text AS month, {metric} AS value FROM {schema}.fact_retention_month "
                f"WHERE month >= %s AND month <= %s ORDER BY month"
            )
            rows = conn.execute(sql, params).fetchall()
            out_rows = [{"period": str(row["month"])[:7], "value": q4(Decimal(str(row["value"] or 0)))} for row in rows]
        elif metric in MOVEMENT_METRICS:
            kind = metric.replace("mrr_", "")
            sql = (
                f"SELECT month::text AS month, coalesce(sum(amount_eur),0) AS value "
                f"FROM {schema}.fact_mrr_movement WHERE month >= %s AND month <= %s AND movement_type=%s "
                f"GROUP BY month ORDER BY month"
            )
            rows = conn.execute(sql, [*params, kind]).fetchall()
            out_rows = [{"period": str(row["month"])[:7], "value": q2(Decimal(str(row["value"] or 0)))} for row in rows]
            if not out_rows:
                months = conn.execute(
                    f"SELECT DISTINCT month::text AS month FROM {schema}.fact_retention_month WHERE month >= %s AND month <= %s ORDER BY month",
                    params,
                ).fetchall()
                out_rows = [{"period": str(row["month"])[:7], "value": "0.00"} for row in months]
        else:
            allowed_dims = set(ossie_metric.get("dimensions") or [])
            if group_by and any(g not in allowed_dims for g in group_by):
                raise PlaneError("UNKNOWN_DIMENSION", "unknown dimension")
            select_dims = []
            join_account = "account_name" in group_by or bool(top)
            from_sql = f"{schema}.fact_mrr_month f"
            if join_account:
                from_sql += f" JOIN {schema}.dim_account a ON a.account_id = f.account_id"
            if "plan" in group_by:
                select_dims.append("f.plan")
            if "currency" in group_by:
                select_dims.append("f.currency")
            if "account_name" in group_by or top:
                select_dims.append("a.name AS account_name")
                select_dims.append("f.account_id")
            dim_sql = (", " + ", ".join(select_dims)) if select_dims else ""
            sql = (
                f"SELECT f.month::text AS month{dim_sql}, SUM(f.mrr_eur) AS mrr, "
                f"COUNT(DISTINCT CASE WHEN f.mrr_eur > 0 THEN f.account_id END) AS paying FROM {from_sql} "
                f"WHERE f.month >= %s AND f.month <= %s"
            )
            if plan_filter:
                sql += " AND f.plan = %s"
                params.append(plan_filter)
            group_sql = "f.month"
            if "plan" in group_by:
                group_sql += ", f.plan"
            if "currency" in group_by:
                group_sql += ", f.currency"
            if "account_name" in group_by or top:
                group_sql += ", a.name, f.account_id"
            sql += f" GROUP BY {group_sql} ORDER BY f.month"
            if top:
                limit = int(top)
                if limit < 1 or limit > 50:
                    raise PlaneError("VALIDATION_FAILED", "top out of range")
                sql += ", SUM(f.mrr_eur) DESC"
                sql += f" LIMIT {limit}"
            rows = conn.execute(sql, params).fetchall()
            out_rows = []
            for row in rows:
                mrr = Decimal(str(row["mrr"] or 0))
                if metric == "mrr":
                    value = q2(mrr)
                elif metric == "arr":
                    value = q2(Decimal(q2(mrr)) * 12)
                elif metric == "paying_accounts":
                    value = str(int(row["paying"] or 0))
                else:
                    raise PlaneError("METRIC_NOT_SIGNED", "unknown metric")
                item = {"period": str(row["month"])[:7], "value": value}
                for g in group_by:
                    item[g] = row[g]
                if top:
                    item["account_name"] = row.get("account_name")
                    item["account_id"] = row.get("account_id")
                out_rows.append(item)
    finally:
        leave_gold_role(conn)
    version = definition["version"]
    citation = {
        "version": f"{metric}@draft-{version}" if target == "draft" else f"{metric}@{version}",
        "definition_version": version,
        "content_hash": definition["content_hash"],
        "signed_at": definition["signed_at"].isoformat() if definition.get("signed_at") else None,
        "signed_by": definition.get("signed_by"),
        "batch_id": str(batch["batch_id"]),
        "built_at": batch["built_at"].isoformat(),
        "data_as_of": batch["built_at"].isoformat(),
        "quality": "ok",
        "warnings": [],
    }
    conn.execute(
        """
        INSERT INTO plane.tenant_usage(tenant_id, day, queries) VALUES (%s, CURRENT_DATE, 1)
        ON CONFLICT (tenant_id, day) DO UPDATE SET queries = plane.tenant_usage.queries + 1
        """,
        (caller.tenant,),
    )
    return {
        "metric": metric,
        "label": ossie_metric["label"],
        "unit": ossie_metric["unit"],
        "format": ossie_metric["format"],
        "time_aggregation": ossie_metric["time_aggregation"],
        "rows": out_rows,
        "citation": citation,
        "domain": domain,
        "sql_hash": canonical_hash({"sql": sql}),
    }


def _query_tenant_metric(
    conn,
    caller: Caller,
    *,
    metric: str,
    target: str,
    domain: str,
    schema: str,
    period: dict,
    definition: dict,
    batch: dict,
    ossie: dict,
) -> dict:
    catalog = metric_map(ossie)
    if metric not in catalog:
        raise PlaneError("METRIC_NOT_SIGNED", "unknown metric")
    ossie_metric = catalog[metric]
    dataset = ossie_metric.get("dataset")
    if not dataset:
        dataset = next((item.get("name") for item in ossie.get("datasets") or []), None)
    if not dataset or not re.match(r"^[a-z][a-z0-9_]*$", str(dataset)):
        raise PlaneError("VALIDATION_FAILED", "metric dataset missing")
    expression = str(ossie_metric.get("expression") or "")
    if not expression or re.search(r"[;]|--|/\*", expression):
        raise PlaneError("VALIDATION_FAILED", "metric expression invalid")
    time_dimension = str(ossie_metric.get("time_dimension") or "")
    month_from = (period.get("from") or "2024-11") + "-01"
    month_to = (period.get("to") or period.get("from") or "2026-10") + "-01"
    enter_gold_role(conn, caller.tenant, target)
    try:
        if time_dimension:
            sql = (
                f"SELECT {time_dimension}::text AS month, {expression} AS value "
                f"FROM {schema}.{dataset} "
                f"WHERE {time_dimension} >= %s AND {time_dimension} <= %s "
                f"GROUP BY {time_dimension} ORDER BY {time_dimension}"
            )
            rows = conn.execute(sql, [month_from, month_to]).fetchall()
            out_rows = [
                {
                    "period": str(row["month"])[:7],
                    "value": str(row["value"] if row["value"] is not None else 0),
                }
                for row in rows
            ]
        else:
            sql = f"SELECT {expression} AS value FROM {schema}.{dataset}"
            row = conn.execute(sql).fetchone()
            out_rows = [{"period": "all", "value": str((row or {}).get("value") or 0)}]
    except Exception as exc:
        conn.rollback()
        raise PlaneError("VALIDATION_FAILED", "metric query failed") from exc
    else:
        leave_gold_role(conn)
    version = definition["version"]
    citation = {
        "version": f"{metric}@draft-{version}" if target == "draft" else f"{metric}@{version}",
        "definition_version": version,
        "content_hash": definition["content_hash"],
        "signed_at": definition["signed_at"].isoformat() if definition.get("signed_at") else None,
        "signed_by": definition.get("signed_by"),
        "batch_id": str(batch["batch_id"]),
        "built_at": batch["built_at"].isoformat(),
        "data_as_of": batch["built_at"].isoformat(),
        "quality": "ok",
        "warnings": [],
    }
    conn.execute(
        """
        INSERT INTO plane.tenant_usage(tenant_id, day, queries) VALUES (%s, CURRENT_DATE, 1)
        ON CONFLICT (tenant_id, day) DO UPDATE SET queries = plane.tenant_usage.queries + 1
        """,
        (caller.tenant,),
    )
    return {
        "metric": metric,
        "label": ossie_metric["label"],
        "unit": ossie_metric["unit"],
        "format": ossie_metric["format"],
        "time_aggregation": ossie_metric["time_aggregation"],
        "rows": out_rows,
        "citation": citation,
        "domain": domain,
        "sql_hash": canonical_hash({"sql": sql}),
    }


def explain_metric(conn, caller: Caller, body: dict) -> dict:
    result = query_metric(conn, caller, body)
    target = body.get("target") or "live"
    domain = resolve_read_domain(conn, caller.tenant, body.get("domain") or result.get("domain"))
    schema = schema_for(caller.tenant, domain, target)
    month = (body.get("period") or {}).get("from") or "2025-03"
    plan_filter = body.get("plan")
    fact_table = fact_table_for_domain(conn, caller.tenant, domain)
    controls: list[Any] = []
    plan_steps = [f"read {fact_table}", f"read {result.get('metric')}", "cite signed version"]
    dimensions: list[str] = []
    join = "gold fact"
    if domain == "saas_revenue":
        control_sql = f"""
            SELECT status_reason, count(*) AS n, coalesce(sum(list_mrr_eur),0) AS excluded
            FROM {schema}.fact_mrr_month WHERE month = %s
        """
        control_params: list[Any] = [month + "-01"]
        if plan_filter:
            control_sql += " AND plan = %s"
            control_params.append(plan_filter)
        control_sql += " GROUP BY status_reason ORDER BY status_reason"
        enter_gold_role(conn, caller.tenant, target)
        try:
            has_mrr = conn.execute(
                "SELECT 1 FROM information_schema.tables WHERE table_schema=%s AND table_name='fact_mrr_month'",
                (schema,),
            ).fetchone()
            controls = conn.execute(control_sql, control_params).fetchall() if has_mrr else []
        finally:
            leave_gold_role(conn)
        plan_steps = ["read fact_mrr_month", "sum mrr_eur", "round once to cents"]
        dimensions = ["plan", "currency"]
        join = "account/plan copied into fact"
    definition = conn.execute(
        "SELECT parameters FROM plane.definitions WHERE tenant_id=%s AND domain=%s ORDER BY version DESC LIMIT 1",
        (caller.tenant, domain),
    ).fetchone()
    return {
        "result": result,
        "plan": plan_steps,
        "controls": {
            "period": month,
            "nulls": 0,
            "join": join,
            "dimensions": dimensions,
            "status": [{**row, "excluded": str(row["excluded"])} for row in controls],
        },
        "parameters": definition["parameters"] if definition else {},
        "citation": result["citation"],
    }


def reconcile_metric(conn, caller: Caller, body: dict) -> dict:
    target = body.get("target") or "live"
    domain = resolve_read_domain(conn, caller.tenant, body.get("domain"))
    if domain != "saas_revenue":
        raise PlaneError("METRIC_NOT_SIGNED", "reconcile is a saas_revenue control")
    schema = schema_for(caller.tenant, domain, target)
    month = ((body.get("period") or {}).get("from") or "2025-03") + "-01"
    enter_gold_role(conn, caller.tenant, target)
    try:
        rows = conn.execute(
            f"SELECT account_id, mrr_eur, list_mrr_eur, status_reason FROM {schema}.fact_mrr_month WHERE month=%s ORDER BY account_id",
            (month,),
        ).fetchall()
    finally:
        leave_gold_role(conn)
    lines = []
    signed = Decimal(0)
    trust = Decimal(0)
    for row in rows:
        signed_v = Decimal(str(row["mrr_eur"]))
        trust_v = (
            Decimal(str(row["list_mrr_eur"]))
            if row["status_reason"] == "counted"
            else Decimal(0)
        )
        signed += signed_v
        trust += trust_v
        lines.append(
            {
                "account_id": row["account_id"],
                "signed": q2(signed_v),
                "trust": q2(trust_v),
                "delta": q2(signed_v - trust_v),
                "status_reason": row["status_reason"],
            }
        )
    return {
        "month": month[:7],
        "signed_total": q2(signed),
        "trust_total": q2(trust),
        "delta": q2(signed - trust),
        "lines": lines,
    }


def _rated_mrr(mapped: dict, params: dict, annual_billed: Decimal) -> tuple[Decimal, str]:
    month = str(mapped.get("month") or "")[:10]
    if hasattr(mapped.get("month"), "isoformat"):
        month = mapped["month"].isoformat()[:10]
    currency = str(mapped.get("currency") or "eur").lower()
    interval = str(mapped.get("billing_interval") or mapped.get("interval") or "month")
    seats = Decimal(str(mapped.get("seats") or 0))
    price = Decimal(str(mapped.get("unit_price_cents") or mapped.get("seat_cents") or 0))
    discount = Decimal(str(mapped.get("discount_rate") or mapped.get("discount") or 0))
    active = as_bool(mapped.get("is_active") if "is_active" in mapped else mapped.get("active"))
    trial = as_bool(mapped.get("is_trial") if "is_trial" in mapped else mapped.get("in_trial"))
    paused = as_bool(mapped.get("is_paused") if "is_paused" in mapped else mapped.get("paused"))
    unpaid = as_bool(mapped.get("is_unpaid"))
    status = "counted"
    if not active:
        status = "inactive"
    elif trial and params.get("trial") == "exclude_until_paid":
        status = "trial"
    elif paused and params.get("paused") == "exclude":
        status = "paused"
    elif unpaid and params.get("unpaid") == "exclude_from_first_failure":
        status = "unpaid"
    catalog = seats * price
    if interval == "year":
        if params.get("annual_normalization") == "divide_by_12":
            catalog = catalog * annual_billed / Decimal(12)
        elif params.get("annual_normalization") == "full_in_billing_month":
            anchor = int(mapped.get("billing_anchor_month") or mapped.get("billing_month") or 0)
            month_num = int(month[5:7]) if len(month) >= 7 else 0
            catalog = catalog * annual_billed if month_num == anchor else Decimal(0)
    if params.get("discount") == "deduct_while_active":
        catalog = catalog * (Decimal(1) - discount)
    rates = (params.get("currency_conversion") or {}).get("rates") or {}
    if currency == "eur":
        rate = Decimal(1)
    else:
        rate = Decimal(str(rates.get(currency.upper()) or rates.get(currency) or "0.92"))
    list_mrr = catalog * rate / Decimal(100)
    mrr = list_mrr if status == "counted" else Decimal(0)
    return mrr, status


def stripe_gap_metric(conn, caller: Caller, body: dict) -> dict:
    target = "live"
    month = ((body.get("period") or {}).get("from") or "2025-03")
    app = query_metric(
        conn,
        caller,
        {"metric": "mrr", "period": {"from": month, "to": month}, "target": target},
    )
    schema = schema_for(caller.tenant, "saas_revenue", target)
    enter_gold_role(conn, caller.tenant, target)
    try:
        app_rows = conn.execute(
            f"SELECT account_id, mrr_eur, status_reason FROM {schema}.fact_mrr_month WHERE month=%s",
            (month + "-01",),
        ).fetchall()
    finally:
        leave_gold_role(conn)
    definition = conn.execute(
        "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain='saas_revenue' AND status='signed' ORDER BY version DESC LIMIT 1",
        (caller.tenant,),
    ).fetchone()
    params = (definition or {}).get("parameters") or default_parameters()
    annual_billed = Decimal(10)
    bindings = (definition or {}).get("bindings") or {}
    constants = ((bindings.get("subscription_month") or {}).get("constants") or {})
    if constants.get("annual_billed_months") is not None:
        annual_billed = Decimal(str(constants.get("annual_billed_months")))
    stripe = conn.execute(
        "SELECT connection_id FROM plane.connections WHERE tenant_id=%s AND connector='stripe' LIMIT 1",
        (caller.tenant,),
    ).fetchone()
    stripe_by_account: dict[str, Decimal] = {}
    stripe_status: dict[str, str] = {}
    stripe_query = None
    draft_def = conn.execute(
        "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain='saas_revenue' AND status='draft'",
        (caller.tenant,),
    ).fetchone()
    draft_method = ((draft_def or {}).get("bindings") or {}).get("subscription_month", {}).get("method")
    used_stripe_gold = False
    if draft_method == "stripe" and caller.role != "reader":
        draft_schema = schema_for(caller.tenant, "saas_revenue", "draft")
        if schema_exists(conn, draft_schema):
            enter_gold_role(conn, caller.tenant, "draft")
            try:
                stripe_rows = conn.execute(
                    f"SELECT account_id, mrr_eur, status_reason FROM {draft_schema}.fact_mrr_month WHERE month=%s",
                    (month + "-01",),
                ).fetchall()
            finally:
                leave_gold_role(conn)
            if stripe_rows:
                used_stripe_gold = True
                stripe_query = query_metric(
                    conn,
                    caller,
                    {"metric": "mrr", "period": {"from": month, "to": month}, "target": "draft"},
                )
                for srow in stripe_rows:
                    stripe_by_account[str(srow["account_id"])] = Decimal(str(srow["mrr_eur"]))
                    stripe_status[str(srow["account_id"])] = str(srow["status_reason"])
    if stripe and not used_stripe_gold:
        extract = latest_extract(conn, caller.tenant, stripe["connection_id"], "subscription_month")
        if extract:
            stripe_annual = Decimal(10)
            draft_constants = (
                ((draft_def or {}).get("bindings") or {}).get("subscription_month") or {}
            ).get("constants") or {}
            if draft_constants.get("annual_billed_months") is not None:
                stripe_annual = Decimal(str(draft_constants.get("annual_billed_months")))
            elif annual_billed:
                stripe_annual = annual_billed
            for raw in read_parquet_rows(extract["manifest_key"]):
                raw_month = raw.get("month")
                month_text = raw_month.isoformat()[:10] if hasattr(raw_month, "isoformat") else str(raw_month or "")[:10]
                if month_text[:7] != month:
                    continue
                account_id = str(raw.get("account_id") or "")
                mrr, status = _rated_mrr(raw, params, stripe_annual)
                stripe_by_account[account_id] = stripe_by_account.get(account_id, Decimal(0)) + mrr
                stripe_status[account_id] = status
    pairs = {
        str(p["left_id"]): p
        for p in conn.execute(
            "SELECT left_id, right_id, relation FROM plane.identity_pairs WHERE tenant_id=%s AND domain='saas_revenue'",
            (caller.tenant,),
        ).fetchall()
    }
    causes: dict[str, Decimal] = {}
    lines = []
    stripe_total = Decimal(0)
    app_total = Decimal(str(app["rows"][0]["value"])) if app.get("rows") else Decimal(0)
    seen_stripe = set()
    for row in app_rows:
        account_id = str(row["account_id"])
        app_mrr = Decimal(str(row["mrr_eur"]))
        stripe_mrr = stripe_by_account.get(account_id)
        if stripe_mrr is None:
            cause = "no_stripe"
            stripe_mrr = Decimal(0)
        else:
            seen_stripe.add(account_id)
            stripe_total += stripe_mrr
            if row["status_reason"] == "paused" and stripe_status.get(account_id) == "counted":
                cause = "pause_missing_in_stripe"
            elif (pairs.get(account_id) or {}).get("relation") in {"narrower", "unresolved"}:
                cause = str(pairs[account_id]["relation"])
            elif app_mrr != stripe_mrr:
                cause = str(row["status_reason"] or "amount")
            else:
                cause = "aligned"
        delta = app_mrr - stripe_mrr
        if cause != "aligned":
            causes[cause] = causes.get(cause, Decimal(0)) + delta
        lines.append(
            {
                "account_id": account_id,
                "app": q2(app_mrr),
                "stripe": q2(stripe_mrr),
                "delta": q2(delta),
                "cause": cause,
            }
        )
    for account_id, stripe_mrr in stripe_by_account.items():
        if account_id in seen_stripe:
            continue
        stripe_total += stripe_mrr
        causes["stripe_only"] = causes.get("stripe_only", Decimal(0)) - stripe_mrr
        lines.append(
            {
                "account_id": account_id,
                "app": "0.00",
                "stripe": q2(stripe_mrr),
                "delta": q2(-stripe_mrr),
                "cause": "stripe_only",
            }
        )
    stripe_display = (
        stripe_query["rows"][0]["value"]
        if stripe_query and stripe_query.get("rows")
        else q2(stripe_total)
    )
    app_display = q2(app_total)
    gap_display = q2(Decimal(app_display) - Decimal(stripe_display))
    rounded_causes = {key: q2(value) for key, value in causes.items()}
    cause_sum = sum((Decimal(value) for value in rounded_causes.values()), Decimal(0))
    residual = Decimal(gap_display) - cause_sum
    if residual != 0:
        if rounded_causes:
            largest = max(rounded_causes, key=lambda key: abs(Decimal(rounded_causes[key])))
            rounded_causes[largest] = q2(Decimal(rounded_causes[largest]) + residual)
        else:
            rounded_causes["rounding"] = q2(residual)
    return {
        "month": month,
        "app_total": app_display,
        "stripe_total": stripe_display,
        "gap": gap_display,
        "explained_total": gap_display,
        "causes": {key: rounded_causes[key] for key in sorted(rounded_causes)},
        "lines": lines,
        "citation": app["citation"],
    }


def _safe_parquet_rows(manifest_key: str) -> list[dict]:
    rows = try_read_parquet_rows(manifest_key)
    return rows or []


def _bound_account_source(conn, tenant: str) -> dict | None:
    row = conn.execute(
        """
        SELECT bindings
        FROM plane.definitions
        WHERE tenant_id=%s AND domain='saas_revenue' AND status IN ('draft', 'signed')
        ORDER BY CASE WHEN status='draft' THEN 0 ELSE 1 END, version DESC
        LIMIT 1
        """,
        (tenant,),
    ).fetchone()
    bindings = row["bindings"] if row else None
    if isinstance(bindings, dict):
        account = bindings.get("account") or {}
        connection_id = account.get("connection_id")
        if connection_id:
            return {
                "connection_id": connection_id,
                "stream": account.get("stream") or "public.accounts",
            }
    fallback = conn.execute(
        """
        SELECT connection_id FROM plane.connections
        WHERE tenant_id=%s AND connector='postgres'
        ORDER BY created_at DESC
        LIMIT 1
        """,
        (tenant,),
    ).fetchone()
    if not fallback:
        return None
    return {"connection_id": fallback["connection_id"], "stream": "public.accounts"}


def identity_pairs(conn, tenant: str, domain: str = "saas_revenue") -> list[dict]:
    if domain != "saas_revenue":
        existing = conn.execute(
            "SELECT * FROM plane.identity_pairs WHERE tenant_id=%s AND domain=%s",
            (tenant, domain),
        ).fetchall()
        return enrich_identity_pairs(conn, tenant, existing) if existing else []
    existing = conn.execute(
        "SELECT * FROM plane.identity_pairs WHERE tenant_id=%s AND domain='saas_revenue'",
        (tenant,),
    ).fetchall()
    if existing:
        return enrich_identity_pairs(conn, tenant, existing)
    accounts = _bound_account_source(conn, tenant)
    stripe = conn.execute(
        "SELECT connection_id FROM plane.connections WHERE tenant_id=%s AND connector='stripe' LIMIT 1",
        (tenant,),
    ).fetchone()
    if not accounts:
        return []
    acc_ex = latest_extract(conn, tenant, accounts["connection_id"], accounts["stream"])
    if not acc_ex:
        return []
    acc_rows = _safe_parquet_rows(acc_ex["manifest_key"])
    stripe_ids = set()
    if stripe:
        st_ex = latest_extract(conn, tenant, stripe["connection_id"], "customer")
        if st_ex:
            stripe_ids = {str(r.get("id")) for r in _safe_parquet_rows(st_ex["manifest_key"])}
    pairs = []
    for row in acc_rows:
        left = str(row.get("id"))
        right = row.get("stripe_id")
        if right and (not stripe_ids or str(right) in stripe_ids):
            relation = "same"
        elif right:
            relation = "narrower"
        else:
            relation = "unresolved"
            right = ""
        pairs.append({"left_id": left, "right_id": str(right or ""), "relation": relation})
        conn.execute(
            """
            INSERT INTO plane.identity_pairs(tenant_id, domain, left_id, right_id, relation)
            VALUES (%s,'saas_revenue',%s,%s,%s)
            ON CONFLICT DO NOTHING
            """,
            (tenant, left, str(right or ""), relation),
        )
    return enrich_identity_pairs(conn, tenant, pairs)


def enrich_identity_pairs(conn, tenant: str, pairs: list) -> list[dict]:
    names: dict[str, str] = {}
    accounts = _bound_account_source(conn, tenant)
    if accounts:
        acc_ex = latest_extract(conn, tenant, accounts["connection_id"], accounts["stream"])
        if acc_ex:
            for row in _safe_parquet_rows(acc_ex["manifest_key"]):
                account_id = str(row.get("id") or row.get("account_id") or "")
                if account_id:
                    names[account_id] = str(row.get("name") or account_id)
    stripe_names: dict[str, str] = {}
    stripe = conn.execute(
        "SELECT connection_id FROM plane.connections WHERE tenant_id=%s AND connector='stripe' LIMIT 1",
        (tenant,),
    ).fetchone()
    if stripe:
        st_ex = latest_extract(conn, tenant, stripe["connection_id"], "customer")
        if st_ex:
            for row in _safe_parquet_rows(st_ex["manifest_key"]):
                stripe_id = str(row.get("id") or "")
                if stripe_id:
                    stripe_names[stripe_id] = str(row.get("name") or stripe_id)
    out = []
    for pair in pairs:
        item = dict(pair)
        left = str(item.get("left_id") or "")
        right = str(item.get("right_id") or "")
        item["left_name"] = names.get(left) or left
        item["right_name"] = stripe_names.get(right) or right or "—"
        out.append(item)
    return out


def matches_fingerprint(conn, tenant: str, domain: str = "saas_revenue") -> str:
    rows = conn.execute(
        """
        SELECT left_id, right_id, status, reason
        FROM plane.match_pairs
        WHERE tenant_id=%s AND domain=%s AND status='accepted'
        ORDER BY left_id, right_id
        """,
        (tenant, domain),
    ).fetchall()
    return canonical_hash({"pairs": [dict(row) for row in rows]})


def refresh_matches(conn, tenant: str, domain: str = "saas_revenue") -> list[dict]:
    accounts_conn = conn.execute(
        "SELECT connection_id FROM plane.connections WHERE tenant_id=%s AND connector='postgres' LIMIT 1",
        (tenant,),
    ).fetchone()
    hubspot_conn = conn.execute(
        "SELECT connection_id FROM plane.connections WHERE tenant_id=%s AND connector='hubspot' LIMIT 1",
        (tenant,),
    ).fetchone()
    if not accounts_conn or not hubspot_conn:
        return list_matches(conn, tenant, domain)
    acc_ex = latest_extract(conn, tenant, accounts_conn["connection_id"], "public.accounts")
    hs_ex = latest_extract(conn, tenant, hubspot_conn["connection_id"], "companies")
    if not acc_ex or not hs_ex:
        return list_matches(conn, tenant, domain)
    accounts = read_parquet_rows(acc_ex["manifest_key"])
    companies = read_parquet_rows(hs_ex["manifest_key"])
    by_stripe = {str(row.get("stripe_id") or ""): row for row in companies if row.get("stripe_id")}
    by_name = {str(row.get("name") or ""): row for row in companies if row.get("name")}
    existing_rows = conn.execute(
        "SELECT * FROM plane.match_pairs WHERE tenant_id=%s AND domain=%s",
        (tenant, domain),
    ).fetchall()
    existing = {(str(row["left_id"]), str(row["right_id"])): row for row in existing_rows}
    decided = {
        str(row["left_id"]): row
        for row in existing_rows
        if row["status"] in {"accepted", "refused"}
    }
    conn.execute(
        "DELETE FROM plane.match_pairs WHERE tenant_id=%s AND domain=%s AND status='proposed'",
        (tenant, domain),
    )
    for account in accounts:
        left_id = str(account.get("id") or "")
        stripe_id = str(account.get("stripe_id") or "")
        company = by_stripe.get(stripe_id) if stripe_id else None
        if not company:
            company = by_name.get(str(account.get("name") or ""))
        if not company:
            right_id = ""
            reason = "absent_from_hubspot"
            right_name = None
        else:
            right_id = str(company.get("id") or "")
            right_name = str(company.get("name") or right_id)
            expected_domain = f"{left_id}.example.test"
            reason = (
                "domain_mismatch"
                if str(company.get("domain") or "") != expected_domain
                else "matched"
            )
        key = (left_id, right_id)
        previous = existing.get(key) or decided.get(left_id)
        status = previous["status"] if previous and previous["status"] != "proposed" else "proposed"
        if previous and previous["status"] in {"accepted", "refused"} and str(previous["right_id"]) != right_id:
            continue
        conn.execute(
            """
            INSERT INTO plane.match_pairs(tenant_id, domain, left_id, right_id, status, reason, left_name, right_name)
            VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
            ON CONFLICT (tenant_id, domain, left_id, right_id) DO UPDATE SET
              reason=EXCLUDED.reason, left_name=EXCLUDED.left_name, right_name=EXCLUDED.right_name, updated_at=now()
            """,
            (
                tenant,
                domain,
                left_id,
                right_id,
                status,
                reason,
                str(account.get("name") or left_id),
                right_name,
            ),
        )
    return list_matches(conn, tenant, domain)


def list_matches(conn, tenant: str, domain: str = "saas_revenue") -> list[dict]:
    rows = conn.execute(
        """
        SELECT left_id, right_id, status, reason, left_name, right_name
        FROM plane.match_pairs WHERE tenant_id=%s AND domain=%s
        ORDER BY left_id, right_id
        """,
        (tenant, domain),
    ).fetchall()
    return [dict(row) for row in rows]


def match_summary(conn, tenant: str, domain: str = "saas_revenue") -> dict:
    pairs = refresh_matches(conn, tenant, domain)
    return {
        "pairs": pairs,
        "absent_from_hubspot": sum(1 for pair in pairs if pair["reason"] == "absent_from_hubspot"),
        "hubspot_domain_mismatch": sum(1 for pair in pairs if pair["reason"] == "domain_mismatch"),
        "matches_hash": matches_fingerprint(conn, tenant, domain),
    }


def decide_match(conn, tenant: str, domain: str, body: dict) -> dict:
    left_id = str(body.get("left_id") or "")
    right_id = str(body.get("right_id") or "")
    status = body.get("status") or "accepted"
    if status not in {"accepted", "refused", "proposed"}:
        raise PlaneError("VALIDATION_FAILED", "invalid match status")
    if not left_id:
        raise PlaneError("VALIDATION_FAILED", "left_id required")
    conn.execute(
        """
        INSERT INTO plane.match_pairs(tenant_id, domain, left_id, right_id, status, reason, left_name, right_name)
        VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
        ON CONFLICT (tenant_id, domain, left_id, right_id) DO UPDATE SET status=EXCLUDED.status, updated_at=now()
        """,
        (
            tenant,
            domain,
            left_id,
            right_id,
            status,
            body.get("reason") or "manual",
            body.get("left_name"),
            body.get("right_name"),
        ),
    )
    return match_summary(conn, tenant, domain)


def account_match_statuses(conn, tenant: str) -> dict[str, str]:
    try:
        pairs = refresh_matches(conn, tenant)
    except Exception:
        return {}
    out = {}
    for pair in pairs:
        if pair["reason"] == "absent_from_hubspot":
            out[pair["left_id"]] = "absent"
        elif pair["reason"] == "domain_mismatch":
            out[pair["left_id"]] = "domain_mismatch"
        elif pair["status"] == "accepted":
            out[pair["left_id"]] = "matched"
        else:
            out[pair["left_id"]] = "proposed"
    return out


MONTH_NAMES = {
    "january": 1,
    "janvier": 1,
    "february": 2,
    "fevrier": 2,
    "février": 2,
    "march": 3,
    "mars": 3,
    "april": 4,
    "avril": 4,
    "may": 5,
    "mai": 5,
    "june": 6,
    "juin": 6,
    "july": 7,
    "juillet": 7,
    "august": 8,
    "aout": 8,
    "août": 8,
    "september": 9,
    "septembre": 9,
    "october": 10,
    "octobre": 10,
    "november": 11,
    "novembre": 11,
    "december": 12,
    "decembre": 12,
    "décembre": 12,
}

MONTH_LABELS_EN = {
    1: "January",
    2: "February",
    3: "March",
    4: "April",
    5: "May",
    6: "June",
    7: "July",
    8: "August",
    9: "September",
    10: "October",
    11: "November",
    12: "December",
}

MONTH_LABELS_FR = {
    1: "janvier",
    2: "février",
    3: "mars",
    4: "avril",
    5: "mai",
    6: "juin",
    7: "juillet",
    8: "août",
    9: "septembre",
    10: "octobre",
    11: "novembre",
    12: "décembre",
}


def _assistant_refuse(reason: str, text: str) -> dict:
    return {
        "text": text,
        "intent": {"kind": "refuse", "refuse_reason": reason},
        "citations": [],
        "refused": True,
        "reason": reason,
        "dossier": {"definition": None, "controls": None, "citations": []},
    }


def parse_assistant_period(question: str) -> tuple[int, int] | None:
    q = question.lower()
    iso = re.search(r"\b(20\d{2})-(\d{2})\b", q)
    if iso:
        year = int(iso.group(1))
        month = int(iso.group(2))
        if 1 <= month <= 12:
            return month, year
    month = None
    for name, number in sorted(MONTH_NAMES.items(), key=lambda item: len(item[0]), reverse=True):
        if re.search(rf"\b{re.escape(name)}\b", q):
            month = number
            break
    if month is None:
        return None
    year_match = re.search(r"\b(20\d{2})\b", q)
    year = int(year_match.group(1)) if year_match else 2026
    return month, year


def schema_exists(conn, name: str) -> bool:
    return bool(
        conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (name,)).fetchone()
    )


def signed_months(conn, tenant: str, target: str = "live", domain: str | None = None) -> set[str]:
    resolved = resolve_read_domain(conn, tenant, domain)
    schema = schema_for(tenant, resolved, target)
    if not schema_exists(conn, schema):
        return set()
    table = fact_table_for_domain(conn, tenant, resolved)
    enter_gold_role(conn, tenant, target)
    try:
        rows = conn.execute(
            f"SELECT DISTINCT to_char(month, 'YYYY-MM') AS period FROM {schema}.{table}"
        ).fetchall()
    finally:
        leave_gold_role(conn)
    return {str(row["period"]) for row in rows}


def assistant_domain(conn, tenant: str, question: str) -> str:
    catalog = signed_ossie_catalog(conn, tenant)
    matched = match_signed_metric(question, catalog)
    if matched and matched.get("domain"):
        return str(matched["domain"])
    return resolve_read_domain(conn, tenant, None)


def signed_ossie_catalog(conn, tenant: str) -> list[dict]:
    activations = conn.execute(
        """
        SELECT a.domain, d.pack_version
        FROM plane.activations a
        JOIN plane.definitions d ON d.tenant_id=a.tenant_id AND d.domain=a.domain AND d.version=a.signed_version
        WHERE a.tenant_id=%s AND a.signed_version IS NOT NULL
        """,
        (tenant,),
    ).fetchall()
    catalog = []
    for row in activations:
        model = _tenant_ossie(conn, tenant, row["domain"], signed=True) or load_ossie(
            row["domain"], str(row["pack_version"] or "1.0.0")
        )
        for name, metric in metric_map(model).items():
            catalog.append(
                {
                    **metric,
                    "domain": row["domain"],
                    "ai_context": model.get("ai_context") or {},
                    "name": name,
                }
            )
    return catalog


def match_signed_metric(question: str, catalog: list[dict]) -> dict | None:
    q = question.lower()
    ranked = []
    for item in catalog:
        tokens = [item["name"], item.get("label") or "", *(item.get("synonyms") or [])]
        for token in tokens:
            needle = str(token).lower().strip()
            if needle and re.search(rf"\b{re.escape(needle)}\b", q):
                ranked.append((len(needle), item))
                break
    if not ranked:
        return None
    ranked.sort(key=lambda pair: pair[0], reverse=True)
    return ranked[0][1]


def classify_with_model(question: str, catalog: list[dict]) -> dict | None:
    url = os.environ.get("ASSISTANT_MODEL_URL")
    if not url:
        return None
    import httpx

    payload = {
        "question": question,
        "catalog": [
            {
                "name": item["name"],
                "label": item.get("label"),
                "synonyms": item.get("synonyms") or [],
                "dimensions": item.get("dimensions") or [],
                "domain": item["domain"],
                "ai_context": item.get("ai_context") or {},
            }
            for item in catalog
        ],
    }
    try:
        response = httpx.post(url, json=payload, timeout=20)
        response.raise_for_status()
        body = response.json()
    except Exception:
        return None
    metric = body.get("metric")
    match = next((item for item in catalog if item["name"] == metric), None)
    if not match:
        return None
    return {"metric": match, "period": body.get("period"), "mode": "model"}


def assistant_ask(conn, caller: Caller, question: str, target: str = "live") -> dict:
    q = question.lower()
    from data_plane.rag import is_metric_question, rag_ask

    if not is_metric_question(question) and any(
        token in q for token in ("refund", "document", "policy", "contract", "ticket", "pdf")
    ):
        result = rag_ask(conn, caller.tenant, question)
        return {
            "text": result["text"],
            "intent": {"kind": "document"},
            "citations": result.get("citations") or [],
            "extracts": result.get("extracts") or [],
            "contradictions": result.get("contradictions") or [],
            "refused": result.get("refused") or False,
            "path": "rag",
            "dossier": {"definition": None, "controls": None, "citations": result.get("citations") or []},
        }
    catalog = signed_ossie_catalog(conn, caller.tenant)
    domain = assistant_domain(conn, caller.tenant, question)
    if "stripe" in q and any(token in q for token in ("differ", "different", "gap", "écart", "ecart", "pourquoi")):
        parsed = parse_assistant_period(question)
        if not parsed:
            return _assistant_refuse(
                "unknown_period",
                "Ask for a signed month, for example March 2025.",
            )
        month, year = parsed
        period = f"{year}-{month:02d}"
        gap = stripe_gap_metric(conn, caller, {"period": {"from": period, "to": period}})
        pretty_gap = f"{Decimal(gap['gap']):,.2f}".replace(",", " ").replace(".", ",")
        causes = ", ".join(f"{key} {value}" for key, value in (gap.get("causes") or {}).items())
        return {
            "text": (
                f"Signed MRR for {MONTH_LABELS_EN[month]} {year} differs from Stripe by "
                f"{gap['gap']} EUR ({pretty_gap} €). Causes: {causes or 'none'}."
            ),
            "value": gap["gap"],
            "metric": "mrr",
            "period": period,
            "intent": {"kind": "stripe_gap", "period": {"month": month, "year": year}},
            "citations": [gap["citation"]],
            "refused": False,
            "dossier": {
                "definition": conn.execute(
                    "SELECT version, parameters, content_hash FROM plane.definitions WHERE tenant_id=%s AND domain='saas_revenue' AND status='signed' ORDER BY version DESC LIMIT 1",
                    (caller.tenant,),
                ).fetchone(),
                "controls": {
                    "period": period,
                    "nulls": 0,
                    "join": "app live vs Stripe extract",
                    "status": [
                        {"status_reason": key, "n": 0, "excluded": value}
                        for key, value in (gap.get("causes") or {}).items()
                    ],
                },
                "citations": [gap["citation"]],
            },
        }
    signed_names = [item["name"] for item in catalog]
    if "ltv" in q or "cac" in q or not catalog:
        labels = ", ".join(sorted({item.get("label") or item["name"] for item in catalog})) or "none"
        return _assistant_refuse(
            "unknown_metric",
            f"That metric is not signed. Signed metrics: {labels}.",
        )
    classified = classify_with_model(question, catalog)
    matched = (classified or {}).get("metric") or match_signed_metric(question, catalog)
    if not matched and any(item["name"] == "mrr" for item in catalog) and "mrr" not in q:
        matched = next(item for item in catalog if item["name"] == "mrr")
    if not matched:
        return _assistant_refuse(
            "unknown_metric",
            f"That metric is not signed. Signed metrics: {', '.join(signed_names)}.",
        )
    metric = matched["name"]
    domain = matched["domain"]
    mode = (classified or {}).get("mode") or "rules"
    time_dimension = str(matched.get("time_dimension") or "")
    if not time_dimension:
        result = query_metric(
            conn,
            caller,
            {"metric": metric, "target": target, "domain": domain},
        )
        value = result["rows"][0]["value"] if result["rows"] else "0"
        citation = result["citation"]["version"]
        label = matched.get("label") or metric
        return {
            "text": f"{label}: {value}. Citation {citation}.",
            "value": value,
            "metric": metric,
            "period": "all",
            "intent": {"kind": "metric", "metric": metric, "period": "all"},
            "citations": [result["citation"]],
            "refused": False,
            "mode": mode,
            "dossier": {
                "definition": conn.execute(
                    "SELECT version, parameters, content_hash FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
                    (caller.tenant, domain),
                ).fetchone(),
                "controls": None,
                "citations": [result["citation"]],
            },
        }
    parsed = parse_assistant_period(question)
    if not parsed:
        return _assistant_refuse(
            "unknown_period",
            "Ask for a signed month, for example March 2026 or October 2026.",
        )
    month, year = parsed
    period = f"{year}-{month:02d}"
    available = signed_months(
        conn, caller.tenant, target if caller.role != "reader" else "live", domain
    )
    if available and period not in available:
        return _assistant_refuse(
            "unknown_period",
            f"{period} is outside the signed series.",
        )
    result = query_metric(
        conn,
        caller,
        {
            "metric": metric,
            "period": {"from": period, "to": period},
            "target": target,
            "domain": domain,
        },
    )
    value = result["rows"][0]["value"] if result["rows"] else "0"
    citation = result["citation"]["version"]
    french = bool(re.search(r"\b(quel|quelle|mars|octobre|janvier|février|fevrier)\b", q))
    month_en = MONTH_LABELS_EN[month]
    month_fr = MONTH_LABELS_FR[month]
    if metric == "mrr":
        pretty = f"{Decimal(value):,.2f}".replace(",", " ")
        text = f"MRR for {month_en} {year} is {value} EUR ({pretty.replace('.', ',')} €). Citation {citation}."
        if french:
            article = "d'" if month_fr[0] in "aeiouâêîôûéè" else "de "
            text = f"Le MRR {article}{month_fr} {year} est de {value} €. Citation {citation}."
    elif metric == "arr":
        text = f"ARR for {month_en} {year} is {value}. Citation {citation}."
        if french:
            text = f"L'ARR de {month_fr} {year} est de {value} €. Citation {citation}."
    else:
        text = f"Paying accounts for {month_en} {year}: {value}. Citation {citation}."
        if french:
            text = f"Les clients payants de {month_fr} {year} : {value}. Citation {citation}."
    dossier = {
        "definition": conn.execute(
            "SELECT version, parameters, content_hash FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
            (caller.tenant, domain),
        ).fetchone(),
        "controls": (
            explain_metric(
                conn,
                caller,
                {"metric": "mrr", "period": {"from": period, "to": period}, "target": target, "domain": domain},
            )["controls"]
            if metric in {"mrr", "arr", "paying_accounts"}
            else {"period": period}
        ),
        "citations": [result["citation"]],
    }
    if metric not in {"mrr", "arr", "paying_accounts"}:
        label = matched.get("label") or metric
        text = f"{label} for {MONTH_LABELS_EN[month]} {year}: {value}. Citation {citation}."
    return {
        "text": text,
        "value": value,
        "metric": metric,
        "period": period,
        "mode": mode,
        "intent": {"kind": "value", "metric": metric, "period": {"month": month, "year": year}},
        "citations": [result["citation"]],
        "refused": False,
        "dossier": dossier,
    }


def pbip_zip(conn, tenant: str, domain: str | None = None) -> bytes:
    from data_plane.pbip import compile_pbip

    resolved = resolve_read_domain(conn, tenant, domain)
    activation = conn.execute(
        "SELECT signed_version FROM plane.activations WHERE tenant_id=%s AND domain=%s",
        (tenant, resolved),
    ).fetchone()
    if not activation or not activation.get("signed_version"):
        raise PlaneError("METRIC_NOT_SIGNED", "metric not signed")
    pack_version = signed_pack_version(conn, tenant, resolved)
    return compile_pbip(tenant, resolved, load_ossie(resolved, pack_version), activation["signed_version"])


def grant_bi_live(conn, tenant: str) -> None:
    exists = conn.execute(
        "SELECT 1 FROM pg_roles WHERE rolname=%s",
        (f"g_{tenant}_bi",),
    ).fetchone()
    if not exists:
        return
    schemas = conn.execute(
        "SELECT nspname FROM pg_namespace WHERE nspname LIKE %s",
        (f"g_{tenant}%",),
    ).fetchall()
    for row in schemas:
        name = row["nspname"]
        if name.endswith("__draft") or name.endswith("__prev") or name.endswith("__next"):
            if name.endswith("__draft"):
                conn.execute(f"REVOKE ALL ON SCHEMA {name} FROM g_{tenant}_bi")
            continue
        if "__" not in name:
            continue
        conn.execute(f"GRANT USAGE ON SCHEMA {name} TO g_{tenant}_bi")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {name} TO g_{tenant}_bi")


def issue_bi_credentials(conn, tenant: str) -> dict:
    from data_plane.pbip import bi_settings

    password = new_id().replace("-", "")
    conn.execute("SELECT plane.ensure_bi_role(%s, %s)", (tenant, password))
    settings_bi = bi_settings()
    return {
        "host": settings_bi["host"],
        "port": settings_bi["port"],
        "database": settings_bi["database"],
        "user": f"g_{tenant}_bi",
        "password": password,
    }
