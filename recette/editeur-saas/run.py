"""End-to-end recette against a running plane."""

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


def query(metric: str, month: str, target: str = "live") -> dict:
    return api(
        "POST",
        "/v1/metrics/query",
        json={"metric": metric, "period": {"from": month, "to": month}, "grain": "month", "target": target},
    )


def main() -> None:
    expected = json.loads((ROOT / "expected_mrr.json").read_text(encoding="utf-8"))
    health = httpx.get(f"{PLANE}/healthz", timeout=10).json()
    if health.get("status") != "ok":
        raise SystemExit(health)

    headers = {
        "Authorization": f"Bearer {token()}",
        "X-Confirm-Tenant": tenant(),
    }
    httpx.delete(f"{PLANE}/v1/tenant", headers=headers, timeout=30)
    api("POST", "/v1/tenant")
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
    load = api("POST", "/v1/runs", json={"kind": "load", "connection_id": conn_id})
    wait_run(load["runs"][0]["id"])
    preview = api("GET", f"/v1/connections/{conn_id}/streams/public.accounts/preview?limit=5")
    emails = [row.get("email") for row in preview["rows"]]
    if any(isinstance(v, str) and "@" in v for v in emails):
        raise SystemExit(f"sensitive column not hashed: {emails}")

    proposals = api("GET", "/v1/domains/proposals")
    if not proposals or proposals[0]["pack"] != "saas_revenue":
        raise SystemExit(f"proposal missing: {proposals}")

    api("PUT", "/v1/domains/saas_revenue", json={"status": "active"})
    definition = api("GET", "/v1/domains/saas_revenue/definition")
    bindings = {
        "subscription_month": {
            "method": "table",
            "connection_id": conn_id,
            "stream": "public.subscription_month",
            "columns": {
                "account_id": "account_id",
                "month": "month",
                "is_active": "active",
                "seats": "seats",
                "unit_price_cents": "seat_cents",
                "billing_interval": "interval",
                "currency": "currency",
                "discount_rate": "discount",
                "is_trial": "in_trial",
                "is_paused": "paused",
                "billing_anchor_month": "billing_month",
                "plan_id": "plan_id",
            },
            "constants": {"annual_billed_months": 10},
        },
        "account": {
            "method": "table",
            "connection_id": conn_id,
            "stream": "public.accounts",
            "columns": {"account_id": "id", "name": "name", "plan_id": "plan_id"},
        },
        "plan": {
            "method": "table",
            "connection_id": conn_id,
            "stream": "public.plans",
            "columns": {"plan_id": "id", "name": "name"},
        },
    }
    saved = api(
        "PUT",
        "/v1/domains/saas_revenue/definition",
        json={
            "bindings": bindings,
            "parameters": {
                "annual_normalization": "divide_by_12",
                "discount": "deduct_while_active",
                "trial": "exclude_until_paid",
                "paused": "exclude",
                "unpaid": "include_until_cancel",
                "currency_conversion": {"method": "fixed_rates", "rates": {"USD": "0.92"}},
            },
        },
    )
    build = api("POST", "/v1/runs", json={"kind": "build", "domain": "saas_revenue", "target": "draft"})
    wait_run(build["runs"][0]["id"])
    first_fp = api("GET", "/v1/domains/saas_revenue/build?target=draft")["fingerprints"]

    print("month expected obtained delta")
    for month, values in expected["months"].items():
        got = query("mrr", month, target="draft")
        obtained = got["rows"][0]["value"]
        delta = abs(float(obtained) - float(values["mrr_eur"]))
        print(f"{month} {values['mrr_eur']} {obtained} {delta:.2f}")
        if obtained != values["mrr_eur"]:
            raise SystemExit(f"draft mismatch {month}: {obtained} != {values['mrr_eur']}")
        paying = query("paying_accounts", month, target="draft")["rows"][0]["value"]
        if int(paying) != int(values["paying_accounts"]):
            raise SystemExit(f"paying mismatch {month}")
        arr = query("arr", month, target="draft")["rows"][0]["value"]
        expected_arr = f"{(float(values['mrr_eur']) * 12):.2f}"
        if arr != expected_arr:
            raise SystemExit(f"arr mismatch {month}: {arr} != {expected_arr}")

    api(
        "PUT",
        "/v1/domains/saas_revenue/definition",
        json={
            "bindings": bindings,
            "parameters": {
                "annual_normalization": "full_in_billing_month",
                "discount": "ignore",
                "trial": "include_at_planned_price",
                "paused": "include",
                "unpaid": "include_until_cancel",
                "currency_conversion": {"method": "fixed_rates", "rates": {"USD": "1"}},
            },
        },
    )
    cfo_build = api("POST", "/v1/runs", json={"kind": "build", "domain": "saas_revenue", "target": "draft"})
    wait_run(cfo_build["runs"][0]["id"])
    for month, values in expected["months"].items():
        got = query("mrr", month, target="draft")["rows"][0]["value"]
        if got != values["cfo_sheet_mrr"]:
            raise SystemExit(f"cfo mismatch {month}: {got} != {values['cfo_sheet_mrr']}")

    saved = api(
        "PUT",
        "/v1/domains/saas_revenue/definition",
        json={
            "bindings": bindings,
            "parameters": {
                "annual_normalization": "divide_by_12",
                "discount": "deduct_while_active",
                "trial": "exclude_until_paid",
                "paused": "exclude",
                "unpaid": "include_until_cancel",
                "currency_conversion": {"method": "fixed_rates", "rates": {"USD": "0.92"}},
            },
        },
    )
    rebuild = api("POST", "/v1/runs", json={"kind": "build", "domain": "saas_revenue", "target": "draft"})
    wait_run(rebuild["runs"][0]["id"])
    second_fp = api("GET", "/v1/domains/saas_revenue/build?target=draft")["fingerprints"]
    if first_fp != second_fp:
        raise SystemExit(f"fingerprint mismatch {first_fp} {second_fp}")

    signed = api(
        "POST",
        "/v1/domains/saas_revenue/definition/sign",
        json={"content_hash": saved["content_hash"]},
    )
    for month, values in expected["months"].items():
        got = query("mrr", month, target="live")
        if got["rows"][0]["value"] != values["mrr_eur"]:
            raise SystemExit(f"live mismatch {month}")
        if not str(got["citation"]["version"]).startswith("mrr@"):
            raise SystemExit("missing citation")

    rec = api(
        "POST",
        "/v1/metrics/reconcile",
        json={"metric": "mrr", "period": {"from": "2025-03", "to": "2025-03"}, "target": "live"},
    )
    if rec.get("delta") != "0.00" or rec.get("signed_total") != expected["months"]["2025-03"]["mrr_eur"]:
        raise SystemExit(f"reconcile mismatch {rec.get('signed_total')} {rec.get('delta')}")

    asked = api("POST", "/v1/assistant/ask", json={"question": "What was MRR in March?"})
    march_2026 = expected["months"]["2026-03"]["mrr_eur"]
    pretty = f"{float(march_2026):,.2f}".replace(",", "X").replace(".", ",").replace("X", " ")
    # Accept either FR or EN formatting of the oracle amount.
    text = asked["text"]
    compact = march_2026.replace(".", ",")
    if march_2026 not in text and compact not in text and pretty not in text:
        # also accept 57448.41 style
        if march_2026 not in text.replace(" ", "").replace(",", "."):
            raise SystemExit(f"assistant mismatch: {asked}")
    if "mrr@" not in json.dumps(asked.get("citations", [])):
        raise SystemExit(f"assistant citation missing: {asked}")

    pbip = api("GET", "/v1/exports/pbip")
    blob = pbip if isinstance(pbip, (bytes, bytearray)) else b""
    if b"16536.41" in blob or b"57448.41" in blob:
        raise SystemExit("pbip contains amounts")

    run_csv()
    print("recette ok", signed)
    run_stripe()


