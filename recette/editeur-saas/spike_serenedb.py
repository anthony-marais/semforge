"""Spike: SereneDB reads signed Postgres Gold and replays the March 2025 oracle.

Postgres Gold stays the publication engine. query_metric still cites the signed version.
"""

from __future__ import annotations

import os
import subprocess
import sys
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

import httpx
import psycopg

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from sign_token import load_env  # noqa: E402

load_env()

PLANE = os.environ.get("PLANE_API_URL", "http://localhost:8080")
SERENEDB = os.environ.get("SERENEDB_URL", "host=127.0.0.1 port=7890 user=postgres dbname=postgres")
PLANE_PG = os.environ.get(
    "SERENEDB_PLANE_ATTACH",
    "host=host.docker.internal port=5432 dbname=plane user=postgres password=atelier-plane",
)


def tenant() -> str:
    return os.environ.get("RECETTE_TENANT", "trecette0001")


def token() -> str:
    return subprocess.check_output(
        [sys.executable, str(ROOT / "sign_token.py"), "--tenant", tenant(), "--role", "reader"],
        text=True,
    ).strip()


def q2(value: Decimal) -> str:
    return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def main() -> None:
    headers = {"Authorization": f"Bearer {token()}"}
    metric = httpx.post(
        f"{PLANE}/v1/metrics/query",
        headers=headers,
        json={
            "metric": "mrr",
            "domain": "saas_revenue",
            "period": {"from": "2025-03", "to": "2025-03"},
            "grain": "month",
            "target": "live",
        },
        timeout=30,
    )
    if metric.status_code >= 400:
        raise SystemExit(metric.text)
    payload = metric.json()
    citation = payload["citation"]["version"]
    expected = payload["rows"][0]["value"]

    with psycopg.connect(SERENEDB) as conn:
        conn.execute(
            f"ATTACH IF NOT EXISTS '{PLANE_PG}' AS gold (TYPE postgres, READ_ONLY)"
        )
        row = conn.execute(
            f"""
            SELECT SUM(mrr_eur) AS mrr
            FROM gold.g_{tenant()}__saas_revenue.fact_mrr_month
            WHERE month = DATE '2025-03-01'
            """
        ).fetchone()
    obtained = q2(Decimal(str(row[0])))
    if obtained != "16536.41" or expected != "16536.41":
        raise SystemExit(f"oracle mismatch serene={obtained} query_metric={expected}")
    if citation != "mrr@1" and not str(citation).startswith("mrr@"):
        raise SystemExit(f"citation mismatch {citation}")
    print("spike serenedb ok", {"mrr": obtained, "citation": citation, "gold": "postgres"})


if __name__ == "__main__":
    main()
