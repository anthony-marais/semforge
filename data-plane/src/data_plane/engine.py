"""Extract, build, Gold publish, query_metric, identity, assistant."""

from __future__ import annotations

import hashlib
import io
import json
import os
import re
from datetime import date, datetime
from typing import Any

import pyarrow as pa
import pyarrow.parquet as pq

from data_plane.connectors import (
    connectors,
    discover,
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
from data_plane.ossie import metric_map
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
    if not tenant_model:
        raise PlaneError("VALIDATION_FAILED", "tenant model missing")
    sql_map = dict(tenant_model.get("models") or {})
    _ = version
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
    _ = conn
    _ = tenant
    if requested:
        return requested
    raise PlaneError("VALIDATION_FAILED", "domain required")


def pack_report_ids(pack: dict) -> list[str]:
    reports = [str(item) for item in (pack.get("reports") or []) if item]
    if reports:
        return reports
    return [f"signed_{pack['id']}"]


def list_signed_reports(conn, tenant: str) -> list[dict]:
    out = []
    for domain in signed_domains(conn, tenant):
        tenant_ossie = _tenant_ossie(conn, tenant, domain, signed=True)
        if not tenant_ossie:
            continue
        catalog = metric_map(tenant_ossie)
        out.append(
            {
                "id": f"signed_{domain}",
                "title": domain,
                "domain": domain,
                "metrics": list(catalog),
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
    if not tenant_ossie:
        raise PlaneError("METRIC_NOT_SIGNED", "tenant model missing")
    catalog = metric_map(tenant_ossie)
    for metric in catalog.values():
        if metric.get("dataset"):
            return str(metric["dataset"])
    datasets = tenant_ossie.get("datasets") or []
    if datasets:
        return str(datasets[0].get("name") or datasets[0].get("source") or "gold")
    raise PlaneError("METRIC_NOT_SIGNED", "published dataset missing")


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
        if not tenant_ossie:
            continue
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
    return out


def gold_schema_view(conn, tenant: str, domain: str, target: str) -> dict:
    schema = schema_for(tenant, domain, target)
    exists = conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema,)).fetchone()
    tables = []
    tenant_ossie = _tenant_ossie(conn, tenant, domain)
    if not tenant_ossie:
        raise PlaneError("METRIC_NOT_SIGNED", "tenant model missing")
    if not exists:
        return {"schema": None, "target": target, "tables": [], "built": False}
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
                    "relations": [],
                }
            )
    finally:
        leave_gold_role(conn)
    from data_plane.tenant_domain import load_domain_model

    model = load_domain_model(conn, tenant, domain, "signed" if target != "draft" else None) or load_domain_model(
        conn, tenant, domain
    )
    canonical = model.get("canonical") if isinstance(model, dict) else {}
    ontology = model.get("ontology") if isinstance(model, dict) else {}
    if isinstance(canonical, str):
        canonical = json.loads(canonical)
    if isinstance(ontology, str):
        ontology = json.loads(ontology)
    objects = list((canonical or {}).get("objects") or [])
    concept_tables: dict[str, list[str]] = {}
    for item in objects:
        concept = str(item.get("concept") or "")
        table_id = str(item.get("id") or item.get("dbt_model") or "")
        if concept and table_id:
            concept_tables.setdefault(concept, []).append(table_id)
    by_name = {table["name"]: table for table in tables}
    for relation in (ontology or {}).get("relations") or []:
        via = str(relation.get("via") or "")
        if not via:
            match = re.search(
                r"via ([a-z][a-z0-9_]*)",
                str(relation.get("statement") or ""),
            )
            via = match.group(1) if match else "id"
        lefts = concept_tables.get(str(relation.get("from") or ""), [])
        rights = concept_tables.get(str(relation.get("to") or ""), [])
        for left in lefts:
            for right in rights:
                if left == right or left not in by_name or right not in by_name:
                    continue
                forward = {"on": via, "to": right}
                reverse = {"on": via, "to": left}
                if forward not in by_name[left]["relations"]:
                    by_name[left]["relations"].append(forward)
                if reverse not in by_name[right]["relations"]:
                    by_name[right]["relations"].append(reverse)
    return {"schema": schema, "target": target, "tables": tables, "built": True}


