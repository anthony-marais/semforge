"""Ontology proposer: profile Bronze, emit typed claims, export a draft Ossie.

The job is blind to business questions. It never activates a pack and never
computes a metric figure.
"""

from __future__ import annotations

import json
import re
from datetime import date, datetime
from typing import Any

from data_plane.core import jsonb, new_id, utcnow
from data_plane.engine import latest_extract, proposals, read_parquet_rows
from data_plane.packs import load_pack

FIGURE_RE = re.compile(r"(?<![\d.])\d+[.,]\d{2}(?!\d)")
CONCEPT_HINTS = {
    "account": ("account", "customer", "company", "client"),
    "subscription": ("subscription", "plan", "seat"),
    "invoice": ("invoice", "billing"),
    "event": ("event", "ops"),
}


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


def _concept_for(stream: str, columns: list[str]) -> str | None:
    blob = " ".join([stream, *columns]).lower()
    for concept, hints in CONCEPT_HINTS.items():
        if any(hint in blob for hint in hints):
            return concept
    return None


def _claim(kind: str, subject: str, payload: dict, status: str, evidence: dict) -> dict:
    return {
        "id": f"{kind}:{subject}",
        "kind": kind,
        "subject": subject,
        "payload": payload,
        "status": status,
        "evidence": evidence,
    }


def profile_bronze(conn, tenant: str) -> list[dict]:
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
        extract = latest_extract(conn, tenant, str(stream["connection_id"]), stream["stream"])
        columns = [col["name"] for col in (stream.get("columns") or [])]
        inferred = {name: "unknown" for name in columns}
        verified = False
        if extract:
            rows = read_parquet_rows(extract["manifest_key"])
            if rows:
                columns = list(rows[0].keys())
                inferred = {
                    name: _infer_type([row.get(name) for row in rows[:50]])
                    for name in columns
                }
                verified = True
        profiles.append(
            {
                "connection_id": str(stream["connection_id"]),
                "connection_name": stream["connection_name"],
                "connector": stream["connector"],
                "stream": stream["stream"],
                "columns": columns,
                "types": inferred,
                "bronze": bool(extract),
                "verified": verified,
            }
        )
    return profiles


def build_claims(profiles: list[dict], pack_candidates: list[dict]) -> list[dict]:
    claims = []
    for profile in profiles:
        status = "verified" if profile["verified"] else "draft"
        claims.append(
            _claim(
                "schema",
                profile["stream"],
                {"columns": profile["columns"], "types": profile["types"]},
                status,
                {"bronze": profile["bronze"], "connector": profile["connector"]},
            )
        )
        concept = _concept_for(profile["stream"], profile["columns"])
        if concept:
            claims.append(
                _claim(
                    "concept",
                    concept,
                    {"stream": profile["stream"]},
                    status,
                    {"columns": profile["columns"]},
                )
            )
    layouts: dict[tuple[str, ...], list[str]] = {}
    for profile in profiles:
        key = tuple(sorted(name.lower() for name in profile["columns"]))
        layouts.setdefault(key, []).append(profile["stream"])
    for streams in layouts.values():
        if len(streams) > 1:
            claims.append(
                _claim(
                    "layout_group",
                    streams[0],
                    {"streams": streams},
                    "verified" if all(p["verified"] for p in profiles if p["stream"] in streams) else "draft",
                    {"shared_columns": True},
                )
            )
    for candidate in pack_candidates:
        claims.append(
            _claim(
                "pack_candidate",
                candidate["pack"],
                {"version": candidate["version"], "inputs": [item["input"] for item in candidate.get("inputs") or []]},
                "draft",
                {"source": "bronze_profile"},
            )
        )
        for item in candidate.get("inputs") or []:
            top = (item.get("candidates") or [None])[0]
            if not top:
                claims.append(
                    _claim(
                        "binding",
                        f"{candidate['pack']}.{item['input']}",
                        {"input": item["input"]},
                        "draft",
                        {"reason": "no_candidate"},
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
                )
            )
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
    metrics = []
    if pack_candidates:
        pack_id = pack_candidates[0]["pack"]
        version = pack_candidates[0]["version"]
        try:
            pack = load_pack(pack_id, version)
            metrics = [{"name": name, "status": "draft"} for name in pack.get("metrics") or []]
        except Exception:
            metrics = []
    return {
        "name": "ontology_draft",
        "status": "draft",
        "datasets": datasets,
        "metrics": metrics,
        "ai_context": {
            "instructions": "Draft only. A human activates a pack. No figure is computed here.",
        },
    }


def build_graph(claims: list[dict], pack_candidates: list[dict]) -> dict:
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
    for candidate in pack_candidates:
        add_node(f"pack:{candidate['pack']}", "pack", candidate["pack"])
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
    claims = payload.get("claims") or []
    candidates = enrich_candidates(payload.get("pack_candidates") or [], claims)
    view = {
        **payload,
        "pack_candidates": candidates,
        "graph": build_graph(claims, candidates),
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
    profiles = profile_bronze(conn, tenant)
    pack_candidates = proposals(conn, tenant)
    claims = build_claims(profiles, pack_candidates)
    ossie = draft_ossie(profiles, pack_candidates)
    result = ontology_view(
        {
            "status": "succeeded",
            "claims": claims,
            "pack_candidates": [
                {
                    "pack": item["pack"],
                    "version": item["version"],
                    "inputs": [row["input"] for row in item.get("inputs") or []],
                }
                for item in pack_candidates
            ],
            "ossie_draft": ossie,
            "activated": False,
            "published": False,
            "note": "Proposal only. A human activates a pack. Nothing is published.",
        }
    )
    run_id = new_id()
    conn.execute(
        """
        INSERT INTO plane.ontology_runs(run_id, tenant_id, status, claims, ossie_draft, pack_candidates, created_by, created_at)
        VALUES (%s,%s,'succeeded',%s,%s,%s,%s,%s)
        """,
        (
            run_id,
            tenant,
            jsonb(claims),
            jsonb(ossie),
            jsonb(result["pack_candidates"]),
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
    return ontology_view(
        {
            "run_id": str(row["run_id"]),
            "status": row["status"],
            "claims": row["claims"],
            "ossie_draft": row["ossie_draft"],
            "pack_candidates": row["pack_candidates"],
            "activated": False,
            "published": False,
            "created_at": row["created_at"].isoformat(),
        }
    )


