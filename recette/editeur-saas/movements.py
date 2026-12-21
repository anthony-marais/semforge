"""Write expected_movements.json from the recette database.

Does not modify generate.py. Uses the same signed MRR rules as the oracle.
"""

from __future__ import annotations

import json
import os
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from generate import DEFAULT_PARAMS, counted_mrr

ROOT = Path(__file__).resolve().parent


def q2(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def q4(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP))


def main() -> None:
    dsn = os.environ.get(
        "RECETTE_DATABASE_URL",
        "postgresql://recette:atelier-recette@localhost:5436/editeur",
    )
    with psycopg.connect(dsn, row_factory=dict_row) as conn:
        rows = list(
            conn.execute(
                """
                SELECT account_id, month::text AS month, active, seats, seat_cents,
                       interval, currency, discount, in_trial, paused, billing_month, plan_id
                FROM public.subscription_month
                ORDER BY account_id, month
                """
            ).fetchall()
        )
    by_month: dict[str, dict[str, Decimal]] = defaultdict(dict)
    for row in rows:
        payload = {
            "active": row["active"],
            "in_trial": row["in_trial"],
            "paused": row["paused"],
            "seats": row["seats"],
            "seat_cents": row["seat_cents"],
            "interval": row["interval"],
            "discount": row["discount"],
            "currency": row["currency"],
            "month": str(row["month"])[:10],
            "billing_month": row["billing_month"],
        }
        month = str(row["month"])[:7]
        by_month[month][str(row["account_id"])] = counted_mrr(payload, DEFAULT_PARAMS)

    months = sorted(by_month)
    accounts = sorted({account_id for values in by_month.values() for account_id in values})
    paid_before = {account_id: False for account_id in accounts}
    expected: dict[str, dict] = {"months": {}}
    prev_total = Decimal(0)
    prev_paying = 0
    for index, month in enumerate(months):
        buckets = {
            "mrr_new": Decimal(0),
            "mrr_reactivation": Decimal(0),
            "mrr_expansion": Decimal(0),
            "mrr_contraction": Decimal(0),
            "mrr_churn": Decimal(0),
        }
        ending = Decimal(0)
        paying = 0
        churned = 0
        previous_month = months[index - 1] if index else None
        for account_id in accounts:
            previous = by_month[previous_month].get(account_id, Decimal(0)) if previous_month else Decimal(0)
            current = by_month[month].get(account_id, Decimal(0))
            ending += current
            if current > 0:
                paying += 1
            if previous == 0 and current > 0:
                key = "mrr_reactivation" if paid_before[account_id] else "mrr_new"
                buckets[key] += current
            elif previous > 0 and current > previous:
                buckets["mrr_expansion"] += current - previous
            elif previous > current > 0:
                buckets["mrr_contraction"] += previous - current
            elif previous > 0 and current == 0:
                buckets["mrr_churn"] += previous
                churned += 1
            if current > 0:
                paid_before[account_id] = True
        signed = (
            buckets["mrr_new"]
            + buckets["mrr_reactivation"]
            + buckets["mrr_expansion"]
            - buckets["mrr_contraction"]
            - buckets["mrr_churn"]
        )
        if q2(signed) != q2(ending - prev_total):
            raise SystemExit(f"{month} movements {q2(signed)} != delta {q2(ending - prev_total)}")
        starting = prev_total
        nrr = (
            (starting + buckets["mrr_expansion"] + buckets["mrr_reactivation"] - buckets["mrr_contraction"] - buckets["mrr_churn"])
            / starting
            if starting > 0
            else Decimal(0)
        )
        grr = (starting - buckets["mrr_contraction"] - buckets["mrr_churn"]) / starting if starting > 0 else Decimal(0)
        logo = Decimal(churned) / Decimal(prev_paying) if prev_paying else Decimal(0)
        expected["months"][month] = {
            "mrr_eur": q2(ending),
            "mrr_delta": q2(ending - prev_total),
            **{key: q2(value) for key, value in buckets.items()},
            "logo_churn_rate": q4(logo),
            "nrr": q4(nrr),
            "grr": q4(grr),
        }
        prev_total = ending
        prev_paying = paying
    path = ROOT / "expected_movements.json"
    path.write_text(json.dumps(expected, indent=2) + "\n", encoding="utf-8")
    print("wrote", path, "months", len(expected["months"]))


if __name__ == "__main__":
    main()