def sql_lineage_parts(sql: str) -> dict[str, list[str]]:
    text = str(sql or "")
    return {
        "sources": re.findall(r"source\(['\"]bronze['\"],\s*['\"]([^'\"]+)['\"]\)", text),
        "refs": re.findall(r"ref\(['\"]([^'\"]+)['\"]\)", text),
        "columns": re.findall(r"\bAS\s+([a-z][a-z0-9_]*)", text, flags=re.IGNORECASE),
    }


def medallion_build_graph(
    bronze_names: list[str],
    gold_tables: list[str],
    compiled: dict | None = None,
) -> tuple[list[dict], list[dict]]:
    compiled = compiled or {}
    nodes: list[dict] = []
    edges: list[dict] = []
    seen: set[str] = set()

    def add_node(node_id: str, kind: str) -> None:
        if node_id in seen:
            return
        seen.add(node_id)
        nodes.append({"id": node_id, "kind": kind, "label": node_id})

    for name in bronze_names:
        bronze_id = f"bronze.{name}"
        staging_id = f"stg_{name}"
        silver_id = f"slv_{name}"
        add_node(bronze_id, "stream")
        add_node(staging_id, "staging")
        add_node(silver_id, "intermediate")
        edges.append({"from": bronze_id, "to": staging_id})
        edges.append({"from": staging_id, "to": silver_id})
    for table in gold_tables:
        add_node(table, "gold")
        sql = (
            compiled.get(table)
            or compiled.get(f"{table}.sql")
            or compiled.get(f"models/gold/{table}.sql")
            or ""
        )
        refs = sql_lineage_parts(sql)["refs"]
        if not refs:
            refs = re.findall(r"\b((?:slv|stg)_[a-z0-9_]+)\b", sql)
        if refs:
            for ref_name in refs:
                kind = (
                    "intermediate"
                    if ref_name.startswith("slv_")
                    else "staging"
                    if ref_name.startswith("stg_")
                    else "gold"
                )
                add_node(ref_name, kind)
                edges.append({"from": ref_name, "to": table})
        else:
            for name in bronze_names:
                edges.append({"from": f"slv_{name}", "to": table})
    return nodes, edges


