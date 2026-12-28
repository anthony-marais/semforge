"""Remove a retained domain, or every retained domain, without touching sources."""

from __future__ import annotations

import re
from typing import Any

from data_plane.core import TENANT_RE, PlaneError

DOMAIN_RE = re.compile(r"^[a-z][a-z0-9_]{0,39}$")

DOMAIN_TABLES = (
    "plane.gold_batches",
    "plane.runs",
    "plane.definitions",
    "plane.domain_models",
    "plane.pack_drafts",
    "plane.identity_pairs",
    "plane.match_pairs",
    "plane.schedules",
    "plane.activations",
)


def assert_domain(domain: str) -> str:
    if not DOMAIN_RE.fullmatch(domain):
        raise PlaneError("VALIDATION_FAILED", "bad domain")
    return domain


def forget_domain(conn: Any, tenant: str, domain: str) -> dict[str, str]:
    if not TENANT_RE.fullmatch(tenant):
        raise PlaneError("VALIDATION_FAILED", "bad tenant")
    assert_domain(domain)
    row = conn.execute(
        "SELECT domain FROM plane.activations WHERE tenant_id=%s AND domain=%s",
        (tenant, domain),
    ).fetchone()
    if not row:
        raise PlaneError("NOT_FOUND", "domain not found")
    conn.execute("SELECT plane.drop_domain_schemas(%s, %s)", (tenant, domain))
    conn.execute(
        """
        DELETE FROM plane.run_logs
        WHERE run_id IN (
            SELECT run_id FROM plane.runs WHERE tenant_id=%s AND domain=%s
        )
        """,
        (tenant, domain),
    )
    for table in DOMAIN_TABLES:
        conn.execute(
            f"DELETE FROM {table} WHERE tenant_id=%s AND domain=%s",
            (tenant, domain),
        )
    return {"domain": domain, "status": "removed"}


def reset_domains(conn: Any, tenant: str) -> dict[str, Any]:
    if not TENANT_RE.fullmatch(tenant):
        raise PlaneError("VALIDATION_FAILED", "bad tenant")
    rows = conn.execute(
        "SELECT domain FROM plane.activations WHERE tenant_id=%s ORDER BY domain",
        (tenant,),
    ).fetchall()
    removed = [forget_domain(conn, tenant, str(row["domain"]))["domain"] for row in rows]
    return {"status": "reset", "removed": removed}
