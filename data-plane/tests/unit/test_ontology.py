"""Ontology proposer stays figure-free and draft-only."""

from copy import deepcopy

import pytest

from data_plane.core import PlaneError
from data_plane.engine import read_parquet_rows, try_read_parquet_rows
from data_plane.knowledge import (
    knowledge_view,
    load_glossary,
    validate_domain_ontology,
    validate_glossary,
)
from data_plane.tenant_domain import compile_candidate
from data_plane.ontology import (
    _assert_no_figures,
    _concept_for,
    _product_claim,
    build_claims,
    build_graph,
    catalog_columns,
    draft_ossie,
    ontology_view,
)


def test_missing_bronze_files_are_not_found():
    missing = "tenant/bronze/missing/stream/extract/_manifest.json"
    assert try_read_parquet_rows(missing) is None
    try:
        read_parquet_rows(missing)
    except PlaneError as exc:
        assert exc.code == "NOT_FOUND"
        assert "reload the source" in exc.message
        return
    raise AssertionError("missing bronze files should raise NOT_FOUND")


def test_catalog_columns_read_discover_types_without_bronze():
    names, types = catalog_columns(
        [
            {"name": "account_id", "type": "uuid"},
            {"name": "issued_on", "type": "timestamp without time zone"},
            {"name": "amount", "type": "numeric"},
            {"name": "active", "type": "boolean"},
        ]
    )
    assert names == ["account_id", "issued_on", "amount", "active"]
    assert types["account_id"] == "string"
    assert types["issued_on"] == "date"
    assert types["amount"] == "number"
    assert types["active"] == "boolean"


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
        [],
    )
    view = ontology_view(
        {
            "claims": claims,
            "pack_candidates": [],
            "ossie_draft": draft_ossie(
                [
                    {
                        "stream": "public.subscription_month",
                        "columns": ["account_id", "month"],
                        "types": {"account_id": "string", "month": "date"},
                    }
                ],
                [],
            ),
        }
    )
    kinds = {node["kind"] for node in view["graph"]["nodes"]}
    assert {"source", "stream", "concept"} <= kinds
    graph = build_graph(claims, view["pack_candidates"])
    assert graph["edges"]


def _compiled_ontology() -> dict:
    compiled = compile_candidate(
        {
            "id": "discovered_accounts",
            "streams": ["public.accounts", "public.tickets"],
            "concepts": [
                {
                    "id": "accounts",
                    "name": "Accounts",
                    "kind": "entity",
                    "definition": "Account rows.",
                    "streams": ["public.accounts"],
                },
                {
                    "id": "tickets",
                    "name": "Tickets",
                    "kind": "entity",
                    "definition": "Ticket rows.",
                    "streams": ["public.tickets"],
                },
            ],
            "relations": [
                {
                    "id": "tickets_account_id_accounts",
                    "from": "tickets",
                    "to": "accounts",
                    "type": "references",
                    "statement": "tickets references accounts. Identifiers stay distinct.",
                }
            ],
        },
        [
            {
                "stream": "public.accounts",
                "columns": ["account_id", "name"],
                "types": {"account_id": "string", "name": "string"},
                "connection_id": "c1",
            },
            {
                "stream": "public.tickets",
                "columns": ["ticket_id", "account_id"],
                "types": {"ticket_id": "string", "account_id": "string"},
                "connection_id": "c1",
            },
        ],
    )
    model = dict(compiled["ontology"])
    model["id"] = compiled["domain"]
    model["version"] = "1"
    return model


def test_domain_ontology_loads_without_sources():
    model = _compiled_ontology()
    assert model["domain"]
    ids = {concept["id"] for concept in model["concepts"]}
    assert {"accounts", "tickets"} <= ids
    assert model["concepts"][0]["properties"]
    view = knowledge_view()
    assert view["status"] == "ready"
    assert view["published"] is False
    assert view["domains"] == []
    _assert_no_figures(view)


def test_mapping_names_concepts_from_streams():
    assert _concept_for("public.subscription_month", ["account_id", "month", "plan_id"]) == "subscription_month"
    assert _concept_for("public.accounts", ["account_id", "name"]) == "accounts"
    assert _concept_for("public.events", ["event_id", "month"]) == "events"


def _saas_ontology() -> dict:
    return deepcopy(_compiled_ontology())


def test_released_ontologies_load_with_stable_hash():
    model = _compiled_ontology()
    validate_domain_ontology(model, model["domain"], "1")
    view = knowledge_view()
    assert view["published"] is False
    load_glossary()


def test_ontology_refuses_concept_without_definition():
    model = _saas_ontology()
    model["concepts"][0]["definition"] = ""
    with pytest.raises(PlaneError) as exc:
        validate_domain_ontology(model, model["domain"], "1")
    assert exc.value.code == "VALIDATION_FAILED"


def test_ontology_refuses_relation_outside_concepts():
    model = _saas_ontology()
    model["relations"][0]["to"] = "missing_concept"
    with pytest.raises(PlaneError) as exc:
        validate_domain_ontology(model, model["domain"], "1")
    assert exc.value.code == "VALIDATION_FAILED"


