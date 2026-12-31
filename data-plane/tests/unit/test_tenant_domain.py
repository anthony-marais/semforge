"""Tenant domain compiler: hashed ontology, canonical, SQL and Ossie. No figure."""

from data_plane.ontology import _assert_no_figures
from data_plane.tenant_domain import compile_candidate, ident


def _candidate() -> dict:
    return {
        "id": "discovered_tmp_import_deals",
        "streams": ["public.tmp_import_deals"],
        "concepts": [
            {
                "id": "tmp_import_deals",
                "name": "Tmp Import Deals",
                "kind": "entity",
                "definition": "Concept candidate named from stream public.tmp_import_deals.",
                "streams": ["public.tmp_import_deals"],
            }
        ],
        "relations": [],
    }


def _profiles() -> list[dict]:
    return [
        {
            "stream": "public.tmp_import_deals",
            "columns": ["id"],
            "types": {"id": "string"},
            "connection_id": "c1",
        }
    ]


def test_compile_candidate_writes_hashed_tenant_contract():
    compiled = compile_candidate(_candidate(), _profiles())
    assert compiled["domain"] == ident("discovered_tmp_import_deals")
    assert any(metric["name"].endswith("count") or "count" in metric["name"] for metric in compiled["ossie"]["metrics"])
    assert compiled["ontology"]["concepts"]
    assert compiled["canonical"]["objects"]
    assert compiled["ossie"]["metrics"]
    assert compiled["models"]
    assert compiled["ontology_hash"]
    assert compiled["canonical_hash"]
    assert compiled["ossie_hash"]
    assert compiled["models_hash"]
    names = {metric["name"] for metric in compiled["ossie"]["metrics"]}
    assert any(name.endswith("count") or "count" in name for name in names)
    for sql in compiled["models"].values():
        lowered = sql.lower()
        assert "insert" not in lowered
        assert "drop" not in lowered
        assert "select" in lowered
    _assert_no_figures(compiled["ontology"])
    _assert_no_figures(compiled["canonical"])
    _assert_no_figures(compiled["ossie"])
    assert compiled["ontology"]["concepts"][0]["properties"]
    assert any(path.startswith("models/silver/") for path in compiled["models"])
    assert compiled["ontology"]["concepts"][0]["identity"] == "unresolved"


def test_compile_candidate_fact_when_time_column_exists():
    candidate = {
        "id": "discovered_invoices",
        "streams": ["public.invoices"],
        "concepts": [
            {
                "id": "invoices",
                "name": "Invoices",
                "kind": "entity",
                "definition": "Invoice rows.",
                "streams": ["public.invoices"],
            }
        ],
        "relations": [],
    }
    profiles = [
        {
            "stream": "public.invoices",
            "columns": ["invoice_id", "issued_on", "amount"],
            "types": {"invoice_id": "string", "issued_on": "date", "amount": "number"},
            "connection_id": "c1",
        }
    ]
    compiled = compile_candidate(candidate, profiles)
    kinds = {item["kind"] for item in compiled["canonical"]["objects"]}
    assert "fact" in kinds
    assert any(path.startswith("models/staging/") for path in compiled["models"])
    assert any(path.startswith("models/silver/") for path in compiled["models"])
    assert compiled["ossie"]["datasets"]
    expressions = [
        ((metric.get("expression") or {}).get("sql") or "")
        for metric in compiled["ossie"]["metrics"]
    ]
    assert any(item.startswith("count") for item in expressions)
    assert any(item.startswith("sum(") for item in expressions)
    _assert_no_figures(compiled["ossie"])
    assert compiled["ossie"]["status"] == "draft"
    assert compiled["ossie"]["review"] == "generic_metrics"
    assert all(metric.get("signed_ready") is False for metric in compiled["ossie"]["metrics"])


def test_compile_candidate_dedupes_repeated_streams():
    candidate = {
        "id": "discovered_account",
        "streams": ["public.accounts", "public.accounts", "public.plans"],
        "concepts": [
            {
                "id": "account",
                "name": "Account",
                "kind": "entity",
                "definition": "Account rows.",
                "streams": ["public.accounts"],
            },
            {
                "id": "plan",
                "name": "Plan",
                "kind": "entity",
                "definition": "Plan rows.",
                "streams": ["public.plans"],
            },
        ],
        "relations": [],
    }
    profiles = [
        {
            "stream": "public.accounts",
            "columns": ["account_id"],
            "types": {"account_id": "string"},
            "connection_id": "c1",
        },
        {
            "stream": "public.plans",
            "columns": ["plan_id"],
            "types": {"plan_id": "string"},
            "connection_id": "c1",
        },
    ]
    compiled = compile_candidate(candidate, profiles)
    names = [metric["name"] for metric in compiled["ossie"]["metrics"]]
    assert len(names) == len(set(names))
    assert compiled["canonical"]["objects"]
    _assert_no_figures(compiled["ossie"])


