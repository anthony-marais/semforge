"""PBIP archive is compiled from signed Ossie and contains no amounts."""

import zipfile
from io import BytesIO

from data_plane.ossie import load_ossie
from data_plane.pbip import compile_pbip, translate_dax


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


def test_saas_revenue_pbip_contains_signed_measures():
    blob = compile_pbip("trecette0001", "saas_revenue", load_ossie("saas_revenue", "1.0.0"), 1)
    names = _names(blob)
    assert "saas_revenue.pbip" in names
    model = _read(blob, "saas_revenue.SemanticModel/definition/model.tmdl")
    assert "measure 'MRR'" in model
    assert "measure 'ARR'" in model
    assert "measure 'Paying accounts'" in model
    assert "g_trecette0001__saas_revenue" in model
    archive = blob.decode("latin1")
    assert "16536.41" not in archive
    assert "password" not in _read(blob, "README.txt").lower()
    assert "://" not in _read(blob, "saas_revenue.SemanticModel/definition/model.tmdl")


def test_ops_health_pbip_contains_event_count():
    blob = compile_pbip("topshealth01", "ops_health", load_ossie("ops_health", "1.0.0"), 1)
    model = _read(blob, "ops_health.SemanticModel/definition/model.tmdl")
    assert "measure 'Event count'" in model
    assert "fact_event_month" in model
    assert "16536.41" not in blob.decode("latin1")