def complete_build_graph(meta: dict) -> tuple[list[dict], list[dict]]:
    nodes = list(meta.get("nodes") or [])
    edges = list(meta.get("edges") or [])
    kinds = {node.get("kind") for node in nodes}
    if "staging" in kinds and edges:
        return nodes, edges
    compiled = meta.get("sql") or {}
    bronze_names = [
        str(node["id"]).removeprefix("bronze.")
        for node in nodes
        if str(node.get("id") or "").startswith("bronze.")
    ]
    if not bronze_names:
        bronze_names = sorted(
            {
                name
                for sql in compiled.values()
                for name in sql_lineage_parts(str(sql)).get("sources") or []
            }
        )
    gold_tables = [str(node["id"]) for node in nodes if node.get("kind") == "gold"]
    if not gold_tables:
        gold_tables = sorted(
            name.removesuffix(".sql")
            for name in compiled
            if not str(name).startswith(("stg_", "slv_"))
            and "models/" not in str(name)
        )
    return medallion_build_graph(bronze_names, gold_tables, compiled)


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
    for input_name in bindings:
        bronze_id = f"bronze.{input_name}"
        staging_id = f"stg_{input_name}"
        silver_id = f"slv_{input_name}"
        if not any(n["id"] == staging_id for n in nodes):
            nodes.append({"id": staging_id, "kind": "staging", "label": staging_id})
        if not any(n["id"] == silver_id for n in nodes):
            nodes.append({"id": silver_id, "kind": "silver", "label": silver_id})
        edges.append({"from": bronze_id, "to": staging_id})
        edges.append({"from": staging_id, "to": silver_id})
    from data_plane.tenant_domain import load_domain_model

    def as_dict(value: object) -> dict:
        if isinstance(value, dict):
            return value
        if isinstance(value, str):
            return json.loads(value)
        return {}

    tenant_model = load_domain_model(conn, tenant, domain)
    if tenant_model:
        ontology = as_dict(tenant_model.get("ontology"))
        for concept in ontology.get("concepts") or []:
            concept_id = f"ontology.{concept.get('id')}"
            nodes.append({"id": concept_id, "kind": "ontology", "label": concept.get("name") or concept.get("id")})
        for mapping in ontology.get("mappings") or []:
            mapping_id = f"mapping.{mapping.get('stream')}.{mapping.get('column')}"
            nodes.append({"id": mapping_id, "kind": "mapping", "label": mapping.get("property") or mapping.get("column")})
            stream_leaf = str(mapping.get("stream") or "").split(".")[-1]
            bronze_match = next((n["id"] for n in nodes if n["kind"] in {"bronze", "source"} and stream_leaf in str(n.get("label") or n["id"])), None)
            if bronze_match:
                edges.append({"from": bronze_match, "to": mapping_id})
            edges.append({"from": mapping_id, "to": f"ontology.{mapping.get('concept')}"})
        models = as_dict(tenant_model.get("models"))
        compiled = meta.get("sql") or {}
        for path, sql in {**models, **{f"{name}.sql": text for name, text in compiled.items()}}.items():
            stem = str(path).rsplit("/", 1)[-1].removesuffix(".sql")
            parts = sql_lineage_parts(sql)
            for source_name in parts["sources"]:
                bronze_id = f"bronze.{source_name}"
                if not any(n["id"] == stem for n in nodes):
                    nodes.append({"id": stem, "kind": "staging" if stem.startswith("stg_") else "silver", "label": stem})
                edges.append({"from": bronze_id, "to": stem})
            for ref_name in parts["refs"]:
                kind = "silver" if ref_name.startswith("slv_") else "staging"
                if not any(n["id"] == ref_name for n in nodes):
                    nodes.append({"id": ref_name, "kind": kind, "label": ref_name})
                if not any(n["id"] == stem for n in nodes):
                    gold_kind = "gold" if not stem.startswith(("stg_", "slv_")) else ("silver" if stem.startswith("slv_") else "staging")
                    nodes.append({"id": stem, "kind": gold_kind, "label": stem})
                edges.append({"from": ref_name, "to": stem})
            for attr in parts["columns"]:
                column_id = f"column.{stem}.{attr}"
                if not any(n["id"] == column_id for n in nodes):
                    nodes.append({"id": column_id, "kind": "column", "label": attr})
                edges.append({"from": stem, "to": column_id})
        canonical = as_dict(tenant_model.get("canonical"))
        if not (ontology.get("mappings") or []):
            for item in canonical.get("objects") or []:
                concept = next(
                    (row for row in ontology.get("concepts") or [] if row.get("id") == item.get("concept")),
                    None,
                )
                stream = ((concept or {}).get("streams") or [None])[0]
                if not stream:
                    continue
                for attr in item.get("attributes") or []:
                    mapping_id = f"mapping.{stream}.{attr}"
                    if any(n["id"] == mapping_id for n in nodes):
                        continue
                    nodes.append({"id": mapping_id, "kind": "mapping", "label": attr})
                    stream_leaf = str(stream).split(".")[-1]
                    bronze_match = next(
                        (
                            n["id"]
                            for n in nodes
                            if n["kind"] in {"bronze", "source"}
                            and stream_leaf in str(n.get("label") or n["id"])
                        ),
                        None,
                    )
                    if bronze_match:
                        edges.append({"from": bronze_match, "to": mapping_id})
                    edges.append({"from": mapping_id, "to": f"ontology.{item.get('concept')}"})
        for item in canonical.get("objects") or []:
            if not any(n["id"] == item["id"] for n in nodes):
                nodes.append({"id": item["id"], "kind": "gold", "label": item["id"]})
            silver_guess = None
            for input_name in bindings:
                if input_name in str(item.get("id") or ""):
                    silver_guess = f"slv_{input_name}"
                    break
            if silver_guess:
                edges.append({"from": silver_guess, "to": item["id"]})
            for attr in item.get("attributes") or []:
                column_id = f"column.{item['id']}.{attr}"
                if not any(n["id"] == column_id for n in nodes):
                    nodes.append({"id": column_id, "kind": "column", "label": attr})
                edges.append({"from": item["id"], "to": column_id})
                for input_name in bindings:
                    silver_col = f"column.slv_{input_name}.{attr}"
                    if any(n["id"] == silver_col for n in nodes):
                        edges.append({"from": silver_col, "to": column_id})
        if definition:
            pub_id = f"publication.{definition.get('version')}"
            nodes.append({"id": pub_id, "kind": "publication", "label": definition.get("content_hash")})
            for item in canonical.get("objects") or []:
                edges.append({"from": item["id"], "to": pub_id})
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
    if not tenant_model:
        raise PlaneError("VALIDATION_FAILED", "tenant model missing")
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
    columns = [{"name": col["column_name"], "type": col["data_type"]} for col in cols]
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


