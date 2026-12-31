"""Signed reports follow tenant Ossie metrics, not a shipped pack."""

from data_plane.engine import pack_report_ids


def test_pack_without_reports_synthesizes_domain_report():
    assert pack_report_ids({"id": "discovered_accounts", "reports": []}) == [
        "signed_discovered_accounts"
    ]


def test_declared_reports_are_kept():
    assert pack_report_ids({"id": "discovered_accounts", "reports": ["signed_accounts"]}) == [
        "signed_accounts"
    ]
