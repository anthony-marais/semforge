"""Compile and persist a tenant domain model from a retained Discovery candidate.

Deterministic. No LLM. Never publishes. Never computes a live figure.
"""

from __future__ import annotations

import json
import re
from typing import Any

from data_plane.core import PlaneError, canonical_hash, jsonb, utcnow
from data_plane.discovery import catalog_edges, identifier_columns, stream_concept_id
from data_plane.ossie import validate_ossie
from data_plane.packs import validate_sql

SAFE = re.compile(r"[^a-z0-9_]+")
METRIC_NAME = re.compile(r"^[a-z][a-z0-9_]{1,40}$")
TIME_HINTS = frozenset({"month", "date", "period", "day", "week", "year", "issued_on", "opened_at"})


def ident(value: str, prefix: str = "c") -> str:
    slug = SAFE.sub("_", str(value).lower()).strip("_")
    if not slug:
        slug = prefix
    if slug[0].isdigit():
        slug = f"{prefix}_{slug}"
    return slug[:40]


def quote_ident(name: str) -> str:
    return '"' + str(name).replace('"', '""') + '"'


def metric_id(*parts: str) -> str:
    raw = ident("_".join(part for part in parts if part), "m")
    if not METRIC_NAME.match(raw):
        raw = ident(f"m_{raw}", "m")
    return raw[:41]


def _time_column(columns: list[str], types: dict[str, str]) -> str | None:
    for column in columns:
        lowered = column.lower()
        if types.get(column) == "date" or any(hint == lowered or hint in lowered for hint in TIME_HINTS):
            return column
    return None


def _numeric_columns(columns: list[str], types: dict[str, str]) -> list[str]:
    return [column for column in columns if types.get(column) == "number"]


def _entity_stem(stream: str) -> str:
    leaf = stream_concept_id(stream)
    if leaf.endswith("ies") and len(leaf) > 4:
        return f"{leaf[:-3]}y"
    if leaf.endswith("s") and not leaf.endswith("ss") and len(leaf) > 3:
        return leaf[:-1]
    return leaf


def _profile_for_stream(profiles: list[dict], stream: str) -> dict | None:
    for profile in profiles:
        if profile.get("stream") == stream:
            return profile
    return None


