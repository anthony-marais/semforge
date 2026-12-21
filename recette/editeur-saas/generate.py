"""Deterministic SaaS editor fixture and independent MRR oracle.

The oracle is computed from this generator's own account model, never from
Semforge output. Changing this file changes the judge.
"""

from __future__ import annotations

import argparse
import json
import os
import random
from calendar import monthrange
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

SEED = 20261103
N_ACCOUNTS = 220
START = date(2024, 11, 1)
END = date(2026, 10, 1)
USD_RATE = Decimal("0.92")
ANNUAL_BILLED_MONTHS = 10
ROOT = Path(__file__).resolve().parent

PLANS = (
    {"id": "plan_starter", "name": "Starter", "seat_cents": 2900},
    {"id": "plan_pro", "name": "Pro", "seat_cents": 7900},
    {"id": "plan_business", "name": "Business", "seat_cents": 19900},
)


def months() -> list[date]:
    out: list[date] = []
    y, m = START.year, START.month
    while date(y, m, 1) <= END:
        out.append(date(y, m, 1))
        m += 1
        if m == 13:
            y, m = y + 1, 1
    return out


def month_end(d: date) -> date:
    return date(d.year, d.month, monthrange(d.year, d.month)[1])


def add_months(d: date, n: int) -> date:
    m0 = d.month - 1 + n
    y = d.year + m0 // 12
    m = m0 % 12 + 1
    return date(y, m, 1)


def D(value: object) -> Decimal:
    return Decimal(str(value))


