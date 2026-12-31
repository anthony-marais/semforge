"""Live recette: one Postgres mini-ERP, Ventes then Facturation, no SaaS pack."""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent
SAAS = ROOT.parent / "editeur-saas"
sys.path.insert(0, str(SAAS))
from sign_token import load_env  # noqa: E402

load_env()

PLANE = os.environ.get("PLANE_API_URL", "http://localhost:8080")
ERP_STREAMS = {
    "customers",
    "products",
    "warehouses",
    "orders",
    "order_lines",
    "invoices",
    "tickets",
    "stock_moves",
}


def tenant() -> str:
    return os.environ.get("RECETTE_ERP_TENANT", "trecetteerp1")


def token(role: str = "admin") -> str:
    import subprocess

    return subprocess.check_output(
        [sys.executable, str(SAAS / "sign_token.py"), "--tenant", tenant(), "--role", role],
        text=True,
    ).strip()


def request(method: str, path: str, role: str = "admin", **kwargs) -> httpx.Response:
    headers = dict(kwargs.pop("headers", {}) or {})
    headers["Authorization"] = f"Bearer {token(role)}"
    return httpx.request(method, f"{PLANE}{path}", headers=headers, timeout=60, **kwargs)


def api(method: str, path: str, role: str = "admin", **kwargs):
    response = request(method, path, role=role, **kwargs)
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


def stream_leaf(name: str) -> str:
    return name.split(".")[-1]


def candidate_with(candidates: list[dict], leaf: str) -> dict:
    for item in candidates:
        streams = [stream_leaf(str(stream)) for stream in (item.get("streams") or [])]
        if leaf in streams:
            return item
    raise SystemExit(f"no candidate with {leaf}: {candidates}")


def gold_tables(domain: str) -> set[str]:
    schema = api("GET", f"/v1/domains/{domain}/schema?target=live")
    return {str(item.get("name")) for item in (schema.get("tables") or [])}


def sign_domain(domain: str) -> dict:
    definition = api("GET", f"/v1/domains/{domain}/definition")
    draft = definition.get("draft") or {}
    content_hash = draft.get("content_hash")
    if not content_hash:
        raise SystemExit(f"no draft hash for {domain}: {definition}")
    return api(
        "POST",
        f"/v1/domains/{domain}/definition/sign",
        json={"content_hash": content_hash},
    )


def build_and_sign(domain: str) -> dict:
    build = api("POST", "/v1/runs", json={"kind": "build", "domain": domain, "target": "draft"})
    wait_run(build["runs"][0]["id"])
    return sign_domain(domain)