def run_csv() -> None:
    csv_body = (
        "account_id,month,active,seats,seat_cents,interval,currency,discount,in_trial,paused,billing_month,plan_id\n"
        "acc_csv,2025-03-01,true,1,1000,month,eur,0,false,false,3,plan_starter\n"
    )
    upload = api("POST", "/v1/uploads", json={"filename": "sample.csv", "size_bytes": len(csv_body)})
    put = httpx.put(
        f"{PLANE}{upload['put_url']}",
        content=csv_body.encode("utf-8"),
        headers={"Content-Type": "text/csv"},
        timeout=30,
    )
    if put.status_code >= 400:
        raise SystemExit(f"csv put {put.status_code} {put.text}")
    created = api(
        "POST",
        "/v1/connections",
        json={
            "connector": "csv",
            "name": "csv-sample",
            "config": {"upload_id": upload["upload_id"], "filename": "sample.csv", "stream": "csv.data"},
        },
    )
    discovered = api("POST", f"/v1/connections/{created['id']}/discover")
    api(
        "PATCH",
        f"/v1/connections/{created['id']}",
        json={
            "streams": [
                {"stream": stream["stream"], "selected": True, "mode": "full", "sensitive_columns": []}
                for stream in discovered["streams"]
            ]
        },
    )
    load = api("POST", "/v1/runs", json={"kind": "load", "connection_id": created["id"]})
    wait_run(load["runs"][0]["id"])
    preview = api("GET", f"/v1/connections/{created['id']}/streams/csv.data/preview?limit=5")
    if not preview.get("rows"):
        raise SystemExit("csv bronze empty")