def proposals(conn, tenant: str) -> list[dict]:
    _ = conn
    _ = tenant
    return []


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
    models = model.get("models") or {}
    if isinstance(models, str):
        models = json.loads(models)
    nodes, edges = medallion_build_graph(
        list(bronze_sources),
        gold_tables,
        {**(models if isinstance(models, dict) else {}), **(dbt_result.get("compiled") or {})},
    )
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
                    "edges": edges,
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
    if not tenant_model:
        raise PlaneError("VALIDATION_FAILED", "tenant model missing")
    return build_tenant_domain(conn, tenant, domain, run_id, target, definition, tenant_model)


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
    group_by = body.get("group_by") or []
    tenant_ossie = _tenant_ossie(conn, caller.tenant, domain, signed=(target != "draft"))
    if not tenant_ossie:
        raise PlaneError("METRIC_NOT_SIGNED", "tenant model missing")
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
        group_by=group_by,
    )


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
    group_by: list | None = None,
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
    has_period = bool(period.get("from") or period.get("to"))
    month_from = f"{period.get('from')}-01" if period.get("from") else None
    month_to = f"{period.get('to') or period.get('from')}-01" if has_period else None
    allowed_dims = [item for item in (ossie_metric.get("dimensions") or []) if re.match(r"^[a-z][a-z0-9_]*$", str(item))]
    dims = [str(item) for item in (group_by or []) if str(item) in allowed_dims]
    enter_gold_role(conn, caller.tenant, target)
    try:
        if dims:
            dim_sql = ", ".join(dims)
            if time_dimension and has_period:
                sql = (
                    f"SELECT {time_dimension}::text AS month, {dim_sql}, {expression} AS value "
                    f"FROM {schema}.{dataset} "
                    f"WHERE {time_dimension} >= %s AND {time_dimension} <= %s "
                    f"GROUP BY {time_dimension}, {dim_sql} ORDER BY {time_dimension}"
                )
                rows = conn.execute(sql, [month_from, month_to]).fetchall()
            elif time_dimension:
                sql = (
                    f"SELECT {time_dimension}::text AS month, {dim_sql}, {expression} AS value "
                    f"FROM {schema}.{dataset} "
                    f"GROUP BY {time_dimension}, {dim_sql} ORDER BY {time_dimension}"
                )
                rows = conn.execute(sql).fetchall()
            else:
                sql = (
                    f"SELECT {dim_sql}, {expression} AS value FROM {schema}.{dataset} "
                    f"GROUP BY {dim_sql}"
                )
                rows = conn.execute(sql).fetchall()
            out_rows = []
            for row in rows:
                item = {
                    "period": str(row["month"])[:7] if time_dimension else "all",
                    "value": str(row["value"] if row["value"] is not None else 0),
                }
                for dim in dims:
                    item[dim] = row.get(dim)
                out_rows.append(item)
        elif time_dimension and has_period:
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
        elif time_dimension:
            sql = (
                f"SELECT {time_dimension}::text AS month, {expression} AS value "
                f"FROM {schema}.{dataset} "
                f"GROUP BY {time_dimension} ORDER BY {time_dimension}"
            )
            rows = conn.execute(sql).fetchall()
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
    try:
        from data_plane.published_read import answer_lineage

        citation["lineage"] = answer_lineage(
            conn,
            caller.tenant,
            domain,
            dataset=str(dataset),
            column=dims[0] if dims else None,
            definition=definition,
            batch=batch,
        )
    except Exception:
        citation["lineage"] = None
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
        "lineage": citation.get("lineage"),
    }


