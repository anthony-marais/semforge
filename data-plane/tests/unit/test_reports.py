"""Signed reports follow pack Ossie metrics, not a saas_revenue ceiling."""

from data_plane.engine import pack_report_ids
from data_plane.packs import load_pack


def test_saas_revenue_declares_signed_mrr():
    pack = load_pack("saas_revenue", "1.0.0")
    assert pack_report_ids(pack) == ["signed_mrr"]


def test_ops_health_declares_signed_events():
    pack = load_pack("ops_health", "1.0.0")
    assert pack_report_ids(pack) == ["signed_events"]
    assert pack["metrics"] == ["event_count"]


def test_pack_without_reports_synthesizes_domain_report():
    assert pack_report_ids({"id": "ops_health", "reports": []}) == ["signed_ops_health"]
