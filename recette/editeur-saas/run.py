"""End-to-end recette against a running plane. Tenant domain, no shipped pack."""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from sign_token import load_env  # noqa: E402

load_env()

PLANE = os.environ.get("PLANE_API_URL", "http://localhost:8080")


def tenant() -> str:
    return os.environ.get("RECETTE_TENANT", "trecette0001")


def token(role: str = "admin") -> str:
    import subprocess

    return subprocess.check_output(
        [sys.executable, str(ROOT / "sign_token.py"), "--tenant", tenant(), "--role", role],
        text=True,
    ).strip()


def api(method: str, path: str, role: str = "admin", **kwargs):
    headers = dict(kwargs.pop("headers", {}) or {})
    headers["Authorization"] = f"Bearer {token(role)}"
    response = httpx.request(method, f"{PLANE}{path}", headers=headers, timeout=60, **kwargs)
    if response.status_code >= 400:
        raise SystemExit(f"{method} {path} -> {response.status_code} {response.text}")
    if response.status_code == 204:
        return None
    content_type = response.headers.get("content-type", "")
    if "application/json" in content_type:
        return response.json() if response.content else None
    return response.content


def wait_run(run_id: str) -> dict:
    for _ in range(120):
        run = api("GET", f"/v1/runs/{run_id}")
        if run["status"] in {"succeeded", "failed", "cancelled"}:
            if run["status"] != "succeeded":
                raise SystemExit(f"run {run_id} {run}")
            return run
        time.sleep(1)
    raise SystemExit(f"run {run_id} timed out")


