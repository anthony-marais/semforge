"""Judge: HubSpot gaps 14/20, accepting a pair changes the definition hash, MRR oracle unchanged."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from run import api, query, wait_run  # noqa: E402


def main() -> None:
    expected = json.loads((ROOT / "expected_mrr.json").read_text(encoding="utf-8"))
    live = query("mrr", "2025-03", target="live")["rows"][0]["value"]
    if live != expected["months"]["2025-03"]["mrr_eur"]:
        raise SystemExit(f"live march drifted {live}")

    existing = [c for c in api("GET", "/v1/connections") if c["name"] == "hubspot"]
    if existing:
        conn_id = existing[0]["id"]
    else:
        created = api(
            "POST",
            "/v1/connections",
            json={
                "connector": "hubspot",
                "name": "hubspot",
                "config": {"account_label": "recette"},
                "secret": {"access_token": "hs_test_atelier"},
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
            "sensitive_columns": [],
        }
        for stream in discovered["streams"]
    ]
    api("PATCH", f"/v1/connections/{conn_id}", json={"streams": streams})
    load = api("POST", "/v1/runs", json={"kind": "load", "connection_id": conn_id})
    wait_run(load["runs"][0]["id"])
    # Ensure postgres accounts extract exists for matching.
    app_conn = next(c for c in api("GET", "/v1/connections") if c["name"] == "app")
    matches = api("GET", "/v1/domains/saas_revenue/matches")
    if matches.get("absent_from_hubspot") != expected["divergences"]["absent_from_hubspot"]:
        raise SystemExit(f"absent {matches.get('absent_from_hubspot')}")
    if matches.get("hubspot_domain_mismatch") != expected["divergences"]["hubspot_domain_mismatch"]:
        raise SystemExit(f"domain mismatch {matches.get('hubspot_domain_mismatch')}")
    before = api("GET", "/v1/domains/saas_revenue/definition")
    before_hash = (before.get("draft") or before.get("signed") or {}).get("content_hash")
    candidate = next(
        pair
        for pair in matches["pairs"]
        if pair["reason"] == "matched" and pair["status"] != "accepted" and pair["right_id"]
    )
    updated = api(
        "PUT",
        "/v1/domains/saas_revenue/matches",
        json={
            "left_id": candidate["left_id"],
            "right_id": candidate["right_id"],
            "status": "accepted",
            "reason": candidate["reason"],
        },
    )
    after_hash = updated.get("content_hash")
    if not after_hash or after_hash == before_hash:
        raise SystemExit(f"hash unchanged {before_hash} {after_hash}")
    live_after = query("mrr", "2025-03", target="live")["rows"][0]["value"]
    if live_after != expected["months"]["2025-03"]["mrr_eur"]:
        raise SystemExit(f"mrr changed after match {live_after}")
    print("hubspot ok", matches["absent_from_hubspot"], matches["hubspot_domain_mismatch"], app_conn["id"])


if __name__ == "__main__":
    main()