def explain_metric(conn, caller: Caller, body: dict) -> dict:
    result = query_metric(conn, caller, body)
    domain = resolve_read_domain(conn, caller.tenant, body.get("domain") or result.get("domain"))
    month = (body.get("period") or {}).get("from") or "all"
    fact_table = fact_table_for_domain(conn, caller.tenant, domain)
    definition = conn.execute(
        "SELECT parameters FROM plane.definitions WHERE tenant_id=%s AND domain=%s ORDER BY version DESC LIMIT 1",
        (caller.tenant, domain),
    ).fetchone()
    ossie = _tenant_ossie(conn, caller.tenant, domain, signed=True) or {}
    metric = metric_map(ossie).get(result.get("metric") or "") or {}
    return {
        "result": result,
        "plan": [f"read {fact_table}", f"read {result.get('metric')}", "cite signed version"],
        "controls": {
            "period": month,
            "nulls": 0,
            "join": "gold object",
            "dimensions": list(metric.get("dimensions") or []),
            "status": [],
        },
        "parameters": definition["parameters"] if definition else {},
        "citation": result["citation"],
        "lineage": result.get("lineage") or (result.get("citation") or {}).get("lineage"),
    }


def reconcile_metric(conn, caller: Caller, body: dict) -> dict:
    _ = conn
    _ = caller
    _ = body
    raise PlaneError("METRIC_NOT_SIGNED", "reconcile is not a published tenant control")


def stripe_gap_metric(conn, caller: Caller, body: dict) -> dict:
    _ = conn
    _ = caller
    _ = body
    raise PlaneError("METRIC_NOT_SIGNED", "stripe gap is not in the published tenant model")


def identity_pairs(conn, tenant: str, domain: str | None = None) -> list[dict]:
    domain = resolve_read_domain(conn, tenant, domain)
    existing = conn.execute(
        "SELECT * FROM plane.identity_pairs WHERE tenant_id=%s AND domain=%s",
        (tenant, domain),
    ).fetchall()
    if existing:
        return enrich_identity_pairs(conn, tenant, existing, domain)
    from data_plane.tenant_domain import load_domain_model

    model = load_domain_model(conn, tenant, domain)
    raw_ontology = (model or {}).get("ontology") or {}
    ontology = json.loads(raw_ontology) if isinstance(raw_ontology, str) else raw_ontology
    pairs = []
    for concept in ontology.get("concepts") or []:
        streams = list(concept.get("streams") or [])
        if len(streams) < 2:
            continue
        relation = concept.get("identity") or "unresolved"
        if relation not in {"same", "narrower", "unresolved"}:
            relation = "unresolved"
        if relation == "same":
            relation = "unresolved"
        left = streams[0]
        right = streams[1]
        pairs.append({"left_id": left, "right_id": right, "relation": relation})
        conn.execute(
            """
            INSERT INTO plane.identity_pairs(tenant_id, domain, left_id, right_id, relation)
            VALUES (%s,%s,%s,%s,%s)
            ON CONFLICT DO NOTHING
            """,
            (tenant, domain, left, right, relation),
        )
    return enrich_identity_pairs(conn, tenant, pairs, domain)


