"""Published reads refuse unsigned live models and keep related rows joined."""

from data_plane.core import Caller, PlaneError
from data_plane.engine import complete_build_graph, medallion_build_graph
from data_plane.published_read import (
    _require_published,
    published_catalog,
    published_identifier,
    related_join,
    relation_via,
)


class FakeResult:
    def __init__(self, row=None, rows=None):
        self._row = row
        self._rows = rows or []

    def fetchone(self):
        return self._row

    def fetchall(self):
        return self._rows


class FakeConn:
    def __init__(self, *, signed_model: bool):
        self.signed_model = signed_model

    def execute(self, sql, params=None):
        text = " ".join(str(sql).split())
        if "FROM plane.activations" in text:
            return FakeResult({"domain": "discovered_accounts", "signed_version": 1})
        if "FROM plane.domain_models" in text and "status=%s" in text:
            if params and params[-1] == "signed" and self.signed_model:
                return FakeResult(
                    {
                        "domain": "discovered_accounts",
                        "status": "signed",
                        "ontology": {"concepts": [], "mappings": []},
                        "canonical": {"objects": [{"id": "dim_accounts", "concept": "accounts"}]},
                        "ossie": {"metrics": [{"name": "accounts_count"}]},
                    }
                )
            return FakeResult(None)
        if "FROM plane.domain_models" in text:
            return FakeResult(
                {
                    "domain": "discovered_accounts",
                    "status": "draft",
                    "ontology": {"concepts": [], "mappings": []},
                    "canonical": {"objects": [{"id": "dim_draft"}]},
                    "ossie": {"metrics": []},
                }
            )
        if "FROM plane.gold_batches" in text:
            return FakeResult(
                {
                    "batch_id": "b1",
                    "definition_version": 1,
                    "built_at": type("T", (), {"isoformat": lambda self: "2026-12-30T00:00:00"})(),
                }
            )
        if "FROM plane.definitions" in text:
            return FakeResult(
                {
                    "version": 1,
                    "content_hash": "abc",
                    "signed_at": None,
                    "signed_by": None,
                    "bindings": {},
                }
            )
        return FakeResult(None)


def test_live_read_requires_signed_tenant_model():
    caller = Caller(tenant="trecette0001", sub="u1", role="reader", act=None, trace_id="t")
    try:
        _require_published(FakeConn(signed_model=False), caller, "discovered_accounts", "live")
    except PlaneError as exc:
        assert exc.code == "METRIC_NOT_SIGNED"
        return
    raise AssertionError("live read should refuse a draft-only tenant model")


def test_live_read_accepts_signed_tenant_model():
    caller = Caller(tenant="trecette0001", sub="u1", role="reader", act=None, trace_id="t")
    model, batch, definition = _require_published(
        FakeConn(signed_model=True),
        caller,
        "discovered_accounts",
        "live",
    )
    assert model["status"] == "signed"
    assert batch["batch_id"] == "b1"
    assert definition["version"] == 1


def test_published_catalog_lists_signed_objects():
    view = published_catalog(FakeConn(signed_model=True), "trecette0001", "discovered_accounts")
    assert view["objects"][0]["id"] == "dim_accounts"
    assert "accounts_count" in view["metrics"]


def test_related_join_follows_forward_and_reverse_links():
    accounts = {"id": "fact_public_accounts", "concept": "accounts", "grain": ["id", "period"]}
    plans = {"id": "dim_public_plans", "concept": "plans", "grain": ["id"]}
    subscriptions = {"id": "dim_public_subscriptions", "concept": "subscriptions", "grain": ["id"]}
    record = {"id": "acc_008", "plan_id": "plan_starter"}
    forward = related_join(
        {"from": "accounts", "to": "plans", "via": "plan_id"},
        "accounts",
        record,
        accounts,
        plans,
    )
    reverse = related_join(
        {"from": "subscriptions", "to": "accounts", "via": "account_id"},
        "accounts",
        record,
        accounts,
        subscriptions,
    )
    assert forward == ("id", "plan_starter")
    assert reverse == ("account_id", "acc_008")
    inferred = related_join(
        {
            "from": "account",
            "to": "plan",
            "statement": "account references plan via plan_id. Identifiers stay distinct.",
        },
        "account",
        {"id": "acc_001", "plan_id": "plan_starter"},
        {"id": "fact_public_accounts", "concept": "account", "grain": ["id", "period"]},
        {"id": "fact_public_plans", "concept": "plan", "grain": ["id"], "attributes": ["id", "name"]},
    )
    assert inferred == ("id", "plan_starter")
    assert relation_via({"statement": "subscription references account via account_id."}, {}, {"attributes": ["account_id"]}) == "account_id"


def test_published_identifier_reads_grain_keys():
    assert published_identifier("Montre la fiche acc_001.") == "acc_001"
    assert published_identifier("Show plan_starter") == "plan_starter"
    assert published_identifier("Montre cette fiche.") is None


def test_medallion_build_graph_emits_staging_and_silver():
    nodes, edges = medallion_build_graph(
        ["public_accounts"],
        ["fact_public_accounts"],
        {"fact_public_accounts": "SELECT * FROM {{ ref('slv_public_accounts') }}"},
    )
    kinds = {node["kind"] for node in nodes}
    assert {"stream", "staging", "intermediate", "gold"} <= kinds
    assert {"from": "bronze.public_accounts", "to": "stg_public_accounts"} in edges
    assert {"from": "stg_public_accounts", "to": "slv_public_accounts"} in edges
    assert {"from": "slv_public_accounts", "to": "fact_public_accounts"} in edges


def test_complete_build_graph_fills_old_batches():
    nodes, edges = complete_build_graph(
        {
            "nodes": [
                {"id": "bronze.public_accounts", "kind": "stream"},
                {"id": "fact_public_accounts", "kind": "gold"},
            ],
            "sql": {
                "stg_public_accounts": "SELECT * FROM {{ source('bronze', 'public_accounts') }}",
                "slv_public_accounts": "SELECT * FROM {{ ref('stg_public_accounts') }}",
                "fact_public_accounts": "SELECT * FROM {{ ref('slv_public_accounts') }}",
            },
        }
    )
    kinds = {node["kind"] for node in nodes}
    assert "staging" in kinds
    assert "intermediate" in kinds
    assert edges
