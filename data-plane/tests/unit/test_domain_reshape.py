"""Human reshape rewrites Discovery drafts and never activates a domain."""

from data_plane.domain_reshape import reshape_candidates


class FakeResult:
    def __init__(self, row=None):
        self._row = row

    def fetchone(self):
        return self._row


class FakeConn:
    def __init__(self, candidates):
        self.candidates = candidates
        self.saved = None

    def execute(self, sql, params=None):
        text = " ".join(str(sql).split())
        if "FROM plane.ontology_runs" in text:
            return FakeResult({"run_id": "r1", "domain_candidates": self.candidates})
        if "UPDATE plane.ontology_runs" in text:
            self.saved = params[0]
            return FakeResult(None)
        return FakeResult(None)


def test_rename_and_move_keep_support_apart():
    candidates = [
        {
            "id": "discovered_orders",
            "name": "discovered orders",
            "streams": ["public.orders", "public.order_lines", "public.products"],
            "reference_streams": ["public.customers"],
        },
        {
            "id": "discovered_tickets",
            "name": "discovered tickets",
            "streams": ["public.tickets"],
            "reference_streams": ["public.customers"],
        },
    ]
    conn = FakeConn(candidates)
    renamed = reshape_candidates(
        conn, "t1", {"action": "rename", "candidate_id": "discovered_orders", "name": "ventes"}
    )
    assert renamed["activated"] is False
    assert renamed["published"] is False
    ventes = next(item for item in renamed["domain_candidates"] if item["id"] == "discovered_orders")
    assert ventes["name"] == "ventes"
    support = next(item for item in renamed["domain_candidates"] if item["id"] == "discovered_tickets")
    assert support["streams"] == ["public.tickets"]
