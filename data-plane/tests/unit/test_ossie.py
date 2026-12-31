"""Ossie tenant contract."""

import pytest

from data_plane.core import PlaneError
from data_plane.ossie import metric_map, validate_ossie
from data_plane.tenant_domain import compile_candidate


def _compiled():
    return compile_candidate(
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
                "columns": ["invoice_id", "issued_on", "amount"],
                "types": {"invoice_id": "string", "issued_on": "date", "amount": "number"},
                "connection_id": "c1",
            }
        ],
    )


def test_tenant_ossie_loads_signed_metrics():
    model = _compiled()["ossie"]
    catalog = metric_map(model)
    assert catalog
    assert all(item["expression"] for item in catalog.values())
    assert "ltv" not in catalog
    assert "cac" not in catalog


def test_ossie_refuses_foreign_dialect():
    model = _compiled()["ossie"]
    model["metrics"][0]["expression"]["dialect"] = "SNOWFLAKE"
    with pytest.raises(PlaneError):
        validate_ossie(model, model["name"])