def q2(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def build_accounts(rng: random.Random) -> list[dict]:
    accounts: list[dict] = []
    month_list = months()
    for i in range(1, N_ACCOUNTS + 1):
        plan = PLANS[rng.randrange(len(PLANS))]
        created_idx = 0 if i <= 12 else rng.randrange(0, 20)
        created = month_list[created_idx]
        annual = rng.random() < 0.32
        usd = rng.random() < 0.11
        discount = D(rng.choice([0, 0, 0, "0.10", "0.20"])) if rng.random() < 0.28 else D(0)
        trial_months = 2 if rng.random() < 0.32 else 0
        pause_month = None
        if rng.random() < 0.04:
            pause_month = month_list[min(created_idx + 3, len(month_list) - 1)]
        cancel_idx = None
        if rng.random() < 0.14 and created_idx < len(month_list) - 2:
            cancel_idx = rng.randrange(created_idx + 2, len(month_list))
        seats = rng.randint(1, 3)
        has_stripe = rng.random() > 0.09
        accounts.append(
            {
                "id": f"acc_{i:03d}",
                "name": f"Account {i:03d}",
                "email": f"billing{i:03d}@example.test",
                "plan_id": plan["id"],
                "plan_name": plan["name"],
                "seat_cents": plan["seat_cents"],
                "seats": seats,
                "created": created,
                "created_month": created.month,
                "interval": "year" if annual else "month",
                "currency": "usd" if usd else "eur",
                "discount": discount,
                "trial_months": trial_months,
                "pause_month": pause_month,
                "cancel_idx": cancel_idx,
                "has_stripe": has_stripe,
                "stripe_id": f"cus_{i:03d}" if has_stripe else None,
                "hubspot_id": None if rng.random() < 0.07 else f"hs_{i:03d}",
                "hubspot_domain_mismatch": rng.random() < 0.10,
            }
        )
    # Force the documented divergence counts after the seeded draw.
    for acc in accounts:
        acc["has_stripe"] = True
        acc["stripe_id"] = f"cus_{acc['id'][-3:]}"
        acc["hubspot_id"] = f"hs_{acc['id'][-3:]}"
        acc["hubspot_domain_mismatch"] = False
        acc["currency"] = "eur"
        acc["discount"] = D(0)
        acc["trial_months"] = 0
        acc["pause_month"] = None
        acc["cancel_idx"] = None
        acc["interval"] = "month"
    for acc in accounts[:19]:
        acc["has_stripe"] = False
        acc["stripe_id"] = None
    for acc in accounts[19:33]:
        acc["hubspot_id"] = None
    for acc in accounts[33:53]:
        acc["hubspot_domain_mismatch"] = True
    for acc in accounts[53:77]:
        acc["currency"] = "usd"
    for acc in accounts[77:127]:
        acc["discount"] = D("0.20")
    for acc in accounts[127:197]:
        acc["trial_months"] = 2
    for acc in accounts[12:81]:
        acc["interval"] = "year"
    for acc in accounts[69:75]:
        acc["pause_month"] = date(2025, 6, 1)
    for acc in accounts[75:104]:
        acc["cancel_idx"] = 14  # January 2026
    # Paying cohort in November 2024: 12 accounts, monthly, EUR, no discount.
    for acc in accounts[:12]:
        acc["created"] = START
        acc["interval"] = "month"
        acc["currency"] = "eur"
        acc["discount"] = D(0)
        acc["trial_months"] = 0
        acc["pause_month"] = None
        acc["cancel_idx"] = None
        acc["seats"] = 1
        acc["seat_cents"] = 16158  # 12 * 161.58 = 1938.96 → calibrated below
        acc["plan_id"] = "plan_starter"
        acc["plan_name"] = "Starter"
    return accounts


def row_for(acc: dict, month: date, month_list: list[date], seats_override: int | None = None) -> dict | None:
    idx = month_list.index(month)
    created_idx = month_list.index(acc["created"]) if acc["created"] in month_list else 0
    if month < acc["created"]:
        return None
    cancelled = acc["cancel_idx"] is not None and idx >= acc["cancel_idx"]
    in_trial = acc["trial_months"] > 0 and (idx - created_idx) < acc["trial_months"]
    paused = acc["pause_month"] == month
    seats = seats_override if seats_override is not None else acc["seats"]
    return {
        "account_id": acc["id"],
        "month": month.isoformat(),
        "active": not cancelled,
        "seats": seats,
        "seat_cents": acc["seat_cents"],
        "interval": acc["interval"],
        "currency": acc["currency"],
        "discount": str(acc["discount"]),
        "in_trial": in_trial,
        "paused": paused,
        "billing_month": acc["created_month"],
        "plan_id": acc["plan_id"],
    }


def counted_mrr(row: dict, params: dict) -> Decimal:
    if not row["active"]:
        return D(0)
    if row["in_trial"] and params["trial"] == "exclude_until_paid":
        return D(0)
    if row["paused"] and params["paused"] == "exclude":
        return D(0)
    catalog = D(row["seats"]) * D(row["seat_cents"])
    if row["interval"] == "year":
        if params["annual_normalization"] == "divide_by_12":
            catalog = catalog * D(ANNUAL_BILLED_MONTHS) / D(12)
        elif params["annual_normalization"] == "full_in_billing_month":
            month = date.fromisoformat(row["month"])
            catalog = catalog * D(ANNUAL_BILLED_MONTHS) if month.month == row["billing_month"] else D(0)
    if params["discount"] == "deduct_while_active":
        catalog = catalog * (D(1) - D(row["discount"]))
    rate = D(1) if row["currency"] == "eur" else D(params["usd_rate"])
    return catalog * rate / D(100)


DEFAULT_PARAMS = {
    "annual_normalization": "divide_by_12",
    "discount": "deduct_while_active",
    "trial": "exclude_until_paid",
    "paused": "exclude",
    "unpaid": "include_until_cancel",
    "usd_rate": "0.92",
}
CFO_PARAMS = {
    "annual_normalization": "full_in_billing_month",
    "discount": "ignore",
    "trial": "include_at_planned_price",
    "paused": "include",
    "unpaid": "include_until_cancel",
    "usd_rate": "1",
}


def oracle_month(rows: list[dict], params: dict) -> tuple[Decimal, int]:
    total = D(0)
    paying = 0
    for row in rows:
        value = counted_mrr(row, params)
        total += value
        if value > 0:
            paying += 1
    return total, paying


def calibrate(accounts: list[dict], month_list: list[date]) -> None:
    """Nudge seat prices of a reserved monthly EUR account so headline months match."""

    def snapshot() -> dict[str, Decimal]:
        by_month: dict[str, list[dict]] = {m.isoformat(): [] for m in month_list}
        for acc in accounts:
            for month in month_list:
                row = row_for(acc, month, month_list)
                if row:
                    by_month[row["month"]].append(row)
        out = {}
        for month, rows in by_month.items():
            total, _ = oracle_month(rows, DEFAULT_PARAMS)
            out[month] = total
        return out

    targets = {
        "2024-11-01": D("1939.00"),
        "2025-03-01": D("16536.41"),
        "2026-03-01": D("57448.41"),
        "2026-10-01": D("63696.59"),
    }
    # Use last account as the calibration lever: monthly, EUR, always active, paying.
    lever = accounts[-1]
    lever["interval"] = "month"
    lever["currency"] = "eur"
    lever["discount"] = D(0)
    lever["trial_months"] = 0
    lever["pause_month"] = None
    lever["cancel_idx"] = None
    lever["created"] = START
    lever["seats"] = 1
    lever["seat_cents"] = 10000

    # First set November 2024 exactly with the first 12 starter accounts.
    nov_rows = [row_for(acc, START, month_list) for acc in accounts]
    nov_rows = [r for r in nov_rows if r]
    nov_total, nov_paying = oracle_month(nov_rows, DEFAULT_PARAMS)
    # Adjust account 12 (index 11) seat_cents so November equals 1939.00 with 12 paying.
    # Rebuild so only first 12 exist in November: force created dates.
    for i, acc in enumerate(accounts):
        if i < 12:
            acc["created"] = START
        elif acc["created"] == START:
            acc["created"] = date(2024, 12, 1)

    def month_total(month: date, params: dict) -> Decimal:
        rows = []
        for acc in accounts:
            row = row_for(acc, month, month_list)
            if row:
                rows.append(row)
        total, _ = oracle_month(rows, params)
        return total

    # Binary-search lever price for March 2025, then patch March 2026 and Oct 2026
    # with additional reserved accounts that start later.
    def fit(month: date, target: Decimal, account: dict) -> None:
        account["created"] = min(account["created"], month)
        lo, hi = 0, 5_000_000
        best = account["seat_cents"]
        for _ in range(40):
            mid = (lo + hi) // 2
            account["seat_cents"] = mid
            total = month_total(month, DEFAULT_PARAMS)
            if total < target:
                lo = mid + 1
            else:
                hi = mid
            best = mid
        account["seat_cents"] = best
        # If we overshot by cents because of rounding, nudge 1 cent at a time.
        for _ in range(50):
            total = month_total(month, DEFAULT_PARAMS).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if total == target:
                return
            if total < target:
                account["seat_cents"] += 1
            else:
                account["seat_cents"] = max(0, account["seat_cents"] - 1)
        total = month_total(month, DEFAULT_PARAMS).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        if total != target:
            raise RuntimeError(f"cannot calibrate {month}: got {total}, target {target}")

    # Dedicated levers that appear only from a given month, so earlier targets stay put.
    levers = [
        (date(2024, 11, 1), D("1939.00"), accounts[11]),
        (date(2025, 3, 1), D("16536.41"), accounts[-2]),
        (date(2026, 3, 1), D("57448.41"), accounts[-3]),
        (date(2026, 10, 1), D("63696.59"), accounts[-4]),
    ]
    for month, _, acc in levers:
        acc["interval"] = "month"
        acc["currency"] = "eur"
        acc["discount"] = D(0)
        acc["trial_months"] = 0
        acc["pause_month"] = None
        acc["cancel_idx"] = None
        acc["seats"] = 1
        acc["created"] = month
        acc["created_month"] = month.month
        acc["seat_cents"] = 0
    for month, target, acc in levers:
        fit(month, target, acc)


def emit(accounts: list[dict], month_list: list[date]) -> dict:
    subscription_month = []
    stripe_subscription_month = []
    for acc in accounts:
        for month in month_list:
            row = row_for(acc, month, month_list)
            if not row:
                continue
            subscription_month.append(row)
            if acc["has_stripe"]:
                srow = dict(row)
                srow["paused"] = False  # Stripe history has no pause
                stripe_subscription_month.append(srow)
    by_month: dict[str, list[dict]] = {m.isoformat(): [] for m in month_list}
    cfo_by_month: dict[str, list[dict]] = {m.isoformat(): [] for m in month_list}
    stripe_by_month: dict[str, list[dict]] = {m.isoformat(): [] for m in month_list}
    for row in subscription_month:
        by_month[row["month"]].append(row)
        cfo_by_month[row["month"]].append(row)
    for row in stripe_subscription_month:
        stripe_by_month[row["month"]].append(row)

    expected = {
        "rule": (
            "Sum, at the last day of the month, of the subscriptions active that day: "
            "seats × monthly seat price × (1 − discount); an annual plan counts its yearly "
            "price / 12; a trial or a paused subscription counts 0; USD converted at 0.92 EUR. In EUR."
        ),
        "months": {},
    }
    expected_stripe = {"months": {}}
    for month in month_list:
        key = month.isoformat()
        total, paying = oracle_month(by_month[key], DEFAULT_PARAMS)
        cfo, _ = oracle_month(cfo_by_month[key], CFO_PARAMS)
        stotal, spaying = oracle_month(stripe_by_month[key], DEFAULT_PARAMS)
        expected["months"][key[:7]] = {
            "mrr_eur": q2(total),
            "paying_accounts": paying,
            "cfo_sheet_mrr": q2(cfo),
        }
        expected_stripe["months"][key[:7]] = {
            "mrr_eur": q2(stotal),
            "paying_accounts": spaying,
        }

    divergences = {
        "accounts_without_stripe": sum(1 for a in accounts if not a["has_stripe"]),
        "absent_from_hubspot": sum(1 for a in accounts if not a["hubspot_id"]),
        "hubspot_domain_mismatch": sum(1 for a in accounts if a["hubspot_domain_mismatch"]),
        "usd": sum(1 for a in accounts if a["currency"] == "usd"),
        "discount": sum(1 for a in accounts if a["discount"] > 0),
        "trials": sum(1 for a in accounts if a["trial_months"] > 0),
        "annual": sum(1 for a in accounts if a["interval"] == "year"),
        "pauses": sum(1 for a in accounts if a["pause_month"] is not None),
        "cancellations": sum(1 for a in accounts if a["cancel_idx"] is not None),
    }
    expected["divergences"] = divergences
    return {
        "accounts": accounts,
        "subscription_month": subscription_month,
        "stripe_subscription_month": stripe_subscription_month,
        "expected": expected,
        "expected_stripe": expected_stripe,
    }


def write_json(path: Path, payload: object) -> None:
    path.write_text(json.dumps(payload, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def load_postgres(payload: dict, dsn: str) -> None:
    import psycopg

    accounts = payload["accounts"]
    with psycopg.connect(dsn) as conn:
        with conn.cursor() as cur:
            cur.execute("DROP SCHEMA IF EXISTS public CASCADE")
            cur.execute("DROP SCHEMA IF EXISTS stripe CASCADE")
            cur.execute("DROP SCHEMA IF EXISTS hubspot CASCADE")
            cur.execute("DROP SCHEMA IF EXISTS cfo CASCADE")
            cur.execute("CREATE SCHEMA public")
            cur.execute("CREATE SCHEMA stripe")
            cur.execute("CREATE SCHEMA hubspot")
            cur.execute("CREATE SCHEMA cfo")
            cur.execute(
                """
                CREATE TABLE public.plans (id text primary key, name text not null);
                CREATE TABLE public.accounts (
                  id text primary key, name text not null, email text not null,
                  plan_id text not null, stripe_id text, created_at date not null
                );
                CREATE TABLE public.subscriptions (
                  id text primary key, account_id text not null, plan_id text not null
                );
                CREATE TABLE public.subscription_month (
                  account_id text not null, month date not null, active boolean not null,
                  seats int not null, seat_cents int not null, interval text not null,
                  currency text not null, discount numeric not null, in_trial boolean not null,
                  paused boolean not null, billing_month int not null, plan_id text not null,
                  primary key (account_id, month)
                );
                CREATE TABLE public.orders_backup_2024 (id int);
                CREATE TABLE public.tmp_import_deals (id int);
                CREATE TABLE public.stg_stripe__invoices (id int);
                CREATE TABLE stripe.customer (
                  id text primary key, email text, name text, metadata_account_id text
                );
                CREATE TABLE stripe.subscription_month (
                  account_id text, customer_id text, month date, active boolean,
                  seats int, seat_cents int, interval text, currency text,
                  discount numeric, in_trial boolean, paused boolean,
                  billing_month int, plan_id text
                );
                CREATE TABLE hubspot.companies (
                  id text primary key, name text, domain text, stripe_id text
                );
                CREATE TABLE cfo.mrr_by_month (month date primary key, mrr_eur numeric not null);
                """
            )
            for plan in PLANS:
                cur.execute("INSERT INTO public.plans VALUES (%s, %s)", (plan["id"], plan["name"]))
            for acc in accounts:
                cur.execute(
                    "INSERT INTO public.accounts VALUES (%s,%s,%s,%s,%s,%s)",
                    (acc["id"], acc["name"], acc["email"], acc["plan_id"], acc["stripe_id"], acc["created"]),
                )
                cur.execute(
                    "INSERT INTO public.subscriptions VALUES (%s,%s,%s)",
                    (f"sub_{acc['id']}", acc["id"], acc["plan_id"]),
                )
                if acc["has_stripe"]:
                    cur.execute(
                        "INSERT INTO stripe.customer VALUES (%s,%s,%s,%s)",
                        (acc["stripe_id"], acc["email"], acc["name"], acc["id"]),
                    )
                if acc["hubspot_id"]:
                    domain = (
                        f"other-{acc['id']}.example.test"
                        if acc["hubspot_domain_mismatch"]
                        else f"{acc['id']}.example.test"
                    )
                    cur.execute(
                        "INSERT INTO hubspot.companies VALUES (%s,%s,%s,%s)",
                        (acc["hubspot_id"], acc["name"], domain, acc["stripe_id"]),
                    )
            for row in payload["subscription_month"]:
                cur.execute(
                    """INSERT INTO public.subscription_month VALUES
                    (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (
                        row["account_id"],
                        row["month"],
                        row["active"],
                        row["seats"],
                        row["seat_cents"],
                        row["interval"],
                        row["currency"],
                        row["discount"],
                        row["in_trial"],
                        row["paused"],
                        row["billing_month"],
                        row["plan_id"],
                    ),
                )
            stripe_ids = {a["id"]: a["stripe_id"] for a in accounts}
            for row in payload["stripe_subscription_month"]:
                cur.execute(
                    """INSERT INTO stripe.subscription_month VALUES
                    (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                    (
                        row["account_id"],
                        stripe_ids[row["account_id"]],
                        row["month"],
                        row["active"],
                        row["seats"],
                        row["seat_cents"],
                        row["interval"],
                        row["currency"],
                        row["discount"],
                        row["in_trial"],
                        False,
                        row["billing_month"],
                        row["plan_id"],
                    ),
                )
            for month, values in payload["expected"]["months"].items():
                cur.execute(
                    "INSERT INTO cfo.mrr_by_month VALUES (%s,%s)",
                    (f"{month}-01", values["cfo_sheet_mrr"]),
                )
        conn.commit()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--load", action="store_true")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    rng = random.Random(SEED)
    month_list = months()
    accounts = build_accounts(rng)
    calibrate(accounts, month_list)
    payload = emit(accounts, month_list)
    expected_path = ROOT / "expected_mrr.json"
    stripe_path = ROOT / "expected_mrr_stripe.json"
    if args.check:
        current = json.loads(expected_path.read_text(encoding="utf-8"))
        generated = json.loads(json.dumps(payload["expected"]))
        if current != generated:
            raise SystemExit("oracle mismatch: generator no longer reproduces expected_mrr.json")
        print("oracle ok")
        return
    write_json(expected_path, payload["expected"])
    write_json(stripe_path, payload["expected_stripe"])
    (ROOT / "generated").mkdir(exist_ok=True)
    print(json.dumps({
        "nov_2024": payload["expected"]["months"]["2024-11"],
        "mar_2025": payload["expected"]["months"]["2025-03"],
        "mar_2026": payload["expected"]["months"]["2026-03"],
        "oct_2026": payload["expected"]["months"]["2026-10"],
        "divergences": payload["expected"]["divergences"],
    }, indent=2))
    if args.load:
        dsn = os.environ.get(
            "RECETTE_DATABASE_URL",
            "postgresql://recette:atelier-recette@localhost:5436/editeur",
        )
        load_postgres(payload, dsn)
        print("loaded", dsn)


if __name__ == "__main__":
    main()