def test_compile_sales_star_excludes_other_domains():
    candidate = {
        "id": "discovered_orders",
        "proposed_id": "ventes",
        "name": "ventes",
        "streams": ["public.orders", "public.order_lines", "public.products"],
        "reference_streams": ["public.customers"],
        "concepts": [
            {"id": "orders", "name": "Orders", "kind": "entity", "streams": ["public.orders"]},
            {"id": "order_lines", "name": "Order lines", "kind": "entity", "streams": ["public.order_lines"]},
            {"id": "products", "name": "Products", "kind": "entity", "streams": ["public.products"]},
            {"id": "customers", "name": "Customers", "kind": "entity", "streams": ["public.customers"]},
        ],
        "relations": [],
    }
    profiles = [
        {
            "stream": "public.orders",
            "columns": ["order_id", "customer_id", "ordered_on"],
            "types": {"order_id": "string", "customer_id": "string", "ordered_on": "date"},
            "foreign_keys": [
                {"column": "customer_id", "ref_stream": "public.customers", "ref_column": "customer_id"}
            ],
            "connection_id": "c1",
        },
        {
            "stream": "public.order_lines",
            "columns": ["line_id", "order_id", "product_id"],
            "types": {"line_id": "string", "order_id": "string", "product_id": "string"},
            "foreign_keys": [
                {"column": "order_id", "ref_stream": "public.orders", "ref_column": "order_id"},
                {"column": "product_id", "ref_stream": "public.products", "ref_column": "product_id"},
            ],
            "connection_id": "c1",
        },
        {
            "stream": "public.products",
            "columns": ["product_id", "sku"],
            "types": {"product_id": "string", "sku": "string"},
            "connection_id": "c1",
        },
        {
            "stream": "public.customers",
            "columns": ["customer_id", "name"],
            "types": {"customer_id": "string", "name": "string"},
            "connection_id": "c1",
        },
        {
            "stream": "public.tickets",
            "columns": ["ticket_id", "customer_id"],
            "types": {"ticket_id": "string", "customer_id": "string"},
            "connection_id": "c1",
        },
    ]
    compiled = compile_candidate(candidate, profiles)
    assert compiled["domain"] == "ventes"
    ids = {item["id"] for item in compiled["canonical"]["objects"]}
    assert "fact_order" in ids
    assert "dim_customer" in ids
    assert "dim_product" in ids
    assert not any("ticket" in item for item in ids)
    gold_sql = " ".join(compiled["models"].values())
    assert "tickets" not in gold_sql
    _assert_no_figures(compiled["ossie"])


def test_compile_adds_concepts_for_reference_hubs():
    candidate = {
        "id": "discovered_orders",
        "proposed_id": "ventes",
        "name": "ventes",
        "streams": ["public.orders", "public.order_lines"],
        "reference_streams": ["public.customers", "public.products"],
        "concepts": [
            {"id": "orders", "name": "Orders", "kind": "entity", "streams": ["public.orders"]},
            {"id": "order_lines", "name": "Order lines", "kind": "entity", "streams": ["public.order_lines"]},
        ],
        "relations": [],
    }
    profiles = [
        {
            "stream": "public.orders",
            "columns": ["order_id", "customer_id", "ordered_on"],
            "types": {"order_id": "string", "customer_id": "string", "ordered_on": "date"},
            "foreign_keys": [
                {"column": "customer_id", "ref_stream": "public.customers", "ref_column": "customer_id"}
            ],
            "connection_id": "c1",
        },
        {
            "stream": "public.order_lines",
            "columns": ["line_id", "order_id", "product_id"],
            "types": {"line_id": "string", "order_id": "string", "product_id": "string"},
            "foreign_keys": [
                {"column": "order_id", "ref_stream": "public.orders", "ref_column": "order_id"},
                {"column": "product_id", "ref_stream": "public.products", "ref_column": "product_id"},
            ],
            "connection_id": "c1",
        },
        {
            "stream": "public.products",
            "columns": ["product_id", "sku"],
            "types": {"product_id": "string", "sku": "string"},
            "connection_id": "c1",
        },
        {
            "stream": "public.customers",
            "columns": ["customer_id", "name"],
            "types": {"customer_id": "string", "name": "string"},
            "connection_id": "c1",
        },
    ]
    compiled = compile_candidate(candidate, profiles)
    concept_ids = {item["id"] for item in compiled["ontology"]["concepts"]}
    assert "customers" in concept_ids
    assert "products" in concept_ids
    ids = {item["id"] for item in compiled["canonical"]["objects"]}
    assert "dim_customer" in ids
    assert "dim_product" in ids
    _assert_no_figures(compiled["ossie"])
