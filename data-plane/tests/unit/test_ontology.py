"""Ontology proposer stays figure-free and draft-only."""

from data_plane.ontology import _assert_no_figures, build_claims, build_graph, draft_ossie, ontology_view


def test_claims_mark_unverified_bronze_as_draft():
    claims = build_claims(
        [
            {
                "stream": "public.accounts",
                "columns": ["account_id", "name"],
                "types": {"account_id": "string", "name": "string"},
                "bronze": False,
                "verified": False,
                "connector": "postgres",
            }
        ],
        [],
    )
    assert claims
    assert all(claim["status"] == "draft" for claim in claims if claim["kind"] == "schema")


def test_timestamp_is_not_treated_as_a_figure():
    _assert_no_figures({"created_at": "2026-12-27T21:20:55.300613+00:00"})


def test_currency_amount_is_rejected():
    try:
        _assert_no_figures({"note": "16536.41"})
    except ValueError:
        return
    raise AssertionError("currency amount should be rejected")


def test_ossie_draft_has_no_figures():
    draft = draft_ossie(
        [
            {
                "stream": "public.subscription_month",
                "columns": ["account_id", "month"],
                "types": {"account_id": "string", "month": "date"},
            }
        ],
        [{"pack": "saas_revenue", "version": "1.1.0", "inputs": []}],
    )
    _assert_no_figures({"ossie_draft": draft, "activated": False})
    assert draft["status"] == "draft"


def test_ontology_view_builds_graph_without_figures():
    claims = build_claims(
        [
            {
                "stream": "public.subscription_month",
                "columns": ["account_id", "month"],
                "types": {"account_id": "string", "month": "date"},
                "bronze": True,
                "verified": True,
                "connector": "postgres",
            }
        ],
        [
            {
                "pack": "saas_revenue",
                "version": "1.0.0",
                "inputs": [
                    {
                        "input": "subscription_month",
                        "candidates": [{"stream": "public.subscription_month", "connection_id": "c1"}],
                    }
                ],
            }
        ],
    )
    view = ontology_view(
        {
            "claims": claims,
            "pack_candidates": [
                {"pack": "saas_revenue", "version": "1.0.0", "inputs": ["subscription_month"]}
            ],
            "ossie_draft": draft_ossie(
                [
                    {
                        "stream": "public.subscription_month",
                        "columns": ["account_id", "month"],
                        "types": {"account_id": "string", "month": "date"},
                    }
                ],
                [{"pack": "saas_revenue", "version": "1.0.0", "inputs": []}],
            ),
        }
    )
    kinds = {node["kind"] for node in view["graph"]["nodes"]}
    assert {"source", "stream", "concept", "pack"} <= kinds
    assert view["pack_candidates"][0]["streams"] == ["public.subscription_month"]
    graph = build_graph(claims, view["pack_candidates"])
    assert graph["edges"]
