"""Domain Discovery proposes known packs and new domain drafts, never a figure."""

from data_plane.discovery import discover_domains, discovery_claims
from data_plane.ontology import _assert_no_figures, ontology_view


def _profile(stream: str, columns: list[str], *, verified: bool = True) -> dict:
    return {
        "stream": stream,
        "columns": columns,
        "types": {column: "string" for column in columns},
        "bronze": verified,
        "verified": verified,
        "connector": "postgres",
    }


def test_saas_profiles_keep_known_pack_and_propose_retainable_domain():
    profiles = [
        _profile("public.accounts", ["account_id", "name", "plan"]),
        _profile("public.subscription_month", ["account_id", "month", "plan_id"]),
    ]
    pack_candidates = [
        {
            "pack": "saas_revenue",
            "version": "1.1.0",
            "inputs": [
                {
                    "input": "accounts",
                    "candidates": [{"stream": "public.accounts"}],
                },
                {
                    "input": "subscription_month",
                    "candidates": [{"stream": "public.subscription_month"}],
                },
            ],
        }
    ]
    result = discover_domains(profiles, pack_candidates)
    assert result["pack_candidates"][0]["pack"] == "saas_revenue"
    assert result["domain_candidates"]
    assert all(item["installable"] is False for item in result["domain_candidates"])
    assert result["activated"] is False
    assert result["published"] is False
    _assert_no_figures(result)


def test_unknown_streams_become_domain_candidates():
    profiles = [
        _profile("public.invoices", ["invoice_id", "customer_id", "issued_on"]),
        _profile("public.invoice_lines", ["line_id", "invoice_id", "sku"]),
        _profile("public.warehouses", ["warehouse_id", "label"]),
    ]
    result = discover_domains(profiles, [])
    assert result["pack_candidates"] == []
    assert result["domain_candidates"]
    ids = {item["id"] for item in result["domain_candidates"]}
    assert any(item_id.startswith("discovered_") for item_id in ids)
    for candidate in result["domain_candidates"]:
        assert candidate["installable"] is False
        assert candidate["pack"] is None
        assert candidate["status"] in {"draft", "verified"}
        assert isinstance(candidate["confidence"], int)
        assert candidate["concepts"]
        assert candidate["streams"]
    claims = discovery_claims(result["domain_candidates"])
    assert claims
    assert all(claim["kind"] == "domain_candidate" for claim in claims)
    view = ontology_view(
        {
            "claims": claims,
            "pack_candidates": [],
            "domain_candidates": result["domain_candidates"],
        }
    )
    kinds = {node["kind"] for node in view["graph"]["nodes"]}
    assert "domain" in kinds
    assert view["activated"] is False
    assert view["published"] is False
    _assert_no_figures(view)


def test_missing_bronze_keeps_discovery_in_draft():
    profiles = [
        _profile("public.invoices", ["invoice_id", "customer_id"], verified=False)
    ]
    profiles[0]["bronze"] = False
    result = discover_domains(profiles, [])
    assert result["domain_candidates"]
    assert all(item["status"] == "draft" for item in result["domain_candidates"])
    assert all(
        (item.get("provenance") or {}).get("method") == "source_discovery"
        for item in result["domain_candidates"]
    )
    _assert_no_figures(result)


def test_catalog_profiles_propose_known_pack_without_bronze():
    profiles = [
        _profile("public.accounts", ["account_id", "name", "plan"], verified=False),
        _profile(
            "public.subscription_month",
            ["account_id", "month", "plan_id"],
            verified=False,
        ),
    ]
    for profile in profiles:
        profile["bronze"] = False
    pack_candidates = [
        {
            "pack": "saas_revenue",
            "version": "1.1.0",
            "inputs": [
                {
                    "input": "accounts",
                    "candidates": [{"stream": "public.accounts"}],
                },
                {
                    "input": "subscription_month",
                    "candidates": [{"stream": "public.subscription_month"}],
                },
            ],
        }
    ]
    result = discover_domains(profiles, pack_candidates)
    assert result["pack_candidates"][0]["pack"] == "saas_revenue"
    assert result["activated"] is False
    assert result["published"] is False
    _assert_no_figures(result)


def test_id_only_stream_is_not_swallowed_by_optional_pack_input():
    profiles = [
        _profile("public.accounts", ["id", "name", "plan_id"]),
        _profile("public.subscription_month", ["account_id", "month", "plan_id"]),
        _profile("public.tmp_import_deals", ["id"]),
    ]
    pack_candidates = [
        {
            "pack": "saas_revenue",
            "version": "1.1.0",
            "inputs": [
                {
                    "input": "account",
                    "candidates": [
                        {"stream": "public.accounts"},
                        {"stream": "public.tmp_import_deals"},
                    ],
                },
                {
                    "input": "subscription_month",
                    "candidates": [{"stream": "public.subscription_month"}],
                },
            ],
        }
    ]
    result = discover_domains(profiles, pack_candidates)
    leftover = {
        stream
        for candidate in result["domain_candidates"]
        for stream in candidate["streams"]
    }
    assert "public.tmp_import_deals" in leftover
    assert result["activated"] is False
    assert result["published"] is False
    _assert_no_figures(result)


def test_domain_candidate_is_not_installable():
    result = discover_domains(
        [_profile("crm.tickets", ["ticket_id", "opened_at"])],
        [],
    )
    candidate = result["domain_candidates"][0]
    assert candidate["installable"] is False
    assert candidate.get("pack") is None
