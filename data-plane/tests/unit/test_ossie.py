"""Ossie pack contract."""

import pytest

from data_plane.core import PlaneError
from data_plane.ossie import load_ossie, metric_map, validate_ossie


def test_saas_revenue_ossie_loads_signed_metrics():
    model = load_ossie("saas_revenue", "1.0.0")
    catalog = metric_map(model)
    assert set(catalog) == {"mrr", "arr", "paying_accounts"}
    assert catalog["mrr"]["time_aggregation"] == "last"
    assert catalog["mrr"]["format"] == "currency"


def test_unknown_metric_is_absent_from_ossie():
    catalog = metric_map(load_ossie("saas_revenue", "1.0.0"))
    assert "ltv" not in catalog
    assert "cac" not in catalog


def test_ops_health_ossie_loads_event_count():
    catalog = metric_map(load_ossie("ops_health", "1.0.0"))
    assert set(catalog) == {"event_count"}
    assert catalog["event_count"]["time_aggregation"] == "sum"


def test_ossie_refuses_foreign_dialect():
    model = load_ossie("saas_revenue", "1.0.0")
    model["metrics"][0]["expression"]["dialect"] = "SNOWFLAKE"
    with pytest.raises(PlaneError):
        validate_ossie(model, "saas_revenue")
