"""Published reads refuse an omitted domain when several domains are signed."""

from data_plane.core import PlaneError
from data_plane.engine import resolve_read_domain


class FakeResult:
    def __init__(self, rows):
        self._rows = rows

    def fetchall(self):
        return self._rows

    def fetchone(self):
        return self._rows[0] if self._rows else None


class FakeConn:
    def __init__(self, signed: list[str]):
        self.signed = signed

    def execute(self, sql, params=None):
        _ = params
        text = " ".join(str(sql).split())
        if "signed_version IS NOT NULL" in text:
            return FakeResult([{"domain": domain} for domain in self.signed])
        return FakeResult([{"domain": domain} for domain in self.signed])


def test_two_signed_domains_require_explicit_domain():
    conn = FakeConn(["facturation", "ventes"])
    try:
        resolve_read_domain(conn, "t1", None)
    except PlaneError as exc:
        assert exc.code == "VALIDATION_FAILED"
        assert "domain required" in exc.message
    else:
        raise AssertionError("missing domain must be refused")
    assert resolve_read_domain(conn, "t1", "facturation") == "facturation"


def test_single_signed_domain_still_requires_domain():
    conn = FakeConn(["ventes"])
    try:
        resolve_read_domain(conn, "t1", None)
    except PlaneError as exc:
        assert exc.code == "VALIDATION_FAILED"
        assert "domain required" in exc.message
    else:
        raise AssertionError("missing domain must be refused")
    assert resolve_read_domain(conn, "t1", "ventes") == "ventes"