def enrich_identity_pairs(conn, tenant: str, pairs: list, domain: str | None = None) -> list[dict]:
    _ = conn
    _ = tenant
    _ = domain
    out = []
    for pair in pairs:
        item = dict(pair)
        left = str(item.get("left_id") or "")
        right = str(item.get("right_id") or "")
        item["left_name"] = left
        item["right_name"] = right or "—"
        out.append(item)
    return out


def matches_fingerprint(conn, tenant: str, domain: str) -> str:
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


def refresh_matches(conn, tenant: str, domain: str) -> list[dict]:
    return list_matches(conn, tenant, domain)


def list_matches(conn, tenant: str, domain: str) -> list[dict]:
    rows = conn.execute(
        """
        SELECT left_id, right_id, status, reason, left_name, right_name
        FROM plane.match_pairs WHERE tenant_id=%s AND domain=%s
        ORDER BY left_id, right_id
        """,
        (tenant, domain),
    ).fetchall()
    return [dict(row) for row in rows]


def match_summary(conn, tenant: str, domain: str) -> dict:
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
    _ = conn
    _ = tenant
    return {}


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
        cols = {
            row["column_name"]
            for row in conn.execute(
                """
                SELECT column_name FROM information_schema.columns
                WHERE table_schema=%s AND table_name=%s
                """,
                (schema, table),
            ).fetchall()
        }
        time_col = "period" if "period" in cols else ("month" if "month" in cols else None)
        if not time_col:
            return set()
        rows = conn.execute(
            f"SELECT DISTINCT to_char({time_col}, 'YYYY-MM') AS period FROM {schema}.{table}"
        ).fetchall()
    finally:
        leave_gold_role(conn)
    return {str(row["period"]) for row in rows if row.get("period")}


def assistant_domain(conn, tenant: str, question: str, domain: str | None = None) -> str:
    if domain:
        return resolve_read_domain(conn, tenant, domain)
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
        model = _tenant_ossie(conn, tenant, row["domain"], signed=True)
        if not model:
            continue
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


