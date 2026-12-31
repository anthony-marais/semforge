"""Mapping engine: profile the source catalog, map streams onto domain ontologies, export a draft Ossie.

This job proposes types, properties, links and mappings from sources.
It never activates a domain and never computes a metric figure.
Discovery reads discover columns. Bronze, when present, can verify a claim.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime
from typing import Any

from data_plane.core import jsonb, new_id, utcnow
from data_plane.discovery import discover_domains, discovery_claims
from data_plane.engine import latest_extract, proposals, try_read_parquet_rows
from data_plane.knowledge import concept_hints, knowledge_view

FIGURE_RE = re.compile(r"(?<![\d.])\d+[.,]\d{2}(?!\d)")
IDENTITY_CONCEPTS = frozenset({"account", "crm_company", "accounts", "companies", "customer"})
NARROWER_CONCEPTS = frozenset({"account", "crm_company", "accounts", "companies"})
SHIPPED_PACKS = ("saas_revenue", "ops_health")


def _product_claim(claim: dict) -> bool:
    subject = str(claim.get("subject") or "")
    if claim.get("kind") == "pack_candidate":
        return False
    return not any(subject == pack or subject.startswith(f"{pack}.") for pack in SHIPPED_PACKS)


def _infer_type(values: list[Any]) -> str:
    sample = [value for value in values if value not in (None, "")]
    if not sample:
        return "unknown"
    if all(isinstance(value, (date, datetime)) or _looks_date(value) for value in sample[:20]):
        return "date"
    if all(_looks_number(value) for value in sample[:20]):
        return "number"
    if all(str(value).lower() in {"true", "false", "0", "1", "t", "f"} for value in sample[:20]):
        return "boolean"
    return "string"


def _looks_date(value: Any) -> bool:
    text = str(value)
    return bool(re.match(r"^\d{4}-\d{2}(-\d{2})?", text))


def _looks_number(value: Any) -> bool:
    try:
        float(str(value).replace(",", "."))
        return True
    except ValueError:
        return False


def _normalize_discover_type(raw: object) -> str:
    text = str(raw or "").lower()
    if not text:
        return "unknown"
    if any(token in text for token in ("date", "time")):
        return "date"
    if any(
        token in text
        for token in ("int", "numeric", "decimal", "double", "real", "float", "number")
    ):
        return "number"
    if "bool" in text:
        return "boolean"
    if text in {"unknown", "string"}:
        return text
    return "string"


def catalog_columns(raw_columns: object) -> tuple[list[str], dict[str, str]]:
    names: list[str] = []
    types: dict[str, str] = {}
    columns = raw_columns if isinstance(raw_columns, list) else []
    for column in columns:
        if isinstance(column, dict):
            name = column.get("name")
            if not name:
                continue
            names.append(str(name))
            types[str(name)] = _normalize_discover_type(column.get("type"))
            continue
        names.append(str(column))
        types[str(column)] = "unknown"
    return names, types


def _concept_match(stream: str, columns: list[str]) -> tuple[str, str, int] | None:
    stream_l = stream.lower()
    blob = " ".join([stream, *columns]).lower()
    best: str | None = None
    best_hint = ""
    best_score = 0
    for concept, hints in concept_hints():
        for hint in hints:
            if not hint or hint not in blob:
                continue
            score = len(hint) + (100 if hint in stream_l else 0)
            if score > best_score:
                best = concept
                best_hint = hint
                best_score = score
    if not best:
        from data_plane.discovery import stream_concept_id

        concept = stream_concept_id(stream)
        return concept, stream.split(".")[-1], 30
    return best, best_hint, best_score


def _concept_for(stream: str, columns: list[str]) -> str | None:
    match = _concept_match(stream, columns)
    return match[0] if match else None


def _clamp_confidence(value: int) -> int:
    return max(0, min(100, int(value)))


def _score_to_confidence(score: object) -> int:
    if isinstance(score, bool) or score is None:
        return 0
    if isinstance(score, (int, float)):
        raw = float(score)
        if raw <= 1:
            return _clamp_confidence(round(raw * 100))
        return _clamp_confidence(round(raw))
    return 0


def _claim(
    kind: str,
    subject: str,
    payload: dict,
    status: str,
    evidence: dict,
    provenance: dict,
    confidence: int,
) -> dict:
    return {
        "id": f"{kind}:{subject}",
        "kind": kind,
        "subject": subject,
        "payload": payload,
        "status": status,
        "evidence": evidence,
        "provenance": provenance,
        "confidence": _clamp_confidence(confidence),
    }


def _enrich_claim(claim: dict) -> dict:
    enriched = dict(claim)
    evidence = dict(enriched.get("evidence") or {})
    payload = dict(enriched.get("payload") or {})
    provenance = dict(enriched.get("provenance") or {})
    if not provenance:
        provenance = {
            "connector": evidence.get("connector"),
            "stream": payload.get("stream")
            or (enriched.get("subject") if enriched.get("kind") == "schema" else None),
            "hint": evidence.get("hint"),
            "method": evidence.get("method"),
            "bronze": evidence.get("bronze"),
        }
    if enriched.get("confidence") is None:
        if evidence.get("reason") == "no_candidate":
            confidence = 0
        elif enriched.get("status") == "verified":
            confidence = 80
        else:
            confidence = 40
        enriched["confidence"] = confidence
    else:
        enriched["confidence"] = _clamp_confidence(int(enriched["confidence"]))
    enriched["provenance"] = provenance
    enriched["evidence"] = evidence
    enriched["payload"] = payload
    if enriched.get("kind") == "correspondence" and not payload.get("relation"):
        left_concept = str(payload.get("left_concept") or "")
        right_concept = str(payload.get("right_concept") or "")
        relation, reason = _correspondence_relation(
            left_concept, right_concept, None
        )
        payload["relation"] = relation
        evidence.setdefault("reason", reason)
        enriched["payload"] = payload
        enriched["evidence"] = evidence
    return enriched


def _pair_key(left_stream: str, right_stream: str) -> tuple[str, str]:
    ordered = tuple(sorted((left_stream, right_stream)))
    return ordered[0], ordered[1]


def _related_concepts(left: str, right: str) -> bool:
    if left == right:
        return True
    return left in IDENTITY_CONCEPTS and right in IDENTITY_CONCEPTS


def _identity_validated(identity: dict | None) -> bool:
    if not identity:
        return False
    return bool(identity.get("validated_same") or identity.get("match_accepted"))


def _correspondence_relation(
    left_concept: str,
    right_concept: str,
    identity: dict | None,
) -> tuple[str, str]:
    pair = {left_concept, right_concept}
    if pair <= NARROWER_CONCEPTS and pair & {"crm_company", "companies"} and pair & {"account", "accounts"}:
        return "narrower", "ontology_narrower"
    if {left_concept, right_concept} == {"crm_company", "account"}:
        return "narrower", "ontology_narrower"
    if left_concept == right_concept and _identity_validated(identity):
        return "same", "identity_validated"
    if _identity_validated(identity) and pair <= {"account", "accounts", "customer"}:
        return "same", "identity_validated"
    return "unresolved", "awaiting_identity"


def _correspondence_claim(
    left: dict,
    right: dict,
    identity: dict | None,
) -> dict:
    left_stream, right_stream = _pair_key(left["stream"], right["stream"])
    by_stream = {left["stream"]: left, right["stream"]: right}
    first = by_stream[left_stream]
    second = by_stream[right_stream]
    relation, reason = _correspondence_relation(
        first["concept"], second["concept"], identity
    )
    prefix = (
        "account"
        if "account" in {first["concept"], second["concept"]}
        else first["concept"]
    )
    verified = bool(first.get("verified") and second.get("verified"))
    bronze = bool(first.get("bronze") and second.get("bronze"))
    if relation == "same":
        confidence = 80
    elif relation == "narrower":
        confidence = 70
    else:
        confidence = 40
    return _claim(
        "correspondence",
        f"{prefix}:{left_stream}|{right_stream}",
        {
            "left_stream": left_stream,
            "right_stream": right_stream,
            "left_concept": first["concept"],
            "right_concept": second["concept"],
            "relation": relation,
        },
        "verified" if verified else "draft",
        {
            "reason": reason,
            "bronze": bronze,
        },
        {
            "connector": None,
            "stream": left_stream,
            "hint": None,
            "method": "identity",
            "bronze": bronze,
        },
        confidence,
    )


def _mapped_from_profiles(profiles: list[dict]) -> list[dict]:
    mapped = []
    for profile in profiles:
        match = _concept_match(profile["stream"], profile["columns"])
        if not match:
            continue
        mapped.append(
            {
                "stream": profile["stream"],
                "concept": match[0],
                "verified": bool(profile.get("verified")),
                "bronze": bool(profile.get("bronze")),
                "connector": profile.get("connector"),
            }
        )
    return mapped


def _mapped_from_claims(claims: list[dict]) -> list[dict]:
    schemas = {
        claim["subject"]: claim
        for claim in claims
        if claim.get("kind") == "schema"
    }
    mapped = []
    for claim in claims:
        if claim.get("kind") != "concept":
            continue
        stream = (claim.get("payload") or {}).get("stream")
        if not stream:
            continue
        schema = schemas.get(stream) or {}
        evidence = schema.get("evidence") or claim.get("evidence") or {}
        mapped.append(
            {
                "stream": stream,
                "concept": claim["subject"],
                "verified": schema.get("status") == "verified"
                or claim.get("status") == "verified",
                "bronze": bool(evidence.get("bronze")),
                "connector": evidence.get("connector"),
            }
        )
    return mapped


def build_correspondences(
    mapped: list[dict],
    identity: dict | None = None,
) -> list[dict]:
    claims = []
    seen: set[tuple[str, str]] = set()
    for index, left in enumerate(mapped):
        for right in mapped[index + 1 :]:
            if left["stream"] == right["stream"]:
                continue
            if not _related_concepts(left["concept"], right["concept"]):
                continue
            if left["concept"] not in IDENTITY_CONCEPTS:
                continue
            if right["concept"] not in IDENTITY_CONCEPTS:
                continue
            key = _pair_key(left["stream"], right["stream"])
            if key in seen:
                continue
            seen.add(key)
            claims.append(_correspondence_claim(left, right, identity))
    return claims


def read_mapping_identity(conn, tenant: str) -> dict:
    same = conn.execute(
        """
        SELECT 1 FROM plane.identity_pairs
        WHERE tenant_id=%s AND relation='same'
        LIMIT 1
        """,
        (tenant,),
    ).fetchone()
    accepted = conn.execute(
        """
        SELECT 1 FROM plane.match_pairs
        WHERE tenant_id=%s AND status='accepted'
        LIMIT 1
        """,
        (tenant,),
    ).fetchone()
    return {
        "validated_same": bool(same),
        "match_accepted": bool(accepted),
    }


def profile_sources(conn, tenant: str) -> list[dict]:
    streams = conn.execute(
        """
        SELECT s.*, c.connector, c.connection_id, c.name AS connection_name
        FROM plane.streams s
        JOIN plane.connections c ON c.connection_id = s.connection_id
        WHERE c.tenant_id=%s AND s.selected
        ORDER BY c.name, s.stream
        """,
        (tenant,),
    ).fetchall()
    profiles = []
    for stream in streams:
        columns, inferred = catalog_columns(stream.get("columns") or [])
        null_pct = {name: 0 for name in columns}
        unique_pct = {name: 0 for name in columns}
        verified = False
        bronze = False
        extract = latest_extract(conn, tenant, str(stream["connection_id"]), stream["stream"])
        if extract:
            rows = try_read_parquet_rows(extract["manifest_key"])
            if rows is not None:
                bronze = True
                if rows:
                    columns = list(rows[0].keys())
                    sample = rows[:50]
                    inferred = {
                        name: _infer_type([row.get(name) for row in sample])
                        for name in columns
                    }
                    null_pct = {name: 0 for name in columns}
                    unique_pct = {name: 0 for name in columns}
                    for name in columns:
                        values = [row.get(name) for row in sample]
                        empty = sum(1 for value in values if value in (None, ""))
                        null_pct[name] = int(round(100 * empty / len(values)))
                        present = [str(value) for value in values if value not in (None, "")]
                        unique_pct[name] = (
                            int(round(100 * len(set(present)) / len(present))) if present else 0
                        )
                    verified = True
        profiles.append(
            {
                "connection_id": str(stream["connection_id"]),
                "connection_name": stream["connection_name"],
                "connector": stream["connector"],
                "stream": stream["stream"],
                "columns": columns,
                "types": inferred,
                "null_pct": null_pct,
                "unique_pct": unique_pct,
                "bronze": bronze,
                "verified": verified,
                "primary_key": list(stream.get("primary_key") or []),
                "foreign_keys": list(stream.get("foreign_keys") or []),
            }
        )
    return profiles


def profile_bronze(conn, tenant: str) -> list[dict]:
    return profile_sources(conn, tenant)


def build_claims(
    profiles: list[dict],
    pack_candidates: list[dict],
    identity: dict | None = None,
) -> list[dict]:
    claims = []
    for profile in profiles:
        status = "verified" if profile["verified"] else "draft"
        bronze = bool(profile.get("bronze"))
        claims.append(
            _claim(
                "schema",
                profile["stream"],
                {"columns": profile["columns"], "types": profile["types"]},
                status,
                {"bronze": bronze, "connector": profile["connector"]},
                {
                    "connector": profile["connector"],
                    "stream": profile["stream"],
                    "hint": None,
                    "method": None,
                    "bronze": bronze,
                },
                90 if profile["verified"] else 40,
            )
        )
        match = _concept_match(profile["stream"], profile["columns"])
        if match:
            concept, hint, score = match
            in_stream = hint in profile["stream"].lower()
            if profile["verified"] and in_stream:
                confidence = 90
            elif profile["verified"]:
                confidence = 70
            elif in_stream:
                confidence = 60
            else:
                confidence = 40
            claims.append(
                _claim(
                    "concept",
                    concept,
                    {"stream": profile["stream"]},
                    status,
                    {
                        "columns": profile["columns"],
                        "bronze": bronze,
                        "hint": hint,
                    },
                    {
                        "connector": profile["connector"],
                        "stream": profile["stream"],
                        "hint": hint,
                        "method": None,
                        "bronze": bronze,
                    },
                    confidence if score else 40,
                )
            )
    layouts: dict[tuple[str, ...], list[str]] = {}
    for profile in profiles:
        key = tuple(sorted(name.lower() for name in profile["columns"]))
        layouts.setdefault(key, []).append(profile["stream"])
    for streams in layouts.values():
        if len(streams) > 1:
            verified = all(
                p["verified"] for p in profiles if p["stream"] in streams
            )
            claims.append(
                _claim(
                    "layout_group",
                    streams[0],
                    {"streams": streams},
                    "verified" if verified else "draft",
                    {"shared_columns": True},
                    {
                        "connector": None,
                        "stream": streams[0],
                        "hint": None,
                        "method": None,
                        "bronze": verified,
                    },
                    80 if verified else 40,
                )
            )
    for candidate in pack_candidates:
        inputs = candidate.get("inputs") or []
        input_names = [
            item["input"] if isinstance(item, dict) else item for item in inputs
        ]
        claims.append(
            _claim(
                "pack_candidate",
                candidate["pack"],
                {"version": candidate["version"], "inputs": input_names},
                "draft",
                {"source": "source_catalog"},
                {
                    "connector": None,
                    "stream": None,
                    "hint": None,
                    "method": "source_catalog",
                    "bronze": None,
                },
                _score_to_confidence(candidate.get("score")) or 50,
            )
        )
        for item in inputs:
            if not isinstance(item, dict):
                continue
            top = (item.get("candidates") or [None])[0]
            if not top:
                claims.append(
                    _claim(
                        "binding",
                        f"{candidate['pack']}.{item['input']}",
                        {"input": item["input"]},
                        "draft",
                        {"reason": "no_candidate"},
                        {
                            "connector": None,
                            "stream": None,
                            "hint": None,
                            "method": None,
                            "bronze": None,
                        },
                        0,
                    )
                )
                continue
            claims.append(
                _claim(
                    "binding",
                    f"{candidate['pack']}.{item['input']}",
                    {
                        "input": item["input"],
                        "stream": top.get("stream"),
                        "connection_id": top.get("connection_id"),
                    },
                    "verified" if top.get("stream") else "draft",
                    {"method": top.get("method")},
                    {
                        "connector": None,
                        "stream": top.get("stream"),
                        "hint": None,
                        "method": top.get("method"),
                        "bronze": None,
                    },
                    _score_to_confidence(top.get("score"))
                    or (80 if top.get("stream") else 0),
                )
            )
    claims.extend(build_correspondences(_mapped_from_profiles(profiles), identity))
    return claims


def draft_ossie(profiles: list[dict], pack_candidates: list[dict]) -> dict:
    datasets = []
    for profile in profiles:
        datasets.append(
            {
                "name": profile["stream"].replace(".", "_"),
                "source": profile["stream"],
                "fields": [
                    {"name": column, "datatype": profile["types"].get(column) or "string"}
                    for column in profile["columns"]
                ],
            }
        )
    _ = pack_candidates
    return {
        "name": "ontology_draft",
        "status": "draft",
        "datasets": datasets,
        "metrics": [],
        "ai_context": {
            "instructions": "Draft only. A human retains a domain. No figure is computed here.",
        },
    }


def build_graph(
    claims: list[dict],
    pack_candidates: list[dict],
    domain_candidates: list[dict] | None = None,
) -> dict:
    nodes: list[dict] = []
    edges: list[dict] = []
    seen: set[str] = set()

    def add_node(node_id: str, kind: str, label: str) -> None:
        if node_id in seen:
            return
        seen.add(node_id)
        nodes.append({"id": node_id, "kind": kind, "label": label})

    for claim in claims:
        if claim["kind"] == "schema":
            add_node(f"stream:{claim['subject']}", "stream", claim["subject"])
            connector = (claim.get("evidence") or {}).get("connector")
            if connector:
                add_node(f"source:{connector}", "source", connector)
                edges.append({"from": f"source:{connector}", "to": f"stream:{claim['subject']}"})
        elif claim["kind"] == "concept":
            add_node(f"concept:{claim['subject']}", "concept", claim["subject"])
            stream = (claim.get("payload") or {}).get("stream")
            if stream:
                add_node(f"stream:{stream}", "stream", stream)
                edges.append({"from": f"stream:{stream}", "to": f"concept:{claim['subject']}"})
        elif claim["kind"] == "binding":
            payload = claim.get("payload") or {}
            stream = payload.get("stream")
            pack_input = claim["subject"]
            add_node(f"input:{pack_input}", "input", pack_input)
            if stream:
                add_node(f"stream:{stream}", "stream", stream)
                edges.append({"from": f"stream:{stream}", "to": f"input:{pack_input}"})
        elif claim["kind"] == "pack_candidate":
            add_node(f"pack:{claim['subject']}", "pack", claim["subject"])
        elif claim["kind"] == "domain_candidate":
            add_node(f"domain:{claim['subject']}", "domain", claim["subject"])
            for stream in (claim.get("payload") or {}).get("streams") or []:
                add_node(f"stream:{stream}", "stream", stream)
                edges.append({"from": f"stream:{stream}", "to": f"domain:{claim['subject']}"})
        elif claim["kind"] == "correspondence":
            payload = claim.get("payload") or {}
            left_stream = payload.get("left_stream")
            right_stream = payload.get("right_stream")
            if left_stream and right_stream:
                add_node(f"stream:{left_stream}", "stream", left_stream)
                add_node(f"stream:{right_stream}", "stream", right_stream)
                edges.append(
                    {
                        "from": f"stream:{left_stream}",
                        "to": f"stream:{right_stream}",
                    }
                )
    for candidate in pack_candidates:
        add_node(f"pack:{candidate['pack']}", "pack", candidate["pack"])
    for candidate in domain_candidates or []:
        add_node(f"domain:{candidate['id']}", "domain", candidate["id"])
        for stream in candidate.get("streams") or []:
            add_node(f"stream:{stream}", "stream", stream)
            edges.append({"from": f"stream:{stream}", "to": f"domain:{candidate['id']}"})
    return {"nodes": nodes, "edges": edges}


def enrich_candidates(pack_candidates: list[dict], claims: list[dict]) -> list[dict]:
    bindings = [claim for claim in claims if claim["kind"] == "binding"]
    out = []
    for candidate in pack_candidates:
        pack = candidate["pack"]
        inputs = candidate.get("inputs") or []
        streams = []
        missing = []
        for item in inputs:
            name = item if isinstance(item, str) else item.get("input")
            match = next((claim for claim in bindings if claim["subject"] == f"{pack}.{name}"), None)
            stream = ((match or {}).get("payload") or {}).get("stream")
            if stream:
                if stream not in streams:
                    streams.append(stream)
            else:
                missing.append(name)
        out.append(
            {
                "pack": pack,
                "version": candidate["version"],
                "inputs": [item if isinstance(item, str) else item.get("input") for item in inputs],
                "streams": streams,
                "missing_inputs": missing,
            }
        )
    return out


def ontology_view(payload: dict) -> dict:
    claims = [_enrich_claim(claim) for claim in (payload.get("claims") or [])]
    if not any(claim.get("kind") == "correspondence" for claim in claims):
        claims.extend(build_correspondences(_mapped_from_claims(claims), None))
    candidates = enrich_candidates(payload.get("pack_candidates") or [], claims)
    domain_candidates = list(payload.get("domain_candidates") or [])
    if not domain_candidates:
        domain_candidates = [
            {
                "id": claim["subject"],
                "status": claim.get("status") or "draft",
                "concepts": [
                    {"id": concept_id, "name": concept_id, "kind": "entity", "streams": []}
                    for concept_id in (claim.get("payload") or {}).get("concepts") or []
                ],
                "relations": [],
                "streams": (claim.get("payload") or {}).get("streams") or [],
                "confidence": claim.get("confidence") or 0,
                "provenance": claim.get("provenance") or {},
                "installable": False,
                "pack": None,
            }
            for claim in claims
            if claim.get("kind") == "domain_candidate"
        ]
    view = {
        **payload,
        "claims": claims,
        "pack_candidates": candidates,
        "domain_candidates": domain_candidates,
        "graph": build_graph(claims, candidates, domain_candidates),
        "activated": False,
        "published": False,
    }
    _assert_no_figures(view)
    return view


def _assert_no_figures(payload: dict) -> None:
    blob = json.dumps(payload, default=str)
    if FIGURE_RE.search(blob):
        raise ValueError("ontology output must not contain figures")
    lowered = blob.lower()
    for token in ("mrr_eur", "16536", "amount_eur"):
        if token in lowered:
            raise ValueError("ontology output must not contain figures")


def propose_ontology(conn, tenant: str, actor: str) -> dict:
    profiles = profile_sources(conn, tenant)
    pack_candidates = proposals(conn, tenant)
    discovered = discover_domains(profiles, pack_candidates)
    from data_plane.discovery_llm import name_candidates

    discovered["domain_candidates"] = name_candidates(discovered["domain_candidates"])
    claims = build_claims(
        profiles, pack_candidates, read_mapping_identity(conn, tenant)
    )
    claims.extend(discovery_claims(discovered["domain_candidates"]))
    ossie = draft_ossie(profiles, pack_candidates)
    result = ontology_view(
        {
            "status": "succeeded",
            "claims": claims,
            "pack_candidates": [],
            "domain_candidates": discovered["domain_candidates"],
            "ossie_draft": ossie,
            "knowledge": knowledge_view(conn, tenant),
            "activated": False,
            "published": False,
            "note": "Domain Discovery reads the source catalog. The engine proposes types, properties, links and mappings. A human retains. Nothing is published.",
        }
    )
    run_id = new_id()
    conn.execute(
        """
        INSERT INTO plane.ontology_runs(run_id, tenant_id, status, claims, ossie_draft, pack_candidates, domain_candidates, created_by, created_at)
        VALUES (%s,%s,'succeeded',%s,%s,%s,%s,%s,%s)
        """,
        (
            run_id,
            tenant,
            jsonb(claims),
            jsonb(ossie),
            jsonb(result["pack_candidates"]),
            jsonb(result["domain_candidates"]),
            actor,
            utcnow(),
        ),
    )
    result["run_id"] = run_id
    return result


def latest_ontology(conn, tenant: str) -> dict | None:
    row = conn.execute(
        """
        SELECT * FROM plane.ontology_runs
        WHERE tenant_id=%s
        ORDER BY created_at DESC LIMIT 1
        """,
        (tenant,),
    ).fetchone()
    if not row:
        return None
    from data_plane.tenant_domain import ident, list_domain_models

    models = list_domain_models(conn, tenant)
    retained_ids = {str(model.get("retained_from") or "") for model in models}
    retained_domains = {ident(str(model["domain"])) for model in models}
    domain_candidates = []
    for candidate in row.get("domain_candidates") or []:
        item = dict(candidate)
        candidate_id = str(item.get("id") or "")
        compiled = ident(str(item.get("proposed_id") or item.get("name") or candidate_id), "d")
        retained = (
            candidate_id in retained_ids
            or ident(candidate_id) in retained_domains
            or compiled in retained_domains
        )
        item["retained"] = retained
        item["installable"] = retained
        domain_candidates.append(item)
    claims = []
    for claim in row["claims"] or []:
        item = dict(claim)
        if not _product_claim(item):
            continue
        if item.get("kind") == "domain_candidate":
            payload = dict(item.get("payload") or {})
            subject = str(item.get("subject") or "")
            payload["installable"] = subject in retained_ids or ident(subject) in retained_domains
            item["payload"] = payload
        claims.append(item)
    return ontology_view(
        {
            "run_id": str(row["run_id"]),
            "status": row["status"],
            "claims": claims,
            "ossie_draft": row["ossie_draft"],
            "pack_candidates": [],
            "domain_candidates": domain_candidates,
            "knowledge": knowledge_view(conn, tenant),
            "activated": False,
            "published": False,
            "created_at": row["created_at"].isoformat(),
        }
    )


