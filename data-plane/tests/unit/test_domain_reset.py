"""Domain reset drops one retained domain, or all of them, and keeps sources."""

import pytest

from data_plane.core import PlaneError
from data_plane.domain_reset import forget_domain, reset_domains


class FakeConn:
    def __init__(self, domains: list[str] | None = None) -> None:
        self.domains = list(domains or [])
        self.calls: list[tuple[str, tuple | None]] = []
        self._last = ""

    def execute(self, sql: str, params: tuple | None = None):
        self.calls.append((sql, params))
        self._last = sql
        if "DELETE FROM plane.activations" in sql and params:
            domain = params[1]
            self.domains = [item for item in self.domains if item != domain]
        return self

    def fetchone(self):
        if "FROM plane.activations" in self._last and "SELECT domain" in self._last:
            params = self.calls[-1][1] or ()
            domain = params[1] if len(params) > 1 else None
            if domain in self.domains:
                return {"domain": domain}
            return None
        return None

    def fetchall(self):
        return [{"domain": domain} for domain in self.domains]


def test_forget_domain_drops_gold_and_domain_rows() -> None:
    conn = FakeConn(["discovered_account"])
    result = forget_domain(conn, "tabcdefghijk", "discovered_account")
    assert result == {"domain": "discovered_account", "status": "removed"}
    sql = "\n".join(item[0] for item in conn.calls)
    assert "plane.drop_domain_schemas" in sql
    assert "DELETE FROM plane.domain_models" in sql
    assert "DELETE FROM plane.definitions" in sql
    assert "DELETE FROM plane.gold_batches" in sql
    assert "DELETE FROM plane.activations" in sql
    assert "plane.connections" not in sql
    assert conn.domains == []


def test_forget_domain_rejects_unknown_or_unsafe_id() -> None:
    conn = FakeConn(["discovered_account"])
    with pytest.raises(PlaneError) as missing:
        forget_domain(conn, "tabcdefghijk", "discovered_missing")
    assert missing.value.code == "NOT_FOUND"
    with pytest.raises(PlaneError) as unsafe:
        forget_domain(conn, "tabcdefghijk", "discovered_account;drop")
    assert unsafe.value.code == "VALIDATION_FAILED"


def test_reset_domains_removes_every_activation() -> None:
    conn = FakeConn(["ops_health", "saas_revenue"])
    result = reset_domains(conn, "tabcdefghijk")
    assert result["status"] == "reset"
    assert result["removed"] == ["ops_health", "saas_revenue"]
    assert conn.domains == []
    sql = "\n".join(item[0] for item in conn.calls)
    assert "plane.connections" not in sql