def compile_candidate(candidate: dict, profiles: list[dict]) -> dict:
    domain = ident(
        str(candidate.get("proposed_id") or candidate.get("name") or candidate.get("id") or "discovered_domain"),
        "d",
    )
    streams = []
    seen_streams: set[str] = set()
    for item in list(candidate.get("streams") or []) + list(candidate.get("reference_streams") or []):
        stream = str(item)
        if stream in seen_streams:
            continue
        seen_streams.add(stream)
        streams.append(stream)
    if not streams:
        raise PlaneError("VALIDATION_FAILED", "candidate has no streams")
    concepts = list(candidate.get("concepts") or [])
    covered = {
        str(stream)
        for concept in concepts
        for stream in (concept.get("streams") or [])
    }
    for stream in streams:
        if stream in covered:
            continue
        concepts.append(
            {
                "id": stream_concept_id(stream),
                "name": stream_concept_id(stream).replace("_", " ").title(),
                "kind": "entity",
                "definition": f"Concept candidat nommé depuis le stream {stream}.",
                "streams": [stream],
            }
        )
        covered.add(stream)
    def _properties_for(concept: dict) -> list[dict]:
        existing = list(concept.get("properties") or [])
        if existing:
            rows = []
            for prop in existing:
                rows.append(
                    {
                        "id": ident(str(prop.get("id") or prop.get("name") or "property")),
                        "name": prop.get("name") or prop.get("id"),
                        "definition": prop.get("definition")
                        or f"Propriété retenue de {concept.get('id')}.",
                        "datatype": prop.get("datatype") or "string",
                        "identifier": bool(prop.get("identifier")),
                    }
                )
            return rows
        rows = []
        for stream in concept.get("streams") or streams:
            profile = _profile_for_stream(profiles, stream) or {}
            columns = [str(column) for column in (profile.get("columns") or [])]
            types = dict(profile.get("types") or {})
            ids = set(identifier_columns(columns))
            for column in columns:
                rows.append(
                    {
                        "id": ident(column),
                        "name": column,
                        "definition": f"Propriété retenue depuis {stream}.{column}.",
                        "datatype": types.get(column) or "string",
                        "identifier": column in ids,
                    }
                )
        return rows

    ontology = {
        "id": domain,
        "domain": domain,
        "version": "1",
        "bounded_context": domain,
        "purpose": f"Ontologie tenant retenue depuis le candidat Discovery {candidate.get('id')}.",
        "concepts": [
            {
                "id": ident(str(concept.get("id") or "concept")),
                "name": concept.get("name") or concept.get("id"),
                "kind": concept.get("kind") if concept.get("kind") in {"entity", "time", "concept"} else "entity",
                "definition": concept.get("definition")
                or f"Concept retenu depuis {', '.join(concept.get('streams') or streams)}.",
                "properties": _properties_for(concept),
                "identifiers": list(concept.get("identifiers") or [])
                or [
                    str(prop.get("id") or prop.get("name"))
                    for prop in _properties_for(concept)
                    if prop.get("identifier")
                ],
                "identity": concept.get("identity") or "unresolved",
                "streams": list(concept.get("streams") or []),
            }
            for concept in concepts
        ],
        "relations": [
            {
                "id": ident(str(relation.get("id") or f"{relation.get('from')}_{relation.get('to')}")),
                "from": ident(str(relation.get("from") or "")),
                "to": ident(str(relation.get("to") or "")),
                "type": relation.get("type") or "references",
                "via": ident(str(relation.get("via") or "")) if relation.get("via") else None,
                "statement": relation.get("statement")
                or "Les identifiants restent distincts jusqu’à une décision d’identité humaine.",
            }
            for relation in (candidate.get("relations") or [])
            if relation.get("from") and relation.get("to")
        ],
        "mappings": list(candidate.get("mappings") or []),
        "questions": list(candidate.get("questions") or []),
        "rules": list(candidate.get("rules") or [])
        or [
            "Les identifiants restent distincts. Discovery ne fusionne pas les identités.",
            "Un chiffre se lit uniquement dans le Gold signé via query_metric.",
        ],
        "metric_concepts": [],
        "data_contract": {"expects": [f"Le stream {stream} reste lié avant la construction." for stream in streams]},
    }
    models: dict[str, str] = {}
    objects: list[dict] = []
    datasets: list[dict] = []
    metrics: list[dict] = []
    bindings: dict[str, dict] = {}
    sources: list[dict] = []

    for stream in streams:
        profile = _profile_for_stream(profiles, stream) or {"stream": stream, "columns": [], "types": {}}
        columns = [str(column) for column in (profile.get("columns") or [])]
        types = dict(profile.get("types") or {})
        source_name = ident(stream.replace(".", "_"), "s")
        staging = f"stg_{source_name}"
        select_parts = []
        for column in columns:
            source = f"src.{quote_ident(column)}"
            alias = ident(column)
            if types.get(column) == "number":
                select_parts.append(f"TRY_CAST({source} AS DOUBLE) AS {alias}")
            elif types.get(column) == "date":
                select_parts.append(f"TRY_CAST({source} AS DATE) AS {alias}")
            else:
                select_parts.append(f"{source} AS {alias}")
        select_cols = ", ".join(select_parts) or "1 AS empty_row"
        staging_sql = (
            f"SELECT {select_cols} FROM {{{{ source('bronze', '{source_name}') }}}} AS src"
        )
        models[f"models/staging/{staging}.sql"] = staging_sql
        silver = f"slv_{source_name}"
        ids = identifier_columns(columns)
        grain_source = ids[0] if ids else (columns[0] if columns else "empty_row")
        grain_col = ident(grain_source)
        silver_sql = (
            f"SELECT DISTINCT * FROM {{{{ ref('{staging}') }}}} "
            f"WHERE {grain_col} IS NOT NULL"
        )
        models[f"models/silver/{silver}.sql"] = silver_sql
        sources.append(
            {
                "name": source_name,
                "stream": stream,
                "connection_id": profile.get("connection_id"),
                "columns": columns,
            }
        )
        bindings[source_name] = {
            "connection_id": profile.get("connection_id"),
            "stream": stream,
            "method": "table",
            "columns": {ident(column): column for column in columns},
        }
        concept = next(
            (
                item
                for item in concepts
                if stream in (item.get("streams") or [])
            ),
            {"id": stream_concept_id(stream), "kind": "entity"},
        )
        concept_id = ident(str(concept.get("id") or stream_concept_id(stream)))
        stream_id = ident(source_name, "s")
        time_col = _time_column(columns, types)
        attrs = [ident(column) for column in columns] or ["empty_row"]
        domain_edges = [
            edge
            for edge in catalog_edges(
                [_profile_for_stream(profiles, item) or {"stream": item, "columns": []} for item in streams]
            )
            if edge["from_stream"] in streams and edge["to_stream"] in streams
        ]
        outgoing = [edge for edge in domain_edges if edge["from_stream"] == stream]
        referenced = {edge["to_stream"] for edge in domain_edges}
        stem = ident(_entity_stem(stream), "e")
        if time_col or concept.get("kind") == "time" or (outgoing and stream not in referenced):
            object_id = ident(f"fact_{stem}", "f")
            kind = "fact"
            grain = [grain_col, "period"] if grain_col != "period" else ["period"]
            period_sql = (
                f"CAST(date_trunc('month', CAST(f.{ident(time_col)} AS DATE)) AS DATE)"
                if time_col
                else "DATE '1970-01-01'"
            )
            select_attrs = ", ".join(f"f.{attr}" for attr in attrs)
            joins = []
            for index, edge in enumerate(outgoing):
                target_profile = _profile_for_stream(profiles, edge["to_stream"]) or {}
                target_source = ident(str(edge["to_stream"]).replace(".", "_"), "s")
                target_silver = f"slv_{target_source}"
                alias = f"d{index}"
                left = ident(str(edge["column"]))
                right_cols = [str(column) for column in (target_profile.get("columns") or [])]
                right_ids = identifier_columns(right_cols)
                right = ident(str(edge.get("ref_column") or (right_ids[0] if right_ids else left)))
                joins.append(
                    f"LEFT JOIN {{{{ ref('{target_silver}') }}}} AS {alias} "
                    f"ON f.{left} = {alias}.{right}"
                )
            gold_sql = (
                f"SELECT {select_attrs}, {period_sql} AS period "
                f"FROM {{{{ ref('{silver}') }}}} AS f"
                + ((" " + " ".join(joins)) if joins else "")
            )
        else:
            object_id = ident(f"dim_{stem}", "d")
            kind = "dimension"
            grain = [grain_col]
            gold_sql = (
                "SELECT DISTINCT "
                + ", ".join(attr for attr in attrs)
                + f" FROM {{{{ ref('{silver}') }}}}"
            )
        models[f"models/gold/{object_id}.sql"] = gold_sql
        objects.append(
            {
                "id": object_id,
                "kind": kind,
                "concept": concept_id,
                "grain": grain,
                "attributes": attrs + (["period"] if kind == "fact" and "period" not in attrs else []),
                "dbt_model": object_id,
                "ossie_dataset": object_id,
            }
        )
        datasets.append(
            {
                "name": object_id,
                "source": object_id,
                "primary_key": grain,
                "description": f"{kind} compilé depuis {stream}.",
                "fields": [
                    {
                        "name": attr,
                        "datatype": "date" if attr == "period" or types.get(attr) == "date" else (
                            "decimal" if types.get(attr) == "number" else "string"
                        ),
                        "expression": {"dialect": "ANSI_SQL", "sql": attr},
                    }
                    for attr in (attrs + (["period"] if kind == "fact" and "period" not in attrs else []))
                ],
            }
        )
        dim_fields = [attr for attr in attrs if attr != grain_col][:8]
        count_name = metric_id(stream_id, "count")
        metrics.append(
            _metric(
                count_name,
                f"Nombre de {concept_id}",
                "count(*)",
                object_id,
                "period" if kind == "fact" else "",
                dimensions=dim_fields,
            )
        )
        if ids:
            distinct_name = metric_id(stream_id, "distinct")
            metrics.append(
                _metric(
                    distinct_name,
                    f"Distincts de {concept_id}",
                    f"count(distinct {grain_col})",
                    object_id,
                    "period" if kind == "fact" else "",
                    dimensions=dim_fields,
                )
            )
        id_columns = set(ids)
        for column in _numeric_columns(columns, types):
            if column in id_columns:
                continue
            sum_name = metric_id(stream_id, "sum", ident(column))
            metrics.append(
                _metric(
                    sum_name,
                    f"Somme de {column}",
                    f"sum({ident(column)})",
                    object_id,
                    "period" if kind == "fact" else "",
                    unit="number",
                    fmt="number",
                    dimensions=dim_fields,
                )
            )
        ontology["metric_concepts"].append(
            {
                "id": count_name,
                "name": f"Nombre de {concept_id}",
                "definition": f"Nombre de lignes de {concept_id}. L’Ossie signé nomme le calcul.",
            }
        )

    canonical = {
        "id": domain,
        "version": "1",
        "domain": domain,
        "objects": objects,
    }
    for metric in metrics:
        metric["review"] = "generic"
        metric["signed_ready"] = False
    ossie = {
        "version": "1",
        "name": domain,
        "status": "draft",
        "review": "generic_metrics",
        "description": (
            f"Ossie tenant compilé depuis le candidat Discovery {candidate.get('id')}. "
            "Les métriques génériques restent un brouillon. Une formule métier n’entre qu’après relecture."
        ),
        "ai_context": {
            "instructions": "Répondre uniquement avec le modèle signé : entités, records, métriques. Ne jamais inventer un chiffre. Citer la version et la lignée."
        },
        "datasets": datasets,
        "metrics": metrics,
    }
    _validate_compiled(ontology, canonical, ossie, models, domain)
    return {
        "domain": domain,
        "ontology": ontology,
        "canonical": canonical,
        "ossie": ossie,
        "models": models,
        "bindings": bindings,
        "sources": sources,
        "ontology_hash": canonical_hash(ontology),
        "canonical_hash": canonical_hash(canonical),
        "ossie_hash": canonical_hash(ossie),
        "models_hash": canonical_hash({"models": models}),
    }