def cited_read(domain: str, prefer: str | None = None) -> str:
    metrics = [item for item in api("GET", "/v1/metrics") if item.get("domain") == domain]
    if not metrics:
        raise SystemExit(f"no signed metric for {domain}")
    preferred = next((item["name"] for item in metrics if prefer and prefer in item["name"]), None)
    metric = preferred or metrics[0]["name"]
    got = api(
        "POST",
        "/v1/metrics/query",
        json={"metric": metric, "domain": domain, "target": "live"},
    )
    citation = str((got.get("citation") or {}).get("version") or "")
    if not citation.startswith(f"{metric}@"):
        raise SystemExit(f"missing citation for {domain}: {got}")
    asked = api(
        "POST",
        "/v1/assistant/ask",
        json={"question": f"Combien ? {metric}", "domain": domain},
    )
    if asked.get("refused"):
        raise SystemExit(f"assistant refused {domain}: {asked}")
    if not asked.get("citations"):
        raise SystemExit(f"assistant citation missing {domain}: {asked}")
    return metric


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

    created = api(
        "POST",
        "/v1/connections",
        json={
            "connector": "postgres",
            "name": "erp",
            "config": {
                "host": os.environ.get("RECETTE_PG_HOST", "localhost"),
                "port": int(os.environ.get("RECETTE_PG_PORT", "5436")),
                "database": "editeur",
                "user": "recette",
                "sslmode": "disable",
                "schemas": ["erp"],
            },
            "secret": {"password": os.environ.get("POSTGRES_RECETTE_PASSWORD", "atelier-recette")},
        },
    )
    conn_id = created["id"]
    test = api("POST", f"/v1/connections/{conn_id}/test")
    if not test.get("ok"):
        raise SystemExit(test)

    discovered = api("POST", f"/v1/connections/{conn_id}/discover")
    streams = discovered.get("streams") or []
    blob = json.dumps(discovered)
    if '"rows"' in blob:
        raise SystemExit("discover copied rows")
    orders = next((item for item in streams if stream_leaf(item["stream"]) == "orders"), None)
    if not orders:
        raise SystemExit(f"orders missing: {streams}")
    fks = orders.get("foreign_keys") or []
    match = next(
        (
            item
            for item in fks
            if item.get("column") == "customer_id"
            and str(item.get("ref_stream") or "").endswith("customers")
        ),
        None,
    )
    if not match:
        raise SystemExit(f"orders.customer_id FK missing: {fks}")

    selected = []
    for stream in streams:
        name = stream["stream"]
        selected.append(
            {
                "stream": name,
                "selected": stream_leaf(name) in ERP_STREAMS,
                "mode": "full",
                "cursor_column": None,
                "sensitive_columns": [],
            }
        )
    api("PATCH", f"/v1/connections/{conn_id}", json={"streams": selected})

    ontology = api("POST", "/v1/ontology/runs", json={})
    candidates = ontology.get("domain_candidates") or []
    if len(candidates) < 4:
        raise SystemExit(f"expected at least 4 candidates: {candidates}")
    customer_owners = [
        item
        for item in candidates
        if "customers" in {stream_leaf(str(stream)) for stream in (item.get("streams") or [])}
    ]
    if len(customer_owners) != 1 or customer_owners[0].get("role") != "reference":
        raise SystemExit(f"customers swallowed métiers: {customer_owners}")

    sales = candidate_with(candidates, "orders")
    support = candidate_with(candidates, "tickets")
    billing = candidate_with(candidates, "invoices")
    if sales["id"] == support["id"] or sales["id"] == billing["id"]:
        raise SystemExit("sales glued to support or billing")
    if "customers" in {stream_leaf(str(stream)) for stream in (sales.get("streams") or [])}:
        raise SystemExit(f"customers stayed inside ventes streams: {sales}")

    renamed = api(
        "POST",
        "/v1/ontology/domains/reshape",
        json={"action": "rename", "candidate_id": sales["id"], "name": "ventes"},
    )
    if renamed.get("activated") or renamed.get("published"):
        raise SystemExit(f"reshape activated a domain: {renamed}")
    renamed_sales = next(
        item for item in renamed.get("domain_candidates") or [] if item.get("id") == sales["id"]
    )
    if renamed_sales.get("name") != "ventes":
        raise SystemExit(f"rename failed: {renamed_sales}")
    support_after = candidate_with(renamed.get("domain_candidates") or [], "tickets")
    if support_after.get("id") != support["id"]:
        raise SystemExit("support candidate disappeared after rename")

    retained = api("POST", "/v1/ontology/domains/retain", json={"candidate_id": sales["id"]})
    ventes = retained["domain"]
    if ventes != "ventes":
        raise SystemExit(f"retained domain is {ventes}, expected ventes")

    load = api("POST", "/v1/runs", json={"kind": "load", "connection_id": conn_id})
    wait_run(load["runs"][0]["id"])
    signed_ventes = build_and_sign(ventes)
    ventes_tables = gold_tables(ventes)
    needed = {"fact_order", "dim_customer", "dim_product"}
    if not needed <= ventes_tables:
        raise SystemExit(f"ventes gold incomplete: {sorted(ventes_tables)}")
    if any("ticket" in name for name in ventes_tables):
        raise SystemExit(f"ventes gold includes tickets: {sorted(ventes_tables)}")
    ventes_metric = cited_read(ventes, prefer="order")
    ventes_def = api("GET", f"/v1/domains/{ventes}/definition")
    ventes_hash = (ventes_def.get("signed") or {}).get("content_hash")
    ventes_version = (ventes_def.get("signed") or {}).get("version")

    billing_rename = api(
        "POST",
        "/v1/ontology/domains/reshape",
        json={"action": "rename", "candidate_id": billing["id"], "name": "facturation"},
    )
    if billing_rename.get("activated") or billing_rename.get("published"):
        raise SystemExit(f"billing reshape published: {billing_rename}")
    retained_billing = api(
        "POST",
        "/v1/ontology/domains/retain",
        json={"candidate_id": billing["id"]},
    )
    facturation = retained_billing["domain"]
    if facturation != "facturation":
        raise SystemExit(f"retained domain is {facturation}, expected facturation")
    build_and_sign(facturation)

    ventes_after = api("GET", f"/v1/domains/{ventes}/definition")
    signed_after = ventes_after.get("signed") or {}
    if signed_after.get("content_hash") != ventes_hash or signed_after.get("version") != ventes_version:
        raise SystemExit(f"signing facturation republished ventes: {signed_after}")
    if gold_tables(ventes) != ventes_tables:
        raise SystemExit("ventes gold changed after facturation")

    knowledge = api("GET", "/v1/ontology/knowledge")
    correspondences = (knowledge.get("glossary") or {}).get("correspondences") or []
    customer_link = next(
        (
            item
            for item in correspondences
            if {item.get("from_domain"), item.get("to_domain")} == {ventes, facturation}
            and "customer" in str(item.get("from_concept") or "")
            and "customer" in str(item.get("to_concept") or "")
        ),
        None,
    )
    if not customer_link:
        raise SystemExit(f"customer correspondence missing: {correspondences}")
    if customer_link.get("relation") != "unresolved":
        raise SystemExit(f"customer correspondence is {customer_link.get('relation')}, expected unresolved")
    if gold_tables(ventes) == gold_tables(facturation):
        raise SystemExit("ventes and facturation share one Gold")

    missing = request(
        "POST",
        "/v1/metrics/query",
        json={"metric": ventes_metric, "target": "live"},
    )
    if missing.status_code < 400 or "domain required" not in missing.text:
        raise SystemExit(f"missing domain was not refused: {missing.status_code} {missing.text}")

    factu_metrics = [
        item for item in api("GET", "/v1/metrics") if item.get("domain") == facturation
    ]
    if not factu_metrics:
        raise SystemExit("no facturation metric")
    factu_names = {item["name"] for item in factu_metrics}
    if any("order" in name or "ticket" in name for name in factu_names):
        raise SystemExit(f"facturation catalog includes ventes or support metrics: {sorted(factu_names)}")
    leaked = request(
        "POST",
        "/v1/metrics/query",
        json={"metric": ventes_metric, "domain": facturation, "target": "live"},
    )
    if leaked.status_code < 400:
        raise SystemExit(f"facturation read a ventes metric: {leaked.text}")

    print("recette-erp ok", signed_ventes, ventes, facturation, ventes_metric)


if __name__ == "__main__":
    main()