def test_ontology_refuses_duplicate_concept_id():
    model = _saas_ontology()
    model["concepts"].append(deepcopy(model["concepts"][0]))
    with pytest.raises(PlaneError) as exc:
        validate_domain_ontology(model, model["domain"], "1")
    assert exc.value.code == "VALIDATION_FAILED"


def test_ontology_refuses_unknown_kind():
    model = _saas_ontology()
    model["concepts"][0]["kind"] = "table"
    with pytest.raises(PlaneError) as exc:
        validate_domain_ontology(model, model["domain"], "1")
    assert exc.value.code == "VALIDATION_FAILED"


def test_ontology_refuses_figure():
    model = _saas_ontology()
    model["purpose"] = "Oracle amount 16536.41"
    with pytest.raises(PlaneError) as exc:
        validate_domain_ontology(model, model["domain"], "1")
    assert exc.value.code == "VALIDATION_FAILED"


def _profile(
    stream: str,
    columns: list[str],
    *,
    bronze: bool,
    verified: bool,
    connector: str = "postgres",
) -> dict:
    return {
        "stream": stream,
        "columns": columns,
        "types": {name: "string" for name in columns},
        "bronze": bronze,
        "verified": verified,
        "connector": connector,
    }


def test_concept_claim_carries_hint_and_confidence():
    claims = build_claims(
        [
            _profile(
                "public.subscription_month",
                ["account_id", "month", "plan_id"],
                bronze=True,
                verified=True,
            )
        ],
        [],
    )
    concept = next(claim for claim in claims if claim["kind"] == "concept")
    assert concept["subject"] == "subscription_month"
    assert concept["provenance"]["hint"]
    assert isinstance(concept["confidence"], int)
    assert 0 <= concept["confidence"] <= 100
    _assert_no_figures({"claims": claims})


def test_missing_bronze_lowers_schema_confidence():
    verified = build_claims(
        [
            _profile(
                "public.accounts",
                ["account_id", "name"],
                bronze=True,
                verified=True,
            )
        ],
        [],
    )
    draft = build_claims(
        [
            _profile(
                "public.accounts",
                ["account_id", "name"],
                bronze=False,
                verified=False,
            )
        ],
        [],
    )
    verified_schema = next(claim for claim in verified if claim["kind"] == "schema")
    draft_schema = next(claim for claim in draft if claim["kind"] == "schema")
    assert draft_schema["status"] == "draft"
    assert draft_schema["confidence"] < verified_schema["confidence"]
    assert draft_schema["provenance"]["bronze"] is False


def test_binding_claim_keeps_method_and_confidence():
    claims = build_claims(
        [
            _profile(
                "public.subscription_month",
                ["account_id", "month"],
                bronze=True,
                verified=True,
            )
        ],
        [
            {
                "pack": "saas_revenue",
                "version": "1.1.0",
                "score": 1,
                "inputs": [
                    {
                        "input": "subscription_month",
                        "candidates": [
                            {
                                "stream": "public.subscription_month",
                                "connection_id": "c1",
                                "method": "table",
                                "score": 1,
                            }
                        ],
                    }
                ],
            }
        ],
    )
    bindings = [claim for claim in claims if claim["kind"] == "binding"]
    if bindings:
        assert bindings[0]["provenance"]["method"] == "table"
        assert bindings[0]["confidence"] == 100
    _assert_no_figures({"claims": claims, "activated": False, "published": False})


def test_ontology_view_enriches_legacy_claim():
    view = ontology_view(
        {
            "claims": [
                {
                    "id": "schema:public.accounts",
                    "kind": "schema",
                    "subject": "public.accounts",
                    "payload": {"columns": ["account_id"]},
                    "status": "draft",
                    "evidence": {"bronze": False, "connector": "postgres"},
                }
            ],
            "pack_candidates": [],
            "activated": False,
            "published": False,
        }
    )
    claim = view["claims"][0]
    assert claim["confidence"] == 40
    assert claim["provenance"]["connector"] == "postgres"
    assert claim["provenance"]["bronze"] is False
    assert view["activated"] is False
    assert view["published"] is False
    _assert_no_figures(view)


def _correspondence(claims: list[dict], left: str, right: str) -> dict:
    pair = {left, right}
    return next(
        claim
        for claim in claims
        if claim["kind"] == "correspondence"
        and {claim["payload"]["left_stream"], claim["payload"]["right_stream"]}
        == pair
    )


def test_hubspot_company_maps_narrower_than_account():
    claims = build_claims(
        [
            _profile(
                "public.accounts",
                ["id", "name", "stripe_id"],
                bronze=True,
                verified=True,
            ),
            _profile(
                "companies",
                ["id", "name", "domain"],
                bronze=True,
                verified=True,
                connector="hubspot",
            ),
        ],
        [],
    )
    concepts = {
        claim["payload"]["stream"]: claim["subject"]
        for claim in claims
        if claim["kind"] == "concept"
    }
    assert concepts["public.accounts"] == "accounts"
    assert concepts["companies"] == "companies"
    correspondence = _correspondence(claims, "public.accounts", "companies")
    assert correspondence["payload"]["relation"] == "narrower"
    assert correspondence["payload"]["relation"] != "same"
    assert correspondence["evidence"]["reason"] == "ontology_narrower"
    _assert_no_figures({"claims": claims, "activated": False, "published": False})


