"""Domain Discovery proposes domain drafts from sources, never a figure."""

from data_plane.discovery import discover_domains, discovery_claims
from data_plane.ontology import _assert_no_figures, ontology_view


def _profile(
    stream: str,
    columns: list[str],
    *,
    verified: bool = True,
    foreign_keys: list[dict] | None = None,
    primary_key: list[str] | None = None,
) -> dict:
    return {
        "stream": stream,
        "columns": columns,
        "types": {column: "string" for column in columns},
        "bronze": verified,
        "verified": verified,
        "connector": "postgres",
        "primary_key": list(primary_key or []),
        "foreign_keys": list(foreign_keys or []),
    }


def test_source_profiles_propose_retainable_domain_without_pack():
    profiles = [
        _profile("public.accounts", ["account_id", "name", "plan"]),
        _profile("public.subscription_month", ["account_id", "month", "plan_id"]),
    ]
    result = discover_domains(profiles, [])
    assert result["pack_candidates"] == []
    assert result["domain_candidates"]
    candidate = result["domain_candidates"][0]
    assert candidate["concepts"]
    assert candidate["concepts"][0]["properties"]
    assert candidate["concepts"][0]["identifiers"]
    assert candidate["mappings"]
    assert candidate["relations"]
    assert candidate["questions"]
    assert all(item.get("via") for item in candidate["relations"])
    assert all("€" not in question and "16536" not in question for question in candidate["questions"])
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
        assert candidate["mappings"]
    claims = discovery_claims(result["domain_candidates"])
    assert claims
    assert any(claim["kind"] == "domain_candidate" for claim in claims)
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


def test_catalog_profiles_propose_domain_without_bronze():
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
    result = discover_domains(profiles, [])
    assert result["pack_candidates"] == []
    assert result["domain_candidates"]
    assert result["activated"] is False
    assert result["published"] is False
    _assert_no_figures(result)


def test_id_only_stream_stays_in_domain_candidates():
    profiles = [
        _profile("public.accounts", ["id", "name", "plan_id"]),
        _profile("public.subscription_month", ["account_id", "month", "plan_id"]),
        _profile("public.tmp_import_deals", ["id"]),
    ]
    result = discover_domains(profiles, [])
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
    assert candidate["concepts"][0]["identifiers"]


def test_hub_customer_does_not_merge_business_domains():
    profiles = [
        _profile(
            "public.customers",
            ["customer_id", "name"],
            primary_key=["customer_id"],
        ),
        _profile(
            "public.orders",
            ["order_id", "customer_id", "ordered_on"],
            primary_key=["order_id"],
            foreign_keys=[
                {"column": "customer_id", "ref_stream": "public.customers", "ref_column": "customer_id"}
            ],
        ),
        _profile(
            "public.order_lines",
            ["line_id", "order_id", "product_id"],
            primary_key=["line_id"],
            foreign_keys=[
                {"column": "order_id", "ref_stream": "public.orders", "ref_column": "order_id"},
                {"column": "product_id", "ref_stream": "public.products", "ref_column": "product_id"},
            ],
        ),
        _profile(
            "public.products",
            ["product_id", "sku"],
            primary_key=["product_id"],
        ),
        _profile(
            "public.invoices",
            ["invoice_id", "customer_id", "issued_on"],
            primary_key=["invoice_id"],
            foreign_keys=[
                {"column": "customer_id", "ref_stream": "public.customers", "ref_column": "customer_id"}
            ],
        ),
        _profile(
            "public.tickets",
            ["ticket_id", "customer_id", "opened_at"],
            primary_key=["ticket_id"],
            foreign_keys=[
                {"column": "customer_id", "ref_stream": "public.customers", "ref_column": "customer_id"}
            ],
        ),
        _profile(
            "public.stock_moves",
            ["move_id", "product_id", "warehouse_id"],
            primary_key=["move_id"],
            foreign_keys=[
                {"column": "product_id", "ref_stream": "public.products", "ref_column": "product_id"}
            ],
        ),
        _profile(
            "public.warehouses",
            ["warehouse_id", "label"],
            primary_key=["warehouse_id"],
        ),
    ]
    result = discover_domains(profiles, [])
    candidates = result["domain_candidates"]
    assert len(candidates) >= 4
    customer_owners = [
        item for item in candidates if "public.customers" in (item.get("streams") or [])
    ]
    assert len(customer_owners) == 1
    assert customer_owners[0]["role"] == "reference"
    sales = next(item for item in candidates if "public.orders" in item["streams"])
    billing = next(item for item in candidates if "public.invoices" in item["streams"])
    support = next(item for item in candidates if "public.tickets" in item["streams"])
    stock = next(item for item in candidates if "public.stock_moves" in item["streams"])
    assert "public.customers" not in sales["streams"]
    assert "public.order_lines" in sales["streams"]
    assert "public.customers" in (sales.get("reference_streams") or [])
    assert "public.invoices" not in sales["streams"]
    assert "public.tickets" not in billing["streams"]
    assert "public.orders" not in stock["streams"]
    assert sales["evidence"]["hubs_excluded"]
    assert support["streams"] == ["public.tickets"]
    assert result["activated"] is False
    _assert_no_figures(result)