def main() -> None:
    health = httpx.get(f"{PLANE}/healthz", timeout=10).json()
    if health.get("status") != "ok":
        raise SystemExit(health)

    headers = {
        "Authorization": f"Bearer {token()}",
        "X-Confirm-Tenant": tenant(),
    }
    httpx.delete(f"{PLANE}/v1/tenant", headers=headers, timeout=30)
    api("POST", "/v1/tenant")
    packs = api("GET", "/v1/packs")
    if packs:
        raise SystemExit(f"shipped packs still listed: {packs}")

    existing = [c for c in api("GET", "/v1/connections") if c["name"] == "app"]
    if existing:
        conn_id = existing[0]["id"]
    else:
        created = api(
            "POST",
            "/v1/connections",
            json={
                "connector": "postgres",
                "name": "app",
                "config": {
                    "host": os.environ.get("RECETTE_PG_HOST", "localhost"),
                    "port": int(os.environ.get("RECETTE_PG_PORT", "5436")),
                    "database": "editeur",
                    "user": "recette",
                    "sslmode": "disable",
                    "schemas": ["public"],
                },
                "secret": {"password": os.environ.get("POSTGRES_RECETTE_PASSWORD", "atelier-recette")},
            },
        )
        conn_id = created["id"]
    test = api("POST", f"/v1/connections/{conn_id}/test")
    if not test.get("ok"):
        raise SystemExit(test)
    discovered = api("POST", f"/v1/connections/{conn_id}/discover")
    streams = []
    noise = {"orders_backup_2024", "tmp_import_deals", "stg_stripe__invoices"}
    for stream in discovered["streams"]:
        name = stream["stream"]
        selected = name.split(".")[-1] not in noise and name.split(".")[-1] in {
            "accounts",
            "plans",
            "subscription_month",
            "subscriptions",
        }
        sensitive = ["email"] if name.endswith("accounts") else []
        streams.append(
            {
                "stream": name,
                "selected": selected,
                "mode": "full",
                "cursor_column": None,
                "sensitive_columns": sensitive,
            }
        )
    api("PATCH", f"/v1/connections/{conn_id}", json={"streams": streams})

    ontology = api("POST", "/v1/ontology/runs", json={})
    candidates = ontology.get("domain_candidates") or []
    if not candidates:
        raise SystemExit(f"no domain candidates: {ontology}")
    candidate = candidates[0]
    if not candidate.get("concepts") or not (candidate.get("concepts") or [{}])[0].get("properties"):
        raise SystemExit(f"ontology proposal incomplete: {candidate}")
    retained = api("POST", "/v1/ontology/domains/retain", json={"candidate_id": candidate["id"]})
    domain = retained["domain"]
    load = api("POST", "/v1/runs", json={"kind": "load", "connection_id": conn_id})
    wait_run(load["runs"][0]["id"])
    preview = api("GET", f"/v1/connections/{conn_id}/streams/public.accounts/preview?limit=5")
    emails = [row.get("email") for row in preview["rows"]]
    if any(isinstance(v, str) and "@" in v for v in emails):
        raise SystemExit(f"sensitive column not hashed: {emails}")

    build = api("POST", "/v1/runs", json={"kind": "build", "domain": domain, "target": "draft"})
    wait_run(build["runs"][0]["id"])
    definition = api("GET", f"/v1/domains/{domain}/definition")
    draft = definition.get("draft") or definition
    signed = api(
        "POST",
        f"/v1/domains/{domain}/definition/sign",
        json={"content_hash": draft.get("content_hash") or definition.get("content_hash")},
    )
    metrics = [item for item in api("GET", "/v1/metrics") if item.get("domain") == domain]
    if not metrics:
        raise SystemExit("no signed metric")
    metric = metrics[0]["name"]
    got = api(
        "POST",
        "/v1/metrics/query",
        json={"metric": metric, "domain": domain, "target": "live"},
    )
    if not str((got.get("citation") or {}).get("version") or "").startswith(f"{metric}@"):
        raise SystemExit(f"missing citation: {got}")
    if not (got.get("citation") or {}).get("lineage") and not got.get("lineage"):
        raise SystemExit(f"missing lineage: {got}")

    catalog = api("GET", f"/v1/published?domain={domain}")
    concept = ((catalog.get("concepts") or [{}])[0] or {}).get("name") or "fiche"
    asked = api(
        "POST",
        "/v1/assistant/ask",
        json={"question": f"Montre ce {concept}.", "domain": domain},
    )
    if asked.get("refused"):
        asked = api(
            "POST",
            "/v1/assistant/ask",
            json={"question": f"Combien ? {metric}", "domain": domain},
        )
    if asked.get("refused"):
        raise SystemExit(f"assistant refused: {asked}")
    if not asked.get("citations"):
        raise SystemExit(f"assistant citation missing: {asked}")
    if not asked.get("lineage") and not ((asked.get("citations") or [{}])[0] or {}).get("lineage"):
        raise SystemExit(f"assistant lineage missing: {asked}")

    lookup = api("POST", "/v1/records/lookup", json={"domain": domain, "target": "live"})
    if not lookup.get("record") or not lookup.get("citation"):
        raise SystemExit(f"lookup failed: {lookup}")
    if not (lookup.get("citation") or {}).get("lineage") and not lookup.get("lineage"):
        raise SystemExit(f"lookup lineage missing: {lookup}")
    related_rows = sum(len(item.get("rows") or []) for item in lookup.get("related") or [])
    if related_rows < 1:
        raise SystemExit(f"related lookup empty: {lookup.get('related')}")
    objects = catalog.get("objects") or []
    grain = ((objects[0] or {}).get("grain") or ["id"])[0]
    dataset = lookup.get("dataset") or (objects[0] or {}).get("id")
    key_value = (lookup.get("record") or {}).get(grain)
    if not key_value:
        raise SystemExit(f"lookup grain missing: {lookup.get('record')}")
    keyed = api(
        "POST",
        "/v1/records/lookup",
        json={
            "domain": domain,
            "dataset": dataset,
            "key": grain,
            "value": str(key_value),
            "target": "live",
        },
    )
    if (keyed.get("record") or {}).get(grain) != key_value:
        raise SystemExit(f"keyed lookup mismatch: {keyed}")
    asked_keyed = api(
        "POST",
        "/v1/assistant/ask",
        json={"question": f"Montre la fiche {key_value}.", "domain": domain},
    )
    if asked_keyed.get("refused") or not asked_keyed.get("record"):
        raise SystemExit(f"keyed assistant failed: {asked_keyed}")
    asked_related = api(
        "POST",
        "/v1/assistant/ask",
        json={"question": "Quels plans sont liés à ce accounts ?", "domain": domain},
    )
    if asked_related.get("refused") or not asked_related.get("citations"):
        raise SystemExit(f"related assistant failed: {asked_related}")
    if (asked_related.get("intent") or {}).get("kind") != "related":
        raise SystemExit(f"related assistant intent: {asked_related}")
    if not asked_related.get("rows"):
        raise SystemExit(f"related assistant rows missing: {asked_related}")
    lineage = api("GET", f"/v1/domains/{domain}/lineage?target=live")
    kinds = {node.get("kind") for node in lineage.get("nodes") or []}
    if not {"source", "bronze", "mapping", "gold", "column", "publication"} <= kinds:
        raise SystemExit(f"lineage kinds incomplete: {sorted(kinds)}")
    records = api(
        "POST",
        "/v1/records/query",
        json={"domain": domain, "target": "live", "group_by": []},
    )
    if not records.get("rows") or not records.get("citation"):
        raise SystemExit(f"records failed: {records}")
    print("recette ok", signed, domain, metric)


if __name__ == "__main__":
    main()
