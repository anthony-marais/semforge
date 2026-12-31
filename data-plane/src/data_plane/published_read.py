"""Published Gold reads: entity lookup, records, answer lineage.

Code reads the signed model. No live source. No invented figure.
"""

from __future__ import annotations

import json
import re
from typing import Any

from data_plane.core import Caller, PlaneError
from data_plane.engine import (
    enter_gold_role,
    jsonable,
    leave_gold_role,
    resolve_read_domain,
    schema_for,
)
from data_plane.tenant_domain import load_domain_model

SAFE_IDENT = re.compile(r"^[a-z][a-z0-9_]*$")
IDENTIFIER_TOKEN = re.compile(
    r"\b([A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_]+|[A-Za-z]{2,}\d+[A-Za-z0-9_]*)\b"
)
QUOTED_VALUE = re.compile(r"[«\"']([^\"']+)[»\"']")


def published_identifier(question: str) -> str | None:
    """Return a published grain key if the question names one."""
    quoted = QUOTED_VALUE.search(question or "")
    if quoted and quoted.group(1).strip():
        return quoted.group(1).strip()
    for match in IDENTIFIER_TOKEN.finditer(question or ""):
        return match.group(1)
    return None


def _as_dict(value: object) -> dict:
    if isinstance(value, dict):
        return value
    if isinstance(value, str):
        return json.loads(value)
    return {}


def _require_published(conn, caller: Caller, domain: str, target: str) -> tuple[dict, dict, dict]:
    if target == "draft" and caller.role == "reader":
        raise PlaneError("METRIC_NOT_SIGNED", "draft forbidden")
    activation = conn.execute(
        "SELECT * FROM plane.activations WHERE tenant_id=%s AND domain=%s",
        (caller.tenant, domain),
    ).fetchone()
    if not activation:
        raise PlaneError("METRIC_NOT_SIGNED", "model not signed")
    if target == "live" and not activation.get("signed_version"):
        raise PlaneError("METRIC_NOT_SIGNED", "model not signed")
    model = load_domain_model(conn, caller.tenant, domain, "signed" if target != "draft" else None)
    if not model and target == "draft":
        model = load_domain_model(conn, caller.tenant, domain)
    if not model:
        raise PlaneError("METRIC_NOT_SIGNED", "tenant model missing")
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
    return model, dict(batch), dict(definition)


