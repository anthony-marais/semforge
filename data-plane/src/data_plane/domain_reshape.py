"""Human reshape of Discovery candidates. Draft only. Never activates."""

from __future__ import annotations

from data_plane.core import PlaneError, jsonb, utcnow
from data_plane.discovery import discovery_claims
from data_plane.tenant_domain import ident


def _latest_run(conn, tenant: str) -> dict:
    row = conn.execute(
        """
        SELECT * FROM plane.ontology_runs
        WHERE tenant_id=%s
        ORDER BY created_at DESC LIMIT 1
        """,
        (tenant,),
    ).fetchone()
    if not row:
        raise PlaneError("NOT_FOUND", "ontology run missing")
    return dict(row)


def _save(conn, tenant: str, run_id: str, candidates: list[dict]) -> dict:
    conn.execute(
        """
        UPDATE plane.ontology_runs
        SET domain_candidates=%s
        WHERE tenant_id=%s AND run_id=%s
        """,
        (jsonb(candidates), tenant, run_id),
    )
    return {
        "domain_candidates": candidates,
        "claims": discovery_claims(candidates),
        "activated": False,
        "published": False,
    }


def _find(candidates: list[dict], candidate_id: str) -> dict:
    for item in candidates:
        if item.get("id") == candidate_id:
            return item
    raise PlaneError("NOT_FOUND", "domain candidate not found")


def reshape_candidates(conn, tenant: str, body: dict) -> dict:
    run = _latest_run(conn, tenant)
    candidates = [dict(item) for item in (run.get("domain_candidates") or [])]
    action = str(body.get("action") or "")
    if action == "rename":
        candidate = _find(candidates, str(body.get("candidate_id") or ""))
        name = str(body.get("name") or "").strip()
        if not name:
            raise PlaneError("VALIDATION_FAILED", "name required")
        candidate["name"] = name
        candidate["proposed_id"] = ident(name, "d")
        candidate["reshape"] = {"action": "rename", "at": utcnow().isoformat()}
    elif action == "move":
        source = _find(candidates, str(body.get("candidate_id") or ""))
        target = _find(candidates, str(body.get("target_id") or ""))
        stream = str(body.get("stream") or "")
        pool = list(source.get("streams") or []) + list(source.get("reference_streams") or [])
        if stream not in pool:
            raise PlaneError("VALIDATION_FAILED", "stream not in candidate")
        source["streams"] = [item for item in (source.get("streams") or []) if item != stream]
        source["reference_streams"] = [
            item for item in (source.get("reference_streams") or []) if item != stream
        ]
        target_streams = list(target.get("streams") or [])
        if stream not in target_streams:
            target_streams.append(stream)
        target["streams"] = target_streams
        source["reshape"] = {"action": "move", "at": utcnow().isoformat()}
        target["reshape"] = {"action": "move", "at": utcnow().isoformat()}
        candidates = [item for item in candidates if item.get("streams") or item.get("reference_streams")]
    elif action == "split":
        source = _find(candidates, str(body.get("candidate_id") or ""))
        moved = [str(item) for item in (body.get("streams") or [])]
        stay = [item for item in (source.get("streams") or []) if item not in moved]
        taken = [item for item in (source.get("streams") or []) if item in moved]
        if not stay or not taken:
            raise PlaneError("VALIDATION_FAILED", "split needs streams on both sides")
        source["streams"] = stay
        new_id = ident(str(body.get("name") or f"{source['id']}_split"), "d")
        candidates.append(
            {
                **source,
                "id": f"discovered_{new_id}",
                "name": str(body.get("name") or new_id),
                "streams": taken,
                "reference_streams": [],
                "reshape": {"action": "split", "at": utcnow().isoformat()},
            }
        )
        source["reshape"] = {"action": "split", "at": utcnow().isoformat()}
    elif action == "merge":
        left = _find(candidates, str(body.get("candidate_id") or ""))
        right = _find(candidates, str(body.get("target_id") or ""))
        streams = []
        for stream in list(left.get("streams") or []) + list(right.get("streams") or []):
            if stream not in streams:
                streams.append(stream)
        refs = []
        for stream in list(left.get("reference_streams") or []) + list(right.get("reference_streams") or []):
            if stream not in refs and stream not in streams:
                refs.append(stream)
        left["streams"] = streams
        left["reference_streams"] = refs
        if body.get("name"):
            left["name"] = str(body["name"])
            left["proposed_id"] = ident(str(body["name"]), "d")
        left["reshape"] = {"action": "merge", "at": utcnow().isoformat()}
        candidates = [item for item in candidates if item.get("id") != right.get("id")]
    else:
        raise PlaneError("VALIDATION_FAILED", "unknown reshape action")
    return _save(conn, tenant, str(run["run_id"]), candidates)
