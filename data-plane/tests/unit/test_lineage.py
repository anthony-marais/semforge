"""Lineage SQL parts stay figure-free and name source, model, column."""

from data_plane.engine import sql_lineage_parts
from data_plane.tenant_domain import compile_candidate


def test_sql_lineage_parts_reads_source_ref_and_column():
    compiled = compile_candidate(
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
                "columns": ["account_id", "name"],
                "types": {"account_id": "string", "name": "string"},
                "connection_id": "c1",
            }
        ],
    )
    staging = next(sql for path, sql in compiled["models"].items() if path.startswith("models/staging/"))
    silver = next(sql for path, sql in compiled["models"].items() if path.startswith("models/silver/"))
    gold = next(sql for path, sql in compiled["models"].items() if path.startswith("models/gold/"))
    staging_parts = sql_lineage_parts(staging)
    silver_parts = sql_lineage_parts(silver)
    gold_parts = sql_lineage_parts(gold)
    assert staging_parts["sources"]
    assert staging_parts["columns"]
    assert silver_parts["refs"]
    assert gold_parts["refs"]
    assert "€" not in staging
    assert "16536" not in gold