def _metric(
    name: str,
    label: str,
    expression: str,
    dataset: str,
    time_dimension: str,
    unit: str = "count",
    fmt: str = "number",
    dimensions: list[str] | None = None,
) -> dict:
    return {
        "name": name,
        "description": label,
        "expression": {"dialect": "ANSI_SQL", "sql": expression},
        "custom_extensions": [
            {
                "vendor_name": "Semforge",
                "data": json.dumps(
                    {
                        "label": {"en": label, "fr": label},
                        "format": fmt,
                        "unit": unit,
                        "time_dimension": time_dimension,
                        "time_aggregation": "sum",
                        "dimensions": list(dimensions or []),
                        "dataset": dataset,
                    }
                ),
            }
        ],
    }


def _validate_compiled(ontology: dict, canonical: dict, ossie: dict, models: dict[str, str], domain: str) -> None:
    if not canonical.get("objects"):
        raise PlaneError("VALIDATION_FAILED", "canonical model has no objects")
    concept_ids = {item["id"] for item in ontology.get("concepts") or []}
    model_names = {path.rsplit("/", 1)[-1].removesuffix(".sql") for path in models}
    datasets = {item["name"] for item in ossie.get("datasets") or []}
    for item in canonical["objects"]:
        if item["concept"] not in concept_ids:
            raise PlaneError("VALIDATION_FAILED", f"canonical concept missing {item['concept']}")
        if item["dbt_model"] not in model_names:
            raise PlaneError("VALIDATION_FAILED", f"canonical dbt model missing {item['dbt_model']}")
        if item["ossie_dataset"] not in datasets:
            raise PlaneError("VALIDATION_FAILED", f"canonical Ossie dataset missing {item['ossie_dataset']}")
    for path, sql in models.items():
        check = validate_sql(sql.replace("{{", "").replace("}}", ""))
        if not check["ok"] and check.get("reason") != "select_only":
            # dbt refs are not SELECT-only until compiled; still refuse writes.
            stripped = sql.lower()
            if any(token in stripped for token in ("insert", "update", "delete", "drop", "alter")):
                raise PlaneError("VALIDATION_FAILED", f"{path} is not select-only")
    validate_ossie(ossie, domain)
    blob = json.dumps({"ontology": ontology, "canonical": canonical, "ossie": ossie}, default=str)
    if re.search(r"(?<![\d.])\d+[.,]\d{2}(?!\d)", blob):
        raise PlaneError("VALIDATION_FAILED", "tenant model must not contain figures")