def _citation(definition: dict, batch: dict, target: str, label: str) -> dict:
    version = definition["version"]
    return {
        "version": f"{label}@draft-{version}" if target == "draft" else f"{label}@{version}",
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


def answer_lineage(
    conn,
    tenant: str,
    domain: str,
    *,
    dataset: str,
    column: str | None = None,
    key: str | None = None,
    definition: dict | None = None,
    batch: dict | None = None,
) -> dict:
    model = load_domain_model(conn, tenant, domain) or {}
    ontology = _as_dict(model.get("ontology"))
    canonical = _as_dict(model.get("canonical"))
    obj = next((item for item in (canonical.get("objects") or []) if item.get("id") == dataset), None)
    concept_id = (obj or {}).get("concept")
    mapping = next(
        (
            item
            for item in (ontology.get("mappings") or [])
            if item.get("concept") == concept_id and (not column or item.get("property") == column)
        ),
        None,
    )
    concept = next(
        (item for item in (ontology.get("concepts") or []) if item.get("id") == concept_id),
        None,
    )
    bindings = (definition or {}).get("bindings") or {}
    source = None
    stream = (mapping or {}).get("stream")
    concept_streams = [str(item) for item in ((concept or {}).get("streams") or [])]
    if not stream and concept_streams:
        stream = concept_streams[0]
    for name, binding in bindings.items():
        if stream and binding.get("stream") == stream:
            source = {"input": name, "connection_id": binding.get("connection_id"), "stream": binding.get("stream")}
            break
        if name and name in str(dataset):
            source = {"input": name, "connection_id": binding.get("connection_id"), "stream": binding.get("stream")}
            stream = stream or binding.get("stream")
            break
    if not source and bindings:
        name, binding = next(iter(bindings.items()))
        source = {"input": name, "connection_id": binding.get("connection_id"), "stream": binding.get("stream")}
        stream = stream or binding.get("stream")
    return {
        "source": source,
        "stream": stream,
        "key": key,
        "mapping": mapping,
        "concept": concept_id,
        "model": dataset,
        "column": column,
        "version": (definition or {}).get("version"),
        "content_hash": (definition or {}).get("content_hash"),
        "batch_id": str((batch or {}).get("batch_id")) if batch else None,
        "ontology_hash": model.get("ontology_hash"),
    }


def _dataset_for_concept(canonical: dict, concept: str | None) -> dict | None:
    objects = list(canonical.get("objects") or [])
    if concept:
        match = next((item for item in objects if item.get("concept") == concept or item.get("id") == concept), None)
        if match:
            return match
    return objects[0] if objects else None


def relation_via(relation: dict, record: dict, other_obj: dict) -> str:
    via = str(relation.get("via") or "")
    if via and SAFE_IDENT.match(via):
        return via
    statement = str(relation.get("statement") or "")
    match = re.search(r"via ([a-z][a-z0-9_]*)", statement)
    if match and SAFE_IDENT.match(match.group(1)):
        return match.group(1)
    other_concept = str(relation.get("to") or "")
    guesses = [
        f"{other_concept}_id",
        f"{str(relation.get('from') or '')}_id",
        "id",
    ]
    attributes = {str(item) for item in (other_obj.get("attributes") or [])}
    for guess in guesses:
        if guess in record or guess in attributes:
            return guess
    return ""


def related_join(
    relation: dict,
    current_concept: str | None,
    record: dict,
    current_obj: dict,
    other_obj: dict,
) -> tuple[str, str] | None:
    via = relation_via(relation, record, other_obj)
    if not via or not SAFE_IDENT.match(via):
        return None
    current_grain = [str(item) for item in (current_obj.get("grain") or []) if SAFE_IDENT.match(str(item))]
    other_grain = [str(item) for item in (other_obj.get("grain") or []) if SAFE_IDENT.match(str(item))]
    if relation.get("from") == current_concept and via in record and record[via] is not None:
        other_key = other_grain[0] if other_grain else "id"
        if SAFE_IDENT.match(other_key):
            return other_key, str(record[via])
    if relation.get("to") == current_concept:
        current_key = current_grain[0] if current_grain else "id"
        if current_key in record and record[current_key] is not None:
            return via, str(record[current_key])
    return None


def lookup_entity(conn, caller: Caller, body: dict) -> dict:
    target = body.get("target") or "live"
    domain = resolve_read_domain(conn, caller.tenant, body.get("domain"))
    model, batch, definition = _require_published(conn, caller, domain, target)
    canonical = _as_dict(model.get("canonical"))
    ontology = _as_dict(model.get("ontology"))
    dataset = body.get("dataset")
    concept = body.get("concept")
    obj = None
    if dataset and SAFE_IDENT.match(str(dataset)):
        obj = next((item for item in (canonical.get("objects") or []) if item.get("id") == dataset), None)
    if not obj:
        obj = _dataset_for_concept(canonical, concept)
    if not obj:
        raise PlaneError("NOT_FOUND", "published entity missing")
    table = obj["id"]
    grain = list(obj.get("grain") or [])
    key_col = body.get("key") or (grain[0] if grain else None)
    if key_col and not SAFE_IDENT.match(str(key_col)):
        raise PlaneError("VALIDATION_FAILED", "unknown key")
    schema = schema_for(caller.tenant, domain, target)
    enter_gold_role(conn, caller.tenant, target)
    try:
        if body.get("value") is not None and key_col:
            row = conn.execute(
                f"SELECT * FROM {schema}.{table} WHERE {key_col}::text = %s LIMIT 1",
                (str(body["value"]),),
            ).fetchone()
        else:
            row = conn.execute(f"SELECT * FROM {schema}.{table} LIMIT 1").fetchone()
        related = []
        record = {key: jsonable(value) for key, value in dict(row).items()} if row else None
        if record:
            for relation in ontology.get("relations") or []:
                other = None
                if relation.get("from") == obj.get("concept"):
                    other = relation.get("to")
                elif relation.get("to") == obj.get("concept"):
                    other = relation.get("from")
                if not other:
                    continue
                other_obj = _dataset_for_concept(canonical, other)
                if not other_obj:
                    continue
                other_table = other_obj["id"]
                rows = []
                join = related_join(relation, obj.get("concept"), record, obj, other_obj)
                if join:
                    other_key, value = join
                    rows = conn.execute(
                        f"SELECT * FROM {schema}.{other_table} WHERE {other_key}::text = %s LIMIT 20",
                        (value,),
                    ).fetchall()
                related.append(
                    {
                        "concept": other,
                        "dataset": other_table,
                        "relation": relation.get("type"),
                        "identity": "unresolved",
                        "rows": [{key: jsonable(value) for key, value in dict(item).items()} for item in rows],
                    }
                )
    finally:
        leave_gold_role(conn)
    if not record:
        raise PlaneError("NOT_FOUND", "entity not found in published model")
    citation = _citation(definition, batch, target, table)
    lineage = answer_lineage(
        conn,
        caller.tenant,
        domain,
        dataset=table,
        column=key_col,
        key=str(record.get(key_col)) if key_col else None,
        definition=definition,
        batch=batch,
    )
    citation["lineage"] = lineage
    return {
        "domain": domain,
        "dataset": table,
        "concept": obj.get("concept"),
        "record": record,
        "related": related,
        "identity": next(
            (
                concept.get("identity")
                for concept in (ontology.get("concepts") or [])
                if concept.get("id") == obj.get("concept")
            ),
            "unresolved",
        ),
        "citation": citation,
        "lineage": lineage,
    }


def query_records(conn, caller: Caller, body: dict) -> dict:
    target = body.get("target") or "live"
    domain = resolve_read_domain(conn, caller.tenant, body.get("domain"))
    model, batch, definition = _require_published(conn, caller, domain, target)
    canonical = _as_dict(model.get("canonical"))
    dataset = body.get("dataset")
    obj = None
    if dataset and SAFE_IDENT.match(str(dataset)):
        obj = next((item for item in (canonical.get("objects") or []) if item.get("id") == dataset), None)
    if not obj:
        obj = _dataset_for_concept(canonical, body.get("concept"))
    if not obj:
        raise PlaneError("NOT_FOUND", "published dataset missing")
    table = obj["id"]
    attributes = [str(item) for item in (obj.get("attributes") or []) if SAFE_IDENT.match(str(item))]
    filters = body.get("filters") or {}
    group_by = [str(item) for item in (body.get("group_by") or []) if str(item) in attributes]
    limit = min(max(int(body.get("limit") or 20), 1), 50)
    schema = schema_for(caller.tenant, domain, target)
    where = []
    params: list[Any] = []
    for key, value in filters.items():
        if key not in attributes or value is None:
            continue
        where.append(f"{key}::text = %s")
        params.append(str(value))
    period = body.get("period") or {}
    time_col = "period" if "period" in attributes else None
    if time_col and (period.get("from") or period.get("to")):
        if period.get("from"):
            where.append(f"{time_col} >= %s")
            params.append(f"{period['from']}-01")
        if period.get("to") or period.get("from"):
            where.append(f"{time_col} <= %s")
            params.append(f"{period.get('to') or period.get('from')}-01")
    where_sql = (" WHERE " + " AND ".join(where)) if where else ""
    enter_gold_role(conn, caller.tenant, target)
    try:
        if group_by:
            dim_sql = ", ".join(group_by)
            sql = (
                f"SELECT {dim_sql}, count(*) AS n FROM {schema}.{table}{where_sql} "
                f"GROUP BY {dim_sql} ORDER BY n DESC LIMIT {limit}"
            )
            rows = conn.execute(sql, params).fetchall()
        else:
            sql = f"SELECT * FROM {schema}.{table}{where_sql} LIMIT {limit}"
            rows = conn.execute(sql, params).fetchall()
    finally:
        leave_gold_role(conn)
    serialized = [{key: jsonable(value) for key, value in dict(row).items()} for row in rows]
    citation = _citation(definition, batch, target, table)
    lineage = answer_lineage(
        conn,
        caller.tenant,
        domain,
        dataset=table,
        column=group_by[0] if group_by else None,
        definition=definition,
        batch=batch,
    )
    citation["lineage"] = lineage
    return {
        "domain": domain,
        "dataset": table,
        "rows": serialized,
        "group_by": group_by,
        "citation": citation,
        "lineage": lineage,
    }


def published_catalog(conn, tenant: str, domain: str | None = None) -> dict:
    resolved = resolve_read_domain(conn, tenant, domain)
    model = load_domain_model(conn, tenant, resolved, "signed")
    if not model:
        return {"domain": resolved, "objects": [], "concepts": [], "metrics": []}
    canonical = _as_dict(model.get("canonical"))
    ontology = _as_dict(model.get("ontology"))
    ossie = _as_dict(model.get("ossie"))
    return {
        "domain": resolved,
        "objects": canonical.get("objects") or [],
        "concepts": ontology.get("concepts") or [],
        "relations": ontology.get("relations") or [],
        "questions": ontology.get("questions") or [],
        "metrics": [item.get("name") for item in (ossie.get("metrics") or [])],
    }