def assistant_ask(conn, caller: Caller, question: str, target: str = "live", domain: str | None = None) -> dict:
    q = question.lower()
    from data_plane.published_read import (
        lookup_entity,
        published_catalog,
        published_identifier,
        query_records,
    )
    from data_plane.rag import is_metric_question, rag_ask

    if not is_metric_question(question) and any(
        token in q for token in ("refund", "document", "policy", "pdf")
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
    try:
        domain = resolve_read_domain(conn, caller.tenant, domain)
        catalog_view = published_catalog(conn, caller.tenant, domain)
    except PlaneError as exc:
        return _assistant_refuse("not_signed", exc.message)
    concepts = catalog_view.get("concepts") or []
    objects = catalog_view.get("objects") or []
    generic_entity = any(
        token in q
        for token in (
            "fiche",
            "montre",
            "show me",
            "cette ",
            "this ",
            "d'où",
            "d’où",
            "where from",
            "lineage",
            "provenance",
            "vient cette",
            "liste",
            "records",
            "liés",
            "related",
        )
    )
    matched_concept = next(
        (
            item
            for item in concepts
            if str(item.get("id") or "").lower() in q
            or str(item.get("name") or "").lower() in q
        ),
        None,
    )
    if not matched_concept and generic_entity:
        matched_concept = concepts[0] if concepts else None
    matched_object = next(
        (
            item
            for item in objects
            if matched_concept and item.get("concept") == matched_concept.get("id")
        ),
        objects[0] if generic_entity and objects else None,
    )
    identifier = published_identifier(question)

    def lookup_body(obj: dict, concept: dict | None) -> dict:
        body = {
            "domain": domain,
            "dataset": obj["id"],
            "concept": (concept or {}).get("id"),
            "target": target,
        }
        if identifier:
            grain = list(obj.get("grain") or [])
            body["key"] = grain[0] if grain else None
            body["value"] = identifier
        return body

    if any(token in q for token in ("d'où", "d’où", "where from", "lineage", "provenance", "vient cette")):
        if not matched_object:
            return _assistant_refuse("unknown_entity", "No published entity matches that question.")
        try:
            result = lookup_entity(conn, caller, lookup_body(matched_object, matched_concept))
        except PlaneError as exc:
            return _assistant_refuse("unknown_entity", exc.message)
        lineage = result.get("lineage") or {}
        source = (lineage.get("source") or {}).get("stream") or lineage.get("stream")
        return {
            "text": (
                f"Cette valeur vient de {source or 'la source liée'}, "
                f"modèle {lineage.get('model')}, version {lineage.get('version')}."
            ),
            "intent": {"kind": "lineage"},
            "citations": [result["citation"]],
            "lineage": lineage,
            "refused": False,
            "record": result.get("record"),
            "related": result.get("related"),
            "dossier": {"definition": None, "controls": None, "citations": [result["citation"]]},
        }
    if any(token in q for token in ("montre", "fiche", "show me", "this ", "ce client", "cette ")):
        if not matched_object:
            return _assistant_refuse("unknown_entity", "No published entity matches that question.")
        if not identifier:
            result = query_records(
                conn,
                caller,
                {
                    "domain": domain,
                    "dataset": matched_object["id"],
                    "target": target,
                },
            )
            citation = result["citation"]["version"]
            return {
                "text": f"{len(result.get('rows') or [])} fiches publiées. Citation {citation}.",
                "intent": {"kind": "records", "dataset": result.get("dataset")},
                "citations": [result["citation"]],
                "lineage": result.get("lineage"),
                "rows": result.get("rows"),
                "refused": False,
                "dossier": {"definition": None, "controls": None, "citations": [result["citation"]]},
            }
        try:
            result = lookup_entity(conn, caller, lookup_body(matched_object, matched_concept))
        except PlaneError as exc:
            return _assistant_refuse("unknown_entity", exc.message)
        citation = result["citation"]["version"]
        related_n = sum(len(item.get("rows") or []) for item in result.get("related") or [])
        record = result.get("record") or {}
        grain = list(matched_object.get("grain") or [])
        key_name = grain[0] if grain else "id"
        return {
            "text": (
                f"Fiche {result.get('concept')} {key_name}={record.get(key_name)}. "
                f"Liens: {related_n}. Citation {citation}."
            ),
            "intent": {"kind": "entity", "dataset": result.get("dataset")},
            "citations": [result["citation"]],
            "lineage": result.get("lineage"),
            "record": result.get("record"),
            "related": result.get("related"),
            "refused": False,
            "dossier": {"definition": None, "controls": None, "citations": [result["citation"]]},
        }
    if any(token in q for token in ("lié", "lies", "related")):
        mentioned = []
        for item in concepts:
            tokens = [
                str(item.get("id") or "").lower(),
                str(item.get("name") or "").lower(),
            ]
            positions = [q.find(token) for token in tokens if token and token in q]
            if positions:
                mentioned.append((min(positions), item))
        mentioned.sort(key=lambda pair: pair[0])
        mentioned_concepts = [item for _, item in mentioned]
        source_concept = mentioned_concepts[-1] if mentioned_concepts else matched_concept
        source_object = next(
            (
                item
                for item in objects
                if source_concept and item.get("concept") == source_concept.get("id")
            ),
            matched_object,
        )
        if not source_object:
            return _assistant_refuse("unknown_entity", "No published entity matches that question.")
        try:
            result = lookup_entity(conn, caller, lookup_body(source_object, source_concept))
        except PlaneError as exc:
            return _assistant_refuse("unknown_entity", exc.message)
        wanted = next((item for item in mentioned_concepts if item is not source_concept), None)
        related = [
            item
            for item in (result.get("related") or [])
            if not wanted or item.get("concept") == wanted.get("id")
        ]
        rows = [row for item in related for row in (item.get("rows") or [])]
        citation = result["citation"]["version"]
        label = (wanted or {}).get("name") or (wanted or {}).get("id") or "liens"
        return {
            "text": f"{len(rows)} {label} liés. Citation {citation}.",
            "intent": {"kind": "related", "dataset": result.get("dataset")},
            "citations": [result["citation"]],
            "lineage": result.get("lineage"),
            "record": result.get("record"),
            "related": related,
            "rows": rows,
            "refused": False,
            "dossier": {"definition": None, "controls": None, "citations": [result["citation"]]},
        }
    if any(token in q for token in ("liste", "records", "par ")):
        if not matched_object:
            return _assistant_refuse("unknown_entity", "No published dataset matches that question.")
        group_by = []
        for attr in matched_object.get("attributes") or []:
            if str(attr).lower() in q:
                group_by.append(attr)
        result = query_records(
            conn,
            caller,
            {
                "domain": domain,
                "dataset": matched_object["id"],
                "group_by": group_by,
                "target": target,
            },
        )
        citation = result["citation"]["version"]
        return {
            "text": f"{len(result.get('rows') or [])} lignes publiées. Citation {citation}.",
            "intent": {"kind": "records", "dataset": result.get("dataset")},
            "citations": [result["citation"]],
            "lineage": result.get("lineage"),
            "rows": result.get("rows"),
            "refused": False,
            "dossier": {"definition": None, "controls": None, "citations": [result["citation"]]},
        }
    catalog = signed_ossie_catalog(conn, caller.tenant)
    if "ltv" in q or "cac" in q or not catalog:
        labels = ", ".join(sorted({item.get("label") or item["name"] for item in catalog})) or "none"
        objects_labels = ", ".join(item.get("id") or "" for item in objects) or "none"
        return _assistant_refuse(
            "unknown_metric",
            f"That question is not in the published model. Metrics: {labels}. Datasets: {objects_labels}.",
        )
    classified = classify_with_model(question, catalog)
    matched = (classified or {}).get("metric") or match_signed_metric(question, catalog)
    if not matched and any(token in q for token in ("combien", "count", "nombre", "total", "somme")):
        count_metrics = [item for item in catalog if "count" in str(item.get("name") or "")]
        matched = count_metrics[0] if len(count_metrics) == 1 else None
    if not matched:
        labels = ", ".join(sorted({item.get("label") or item["name"] for item in catalog})) or "none"
        return _assistant_refuse(
            "unknown_metric",
            f"That question is not in the published model. Signed metrics: {labels}.",
        )
    metric = matched["name"]
    domain = matched["domain"]
    group_by = [dim for dim in (matched.get("dimensions") or []) if str(dim).lower() in q]
    body = {"metric": metric, "target": target, "domain": domain, "group_by": group_by}
    parsed = parse_assistant_period(question)
    time_dimension = str(matched.get("time_dimension") or "")
    if time_dimension and parsed:
        month, year = parsed
        body["period"] = {"from": f"{year}-{month:02d}", "to": f"{year}-{month:02d}"}
    result = query_metric(conn, caller, body)
    value = result["rows"][0]["value"] if result["rows"] else "0"
    citation = result["citation"]["version"]
    label = matched.get("label") or metric
    return {
        "text": f"{label}: {value}. Citation {citation}.",
        "value": value,
        "metric": metric,
        "period": (body.get("period") or {}).get("from") or "all",
        "mode": (classified or {}).get("mode") or "rules",
        "intent": {"kind": "metric", "metric": metric},
        "citations": [result["citation"]],
        "lineage": result.get("lineage") or (result.get("citation") or {}).get("lineage"),
        "rows": result.get("rows"),
        "refused": False,
        "dossier": {
            "definition": conn.execute(
                "SELECT version, parameters, content_hash FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
                (caller.tenant, domain),
            ).fetchone(),
            "controls": None,
            "citations": [result["citation"]],
        },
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
    tenant_ossie = _tenant_ossie(conn, tenant, resolved, signed=True)
    if not tenant_ossie:
        raise PlaneError("METRIC_NOT_SIGNED", "tenant model missing")
    return compile_pbip(tenant, resolved, tenant_ossie, activation["signed_version"])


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