def run_stripe() -> None:
    expected = json.loads((ROOT / "expected_mrr_stripe.json").read_text(encoding="utf-8"))
    api("POST", "/v1/tenant")
    existing = [c for c in api("GET", "/v1/connections") if c["name"] == "stripe"]
    if existing:
        conn_id = existing[0]["id"]
    else:
        created = api(
            "POST",
            "/v1/connections",
            json={
                "connector": "stripe",
                "name": "stripe",
                "config": {"account_label": "recette"},
                "secret": {"api_key": "sk_test_atelier"},
            },
        )
        conn_id = created["id"]
    test = api("POST", f"/v1/connections/{conn_id}/test")
    if not test.get("ok"):
        raise SystemExit(test)
    discovered = api("POST", f"/v1/connections/{conn_id}/discover")
    streams = [
        {
            "stream": stream["stream"],
            "selected": True,
            "mode": "full",
            "cursor_column": None,
            "sensitive_columns": ["email"] if stream["stream"] == "customer" else [],
        }
        for stream in discovered["streams"]
    ]
    api("PATCH", f"/v1/connections/{conn_id}", json={"streams": streams})
    load = api("POST", "/v1/runs", json={"kind": "load", "connection_id": conn_id})
    wait_run(load["runs"][0]["id"])
    api("PUT", "/v1/domains/saas_revenue", json={"status": "active"})
    saved = api(
        "PUT",
        "/v1/domains/saas_revenue/definition",
        json={
            "bindings": {
                "subscription_month": {
                    "method": "stripe",
                    "connection_id": conn_id,
                    "stream": "subscription_month",
                    "columns": {
                        "account_id": "account_id",
                        "month": "month",
                        "is_active": "active",
                        "seats": "seats",
                        "unit_price_cents": "seat_cents",
                        "billing_interval": "interval",
                        "currency": "currency",
                        "discount_rate": "discount",
                        "is_trial": "in_trial",
                        "is_paused": "paused",
                        "billing_anchor_month": "billing_month",
                        "plan_id": "plan_id",
                    },
                    "constants": {"annual_billed_months": 10},
                }
            },
            "parameters": {
                "annual_normalization": "divide_by_12",
                "discount": "deduct_while_active",
                "trial": "exclude_until_paid",
                "paused": "exclude",
                "unpaid": "include_until_cancel",
                "currency_conversion": {"method": "fixed_rates", "rates": {"USD": "0.92"}},
            },
        },
    )
    build = api("POST", "/v1/runs", json={"kind": "build", "domain": "saas_revenue", "target": "draft"})
    wait_run(build["runs"][0]["id"])
    for month, values in expected["months"].items():
        got = query("mrr", month, target="draft")
        obtained = got["rows"][0]["value"] if got.get("rows") else "0.00"
        if obtained != values["mrr_eur"]:
            raise SystemExit(f"stripe draft mismatch {month}: {obtained} != {values['mrr_eur']}")
    print("stripe recette ok", saved["content_hash"])


if __name__ == "__main__":
    main()
