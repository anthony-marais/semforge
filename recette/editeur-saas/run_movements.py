"""Judge: pack 1.1.0 movements match expected_movements.json; live MRR oracle unchanged."""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from run import api, query, wait_run  # noqa: E402


METRICS = [
    "mrr_new",
    "mrr_reactivation",
    "mrr_expansion",
    "mrr_contraction",
    "mrr_churn",
    "logo_churn_rate",
    "nrr",
    "grr",
]


def main() -> None:
    expected_mrr = json.loads((ROOT / "expected_mrr.json").read_text(encoding="utf-8"))
    expected = json.loads((ROOT / "expected_movements.json").read_text(encoding="utf-8"))
    live_march = query("mrr", "2025-03", target="live")["rows"][0]["value"]
    if live_march != expected_mrr["months"]["2025-03"]["mrr_eur"]:
        raise SystemExit(f"live march drifted {live_march}")
    signed = api("GET", "/v1/domains/saas_revenue/definition")
    bindings = (signed.get("signed") or {}).get("bindings") or (signed.get("draft") or {}).get("bindings")
    parameters = (signed.get("signed") or {}).get("parameters")
    api(
        "PUT",
        "/v1/domains/saas_revenue/definition",
        json={"pack_version": "1.1.0", "bindings": bindings, "parameters": parameters},
    )
    build = api("POST", "/v1/runs", json={"kind": "build", "domain": "saas_revenue", "target": "draft"})
    wait_run(build["runs"][0]["id"])
    for month, values in expected["months"].items():
        draft_mrr = query("mrr", month, target="draft")["rows"][0]["value"]
        if draft_mrr != values["mrr_eur"]:
            raise SystemExit(f"{month} draft mrr {draft_mrr} != {values['mrr_eur']}")
        for metric in METRICS:
            got = api(
                "POST",
                "/v1/metrics/query",
                json={"metric": metric, "period": {"from": month, "to": month}, "target": "draft"},
            )
            obtained = got["rows"][0]["value"] if got.get("rows") else None
            if obtained != values[metric]:
                raise SystemExit(f"{month} {metric} {obtained} != {values[metric]}")
        live = query("mrr", month, target="live")["rows"][0]["value"]
        if live != expected_mrr["months"][month]["mrr_eur"]:
            raise SystemExit(f"{month} live mrr drifted {live}")
    top = api(
        "POST",
        "/v1/metrics/query",
        json={
            "metric": "mrr",
            "period": {"from": "2025-03", "to": "2025-03"},
            "target": "draft",
            "top": 5,
            "group_by": ["account_name"],
        },
    )
    if len(top.get("rows") or []) != 5:
        raise SystemExit(f"top accounts {top}")
    print("movements ok", expected["months"]["2025-03"]["mrr_delta"])


if __name__ == "__main__":
    main()