def load_domain_model(conn, tenant: str, domain: str, status: str | None = None) -> dict | None:
    if status:
        row = conn.execute(
            """
            SELECT * FROM plane.domain_models
            WHERE tenant_id=%s AND domain=%s AND status=%s
            ORDER BY version DESC LIMIT 1
            """,
            (tenant, domain, status),
        ).fetchone()
    else:
        row = conn.execute(
            """
            SELECT * FROM plane.domain_models
            WHERE tenant_id=%s AND domain=%s
            ORDER BY CASE status WHEN 'draft' THEN 0 ELSE 1 END, version DESC
            LIMIT 1
            """,
            (tenant, domain),
        ).fetchone()
    return dict(row) if row else None


def list_domain_models(conn, tenant: str) -> list[dict]:
    rows = conn.execute(
        """
        SELECT DISTINCT ON (domain) *
        FROM plane.domain_models
        WHERE tenant_id=%s
        ORDER BY domain, CASE status WHEN 'draft' THEN 0 ELSE 1 END, version DESC
        """,
        (tenant,),
    ).fetchall()
    return [dict(row) for row in rows]


def tenant_pack_view(model: dict) -> dict:
    ossie = model["ossie"] if isinstance(model.get("ossie"), dict) else json.loads(model["ossie"])
    canonical = model["canonical"] if isinstance(model.get("canonical"), dict) else json.loads(model["canonical"])
    sources = []
    ontology = model["ontology"] if isinstance(model.get("ontology"), dict) else json.loads(model["ontology"])
    inputs = {}
    for concept in ontology.get("concepts") or []:
        for stream in concept.get("streams") or []:
            source_name = ident(str(stream).replace(".", "_"), "s")
            inputs[source_name] = {
                "required": True,
                "columns": {},
            }
    if not inputs:
        models = model["models"] if isinstance(model.get("models"), dict) else json.loads(model["models"])
        for path in models:
            name = path.rsplit("/", 1)[-1].removesuffix(".sql")
            if name.startswith("stg_"):
                inputs[name.removeprefix("stg_")] = {"required": True, "columns": {}}
    if not inputs:
        for item in canonical.get("objects") or []:
            inputs[item["id"]] = {"required": True, "columns": {}}
    metrics = [metric["name"] for metric in ossie.get("metrics") or []]
    return {
        "id": model["domain"],
        "version": str(model.get("version") or 1),
        "title": {"en": model["domain"], "fr": model["domain"]},
        "description": {"en": "Tenant domain model", "fr": "Modèle de domaine tenant"},
        "inputs": inputs,
        "parameters": {},
        "metrics": metrics,
        "reports": [],
        "models": [
            {"path": path, "name": path.rsplit("/", 1)[-1].removesuffix(".sql"), "kind": path.split("/")[1]}
            for path in (model["models"] if isinstance(model.get("models"), dict) else json.loads(model["models"]))
        ],
        "pack_yaml": json.dumps({"id": model["domain"], "version": str(model.get("version") or 1)}, indent=2),
        "tenant": True,
        "suggestions": list(ontology.get("questions") or []),
        "ontology_hash": model.get("ontology_hash"),
        "canonical_hash": model.get("canonical_hash"),
        "ossie_hash": model.get("ossie_hash"),
        "sources": sources,
    }


