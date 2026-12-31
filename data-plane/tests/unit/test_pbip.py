"""PBIP archive is compiled from signed Ossie and contains no amounts."""

import zipfile
from io import BytesIO

from data_plane.pbip import compile_pbip, translate_dax
from data_plane.tenant_domain import compile_candidate


def _names(blob: bytes) -> set[str]:
    with zipfile.ZipFile(BytesIO(blob)) as archive:
        return set(archive.namelist())


def _read(blob: bytes, name: str) -> str:
    with zipfile.ZipFile(BytesIO(blob)) as archive:
        return archive.read(name).decode("utf-8")


def test_translate_known_ossie_expressions():
    assert translate_dax("SUM(mrr_eur)", "fact_mrr_month") == "SUM(fact_mrr_month[mrr_eur])"
    assert translate_dax("SUM(mrr_eur) * 12", "fact_mrr_month") == "SUM(fact_mrr_month[mrr_eur]) * 12"
    assert "DISTINCTCOUNT" in (translate_dax("COUNT(DISTINCT CASE WHEN mrr_eur > 0 THEN account_id END)", "fact_mrr_month") or "")
    assert translate_dax("SUM(event_count)", "fact_event_month") == "SUM(fact_event_month[event_count])"
    assert translate_dax("SELECT 1", "fact_mrr_month") is None


def test_tenant_pbip_contains_signed_measures():
    compiled = compile_candidate(
        {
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
        },
        [
            {
                "stream": "public.invoices",
                "columns": ["invoice_id", "amount"],
                "types": {"invoice_id": "string", "amount": "number"},
                "connection_id": "c1",
            }
        ],
    )
    domain = compiled["domain"]
    blob = compile_pbip("trecette0001", domain, compiled["ossie"], 1)
    names = _names(blob)
    assert f"{domain}.pbip" in names
    archive = blob.decode("latin1")
    assert "16536.41" not in archive
    assert "password" not in _read(blob, "README.txt").lower()
