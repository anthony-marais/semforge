"""Canonical dimensional models stay named, figure-free, and unpublished."""

from copy import deepcopy

import pytest

from data_plane.core import PlaneError
from data_plane.knowledge import (
    canonical_model_hash,
    knowledge_view,
    load_canonical_model,
    validate_canonical_model,
)
from data_plane.ontology import _assert_no_figures, _concept_for
from data_plane.packs import load_pack


def _saas_canonical() -> dict:
    return deepcopy(load_canonical_model("saas_revenue", "1.1.0"))


def test_saas_revenue_canonical_names_dim_account():
    model = load_canonical_model("saas_revenue", "1.1.0")
    dim_account = next(item for item in model["objects"] if item["id"] == "dim_account")
    assert dim_account["kind"] == "dimension"
    assert dim_account["concept"] == "account"
    assert dim_account["attributes"] == ["account_id", "name", "plan"]
    assert dim_account["dbt_model"] == "dim_account"
    assert dim_account["ossie_dataset"] == "dim_account"
    assert canonical_model_hash("saas_revenue", "1.1.0").startswith("sha256:")
    load_pack("saas_revenue", "1.1.0")


def test_ops_health_canonical_names_fact_event_month():
    model = load_canonical_model("ops_health", "1.0.0")
    fact = next(item for item in model["objects"] if item["id"] == "fact_event_month")
    assert fact["concept"] == "event"
    assert fact["ossie_dataset"] == "fact_event_month"


def test_canonical_refuses_unknown_concept():
    model = _saas_canonical()
    model["objects"][0]["concept"] = "unknown_concept"
    with pytest.raises(PlaneError) as exc:
        validate_canonical_model(model, "saas_revenue", "1.1.0")
    assert exc.value.code == "VALIDATION_FAILED"


def test_canonical_refuses_missing_dbt_model():
    model = _saas_canonical()
    model["objects"][0]["dbt_model"] = "missing_model"
    with pytest.raises(PlaneError) as exc:
        validate_canonical_model(model, "saas_revenue", "1.1.0")
    assert exc.value.code == "VALIDATION_FAILED"


def test_canonical_refuses_missing_ossie_dataset():
    model = _saas_canonical()
    model["objects"][0]["ossie_dataset"] = "missing_dataset"
    with pytest.raises(PlaneError) as exc:
        validate_canonical_model(model, "saas_revenue", "1.1.0")
    assert exc.value.code == "VALIDATION_FAILED"


def test_canonical_refuses_figure():
    model = _saas_canonical()
    model["objects"][0]["note"] = "16536.41"
    with pytest.raises(PlaneError) as exc:
        validate_canonical_model(model, "saas_revenue", "1.1.0")
    assert exc.value.code == "VALIDATION_FAILED"


def test_knowledge_view_exposes_canonical_without_figures():
    view = knowledge_view()
    assert view["published"] is False
    canonical = next(
        item
        for item in view["canonical"]
        if item["domain"] == "saas_revenue" and item["version"] == "1.1.0"
    )
    assert any(obj["id"] == "dim_account" for obj in canonical["objects"])
    assert canonical["canonical_hash"].startswith("sha256:")
    _assert_no_figures(view)
    assert _concept_for("public.subscription_month", ["account_id", "month", "plan_id"]) == "subscription"