def retain_candidate(conn, tenant: str, candidate_id: str, actor: str, profiles: list[dict]) -> dict:
    run = conn.execute(
        """
        SELECT * FROM plane.ontology_runs
        WHERE tenant_id=%s
        ORDER BY created_at DESC LIMIT 1
        """,
        (tenant,),
    ).fetchone()
    if not run:
        raise PlaneError("NOT_FOUND", "ontology run missing")
    candidates = run.get("domain_candidates") or []
    candidate = next((item for item in candidates if item.get("id") == candidate_id), None)
    if not candidate:
        raise PlaneError("NOT_FOUND", "domain candidate not found")
    resolved_profiles = []
    for profile in profiles:
        item = dict(profile)
        if not item.get("connection_id"):
            row = conn.execute(
                """
                SELECT c.connection_id
                FROM plane.streams s
                JOIN plane.connections c ON c.connection_id = s.connection_id
                WHERE c.tenant_id=%s AND s.stream=%s AND s.selected
                LIMIT 1
                """,
                (tenant, item.get("stream")),
            ).fetchone()
            if row:
                item["connection_id"] = str(row["connection_id"])
        resolved_profiles.append(item)
    compiled = compile_candidate(candidate, resolved_profiles)
    domain = compiled["domain"]
    existing = conn.execute(
        """
        SELECT coalesce(max(version), 0) AS version
        FROM plane.domain_models
        WHERE tenant_id=%s AND domain=%s
        """,
        (tenant, domain),
    ).fetchone()
    version = int(existing["version"] or 0) + 1
    conn.execute(
        """
        DELETE FROM plane.domain_models
        WHERE tenant_id=%s AND domain=%s AND status='draft'
        """,
        (tenant, domain),
    )
    conn.execute(
        """
        INSERT INTO plane.domain_models(
          tenant_id, domain, version, status, retained_from, ontology, canonical, ossie, models,
          ontology_hash, canonical_hash, ossie_hash, models_hash, created_by, created_at
        ) VALUES (%s,%s,%s,'draft',%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
        """,
        (
            tenant,
            domain,
            version,
            candidate_id,
            jsonb(compiled["ontology"]),
            jsonb(compiled["canonical"]),
            jsonb(compiled["ossie"]),
            jsonb(compiled["models"]),
            compiled["ontology_hash"],
            compiled["canonical_hash"],
            compiled["ossie_hash"],
            compiled["models_hash"],
            actor,
            utcnow(),
        ),
    )
    conn.execute(
        """
        INSERT INTO plane.activations(tenant_id, domain, status, activated_by, activated_at)
        VALUES (%s,%s,'active',%s, now())
        ON CONFLICT (tenant_id, domain) DO UPDATE SET status='active'
        """,
        (tenant, domain, actor),
    )
    draft = conn.execute(
        "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
        (tenant, domain),
    ).fetchone()
    from data_plane.core import content_hash

    definition = {
        "domain": domain,
        "pack_version": str(version),
        "bindings": compiled["bindings"],
        "parameters": {},
        "metrics_meta": {
            "ontology_hash": compiled["ontology_hash"],
            "canonical_hash": compiled["canonical_hash"],
            "ossie_hash": compiled["ossie_hash"],
            "models_hash": compiled["models_hash"],
        },
    }
    digest = content_hash(definition)
    if draft:
        conn.execute(
            """
            UPDATE plane.definitions
            SET pack_version=%s, bindings=%s, parameters=%s, metrics_meta=%s, content_hash=%s
            WHERE tenant_id=%s AND domain=%s AND status='draft'
            """,
            (
                str(version),
                jsonb(compiled["bindings"]),
                jsonb({}),
                jsonb(definition["metrics_meta"]),
                digest,
                tenant,
                domain,
            ),
        )
    else:
        last = conn.execute(
            "SELECT coalesce(max(version),0) AS v FROM plane.definitions WHERE tenant_id=%s AND domain=%s",
            (tenant, domain),
        ).fetchone()
        conn.execute(
            """
            INSERT INTO plane.definitions(
              tenant_id, domain, version, status, pack_version, bindings, parameters, metrics_meta, content_hash, created_by, created_at
            ) VALUES (%s,%s,%s,'draft',%s,%s,%s,%s,%s,%s, now())
            """,
            (
                tenant,
                domain,
                int(last["v"]) + 1,
                str(version),
                jsonb(compiled["bindings"]),
                jsonb({}),
                jsonb(definition["metrics_meta"]),
                digest,
                actor,
            ),
        )
    conn.execute(
        """
        INSERT INTO plane.pack_drafts(tenant_id, domain, pack_yaml, models, updated_by, updated_at)
        VALUES (%s,%s,%s,%s,%s, now())
        ON CONFLICT (tenant_id, domain) DO UPDATE
        SET pack_yaml=EXCLUDED.pack_yaml, models=EXCLUDED.models, updated_by=EXCLUDED.updated_by, updated_at=now()
        """,
        (
            tenant,
            domain,
            json.dumps({"id": domain, "version": str(version), "metrics": [m["name"] for m in compiled["ossie"]["metrics"]]}),
            jsonb(compiled["models"]),
            actor,
        ),
    )
    return {
        "domain": domain,
        "version": version,
        "retained_from": candidate_id,
        "ontology_hash": compiled["ontology_hash"],
        "canonical_hash": compiled["canonical_hash"],
        "ossie_hash": compiled["ossie_hash"],
        "models_hash": compiled["models_hash"],
        "bindings": compiled["bindings"],
        "metrics": [metric["name"] for metric in compiled["ossie"]["metrics"]],
        "activated": True,
        "published": False,
    }
