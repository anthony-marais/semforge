"""Signature judge: live rebuild never publishes an unsigned draft."""

from data_plane.signature import choose_refresh_target, live_rebuild_allowed


def test_refresh_rebuilds_draft_when_unsigned_draft_differs():
    assert choose_refresh_target("signed", "draft") == "draft"


def test_refresh_rebuilds_live_only_when_signed_definition_is_unchanged():
    assert choose_refresh_target("same", "same") == "live"
    assert choose_refresh_target("same", None) == "live"


def test_refresh_without_signature_stays_on_draft():
    assert choose_refresh_target(None, "draft") == "draft"
    assert choose_refresh_target(None, None) == "draft"


def test_live_rebuild_refuses_unsigned_or_diverging_draft():
    assert live_rebuild_allowed(None, "draft") is False
    assert live_rebuild_allowed("signed", "draft") is False
    assert live_rebuild_allowed("same", "same") is True
    assert live_rebuild_allowed("same", None) is True
