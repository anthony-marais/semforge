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
    expressions = [
        ((metric.get("expression") or {}).get("sql") or "")
        for metric in compiled["ossie"]["metrics"]
    ]
    assert any(item.startswith("count") for item in expressions)
    assert any(item.startswith("sum(") for item in expressions)
    _assert_no_figures(compiled["ossie"])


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
