"""Canonical dimensional models stay named, figure-free, and unpublished."""

from data_plane.knowledge import knowledge_view
from data_plane.ontology import _assert_no_figures
from data_plane.tenant_domain import compile_candidate


def _compiled():
    return compile_candidate(
        {
            "id": "discovered_accounts",
            "streams": ["public.accounts"],
            "concepts": [
                {
                    "id": "accounts",
                    "name": "Accounts",
                    "kind": "entity",
                    "definition": "Account rows.",
                    "streams": ["public.accounts"],
                }
            ],
            "relations": [],
        },
        [
            {
                "stream": "public.accounts",
                "columns": ["account_id", "name", "plan"],
                "types": {"account_id": "string", "name": "string", "plan": "string"},
                "connection_id": "c1",
            }
        ],
    )


def test_tenant_canonical_names_dimension():
    compiled = _compiled()
    objects = compiled["canonical"]["objects"]
    assert objects
    dim = objects[0]
    assert dim["kind"] == "dimension"
    assert dim["concept"]
    assert dim["dbt_model"] == dim["id"]
    assert dim["ossie_dataset"] == dim["id"]
    assert compiled["canonical_hash"].startswith("sha256:")
    assert any(path.startswith("models/silver/") for path in compiled["models"])


def test_canonical_has_no_figures():
    compiled = _compiled()
    _assert_no_figures(compiled["canonical"])
    _assert_no_figures(compiled["ontology"])


def test_knowledge_view_exposes_glossary_without_figures():
    view = knowledge_view()
    assert view["published"] is False
    assert view["canonical"] == []
    _assert_no_figures(view)
