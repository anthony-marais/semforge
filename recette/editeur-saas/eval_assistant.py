"""Rules-mode assistant evaluation against the signed recette tenant."""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
from sign_token import load_env  # noqa: E402

load_env()
PLANE = os.environ.get("PLANE_API_URL", "http://localhost:8080")


def tenant() -> str:
    return os.environ.get("RECETTE_TENANT", "trecette0001")


def token() -> str:
    return subprocess.check_output(
        [sys.executable, str(ROOT / "sign_token.py"), "--tenant", tenant(), "--role", "reader"],
        text=True,
    ).strip()


def signed_domain() -> str:
    response = httpx.get(
        f"{PLANE}/v1/metrics",
        headers={"Authorization": f"Bearer {token()}"},
        timeout=30,
    )
    if response.status_code >= 400:
        raise SystemExit(f"metrics failed {response.status_code} {response.text}")
    domains = {
        str(item.get("domain"))
        for item in response.json()
        if item.get("signed") and item.get("domain")
    }
    if len(domains) != 1:
        raise SystemExit(f"eval assistant needs exactly one signed domain: {sorted(domains)}")
    return next(iter(domains))


def ask(question: str) -> dict:
    response = httpx.post(
        f"{PLANE}/v1/assistant/ask",
        headers={"Authorization": f"Bearer {token()}"},
        json={"question": question, "domain": signed_domain()},
        timeout=30,
    )
    if response.status_code >= 400:
        raise SystemExit(f"ask failed {response.status_code} {response.text}")
    return response.json()


def main() -> None:
    expected = json.loads((ROOT / "expected_mrr.json").read_text(encoding="utf-8"))
    march = expected["months"]["2026-03"]["mrr_eur"]
    asked = ask("What was MRR in March?")
    if asked.get("refused"):
        raise SystemExit(asked)
    if march not in asked.get("text", "") and march.replace(".", ",") not in asked.get("text", ""):
        raise SystemExit(f"mrr mismatch {asked}")
    citations = json.dumps(asked.get("citations") or [])
    if "mrr@" not in citations:
        raise SystemExit("citation missing")
    refused = ask("What is LTV?")
    if not refused.get("refused"):
        raise SystemExit(f"ltv should be refused {refused}")
    refused_cac = ask("What is CAC in March?")
    if not refused_cac.get("refused"):
        raise SystemExit(f"cac should be refused {refused_cac}")
    print("eval-assistant ok", asked["citations"][0]["version"])


if __name__ == "__main__":
    main()
