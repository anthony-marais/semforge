"""Judge: signed app MRR vs Stripe MRR, explained by cause."""

from __future__ import annotations

import json
import sys
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from run import api  # noqa: E402


def q2(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01")))


def main() -> None:
    expected = json.loads((ROOT / "expected_mrr.json").read_text(encoding="utf-8"))
    expected_stripe = json.loads((ROOT / "expected_mrr_stripe.json").read_text(encoding="utf-8"))
    for month, values in expected["months"].items():
        gap = api(
            "POST",
            "/v1/metrics/stripe-gap",
            json={"period": {"from": month, "to": month}},
        )
        app_total = values["mrr_eur"]
        stripe_total = expected_stripe["months"][month]["mrr_eur"]
        want_gap = q2(Decimal(app_total) - Decimal(stripe_total))
        if gap.get("app_total") != app_total:
            raise SystemExit(f"{month} app {gap.get('app_total')} != {app_total}")
        if gap.get("stripe_total") != stripe_total:
            raise SystemExit(f"{month} stripe {gap.get('stripe_total')} != {stripe_total}")
        if gap.get("gap") != want_gap:
            raise SystemExit(f"{month} gap {gap.get('gap')} != {want_gap}")
        if gap.get("explained_total") != want_gap:
            raise SystemExit(
                f"{month} explained {gap.get('explained_total')} != gap {want_gap}"
            )
    march = api(
        "POST",
        "/v1/metrics/stripe-gap",
        json={"period": {"from": "2025-03", "to": "2025-03"}},
    )
    if march.get("gap") != "2343.17":
        raise SystemExit(f"march gap {march.get('gap')}")
    print("stripe gap ok", march["gap"])


if __name__ == "__main__":
    main()