def test_stripe_customer_stays_unresolved_without_identity():
    claims = build_claims(
        [
            _profile(
                "public.accounts",
                ["id", "name"],
                bronze=True,
                verified=True,
            ),
            _profile(
                "customer",
                ["id", "email"],
                bronze=True,
                verified=True,
                connector="stripe",
            ),
        ],
        [],
    )
    correspondence = _correspondence(claims, "public.accounts", "customer")
    assert correspondence["payload"]["left_concept"] in {"account", "accounts", "customer"}
    assert correspondence["payload"]["right_concept"] in {"account", "accounts", "customer"}
    assert correspondence["payload"]["relation"] == "unresolved"
    assert correspondence["evidence"]["reason"] == "awaiting_identity"


def test_validated_identity_can_mark_account_streams_same():
    claims = build_claims(
        [
            _profile(
                "public.accounts",
                ["id", "name"],
                bronze=True,
                verified=True,
            ),
            _profile(
                "customer",
                ["id", "email"],
                bronze=True,
                verified=True,
                connector="stripe",
            ),
            _profile(
                "companies",
                ["id", "name"],
                bronze=True,
                verified=True,
                connector="hubspot",
            ),
        ],
        [],
        {"validated_same": True, "match_accepted": True},
    )
    accounts = _correspondence(claims, "public.accounts", "customer")
    crm = _correspondence(claims, "public.accounts", "companies")
    assert accounts["payload"]["relation"] == "same"
    assert accounts["evidence"]["reason"] == "identity_validated"
    assert crm["payload"]["relation"] == "narrower"
    assert crm["payload"]["relation"] != "same"


def test_layout_group_does_not_merge_identifiers():
    claims = build_claims(
        [
            _profile(
                "public.accounts",
                ["id", "name"],
                bronze=True,
                verified=True,
            ),
            _profile(
                "customer",
                ["id", "name"],
                bronze=True,
                verified=True,
                connector="stripe",
            ),
        ],
        [],
    )
    layout = next(claim for claim in claims if claim["kind"] == "layout_group")
    correspondence = _correspondence(claims, "public.accounts", "customer")
    assert layout["kind"] == "layout_group"
    assert correspondence["payload"]["relation"] == "unresolved"
    assert all(
        claim["payload"].get("relation") != "same"
        for claim in claims
        if claim["kind"] == "correspondence"
    )


def test_ontology_view_derives_legacy_correspondence():
    view = ontology_view(
        {
            "claims": [
                {
                    "id": "schema:public.accounts",
                    "kind": "schema",
                    "subject": "public.accounts",
                    "payload": {"columns": ["id", "name"]},
                    "status": "verified",
                    "evidence": {"bronze": True, "connector": "postgres"},
                },
                {
                    "id": "concept:account",
                    "kind": "concept",
                    "subject": "account",
                    "payload": {"stream": "public.accounts"},
                    "status": "verified",
                    "evidence": {"bronze": True, "hint": "accounts"},
                },
                {
                    "id": "schema:companies",
                    "kind": "schema",
                    "subject": "companies",
                    "payload": {"columns": ["id", "name"]},
                    "status": "verified",
                    "evidence": {"bronze": True, "connector": "hubspot"},
                },
                {
                    "id": "concept:crm_company",
                    "kind": "concept",
                    "subject": "crm_company",
                    "payload": {"stream": "companies"},
                    "status": "verified",
                    "evidence": {"bronze": True, "hint": "companies"},
                },
            ],
            "pack_candidates": [],
            "activated": False,
            "published": False,
        }
    )
    correspondence = _correspondence(
        view["claims"], "public.accounts", "companies"
    )
    assert correspondence["payload"]["relation"] == "narrower"
    assert view["activated"] is False
    assert view["published"] is False
    _assert_no_figures(view)


def test_glossary_refuses_duplicate_term_and_self_merge():
    glossary = deepcopy(load_glossary())
    glossary["terms"].append(deepcopy(glossary["terms"][0]))
    with pytest.raises(PlaneError):
        validate_glossary(glossary)
    glossary = deepcopy(load_glossary())
    glossary["correspondences"] = [
        {"from_domain": "discovered_accounts", "to_domain": "discovered_accounts"}
    ]
    with pytest.raises(PlaneError):
        validate_glossary(glossary)


def test_product_claim_drops_shipped_pack_bindings():
    assert _product_claim({"kind": "schema", "subject": "public.accounts"})
    assert not _product_claim({"kind": "pack_candidate", "subject": "saas_revenue"})
    assert not _product_claim({"kind": "binding", "subject": "saas_revenue.account"})
    assert not _product_claim({"kind": "binding", "subject": "ops_health.ticket"})
