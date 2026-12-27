"""Signature publication rules. Live rebuild never publishes an unsigned draft."""

from __future__ import annotations


def choose_refresh_target(signed_hash: str | None, draft_hash: str | None) -> str:
    if draft_hash and (not signed_hash or draft_hash != signed_hash):
        return "draft"
    if signed_hash:
        return "live"
    return "draft"


def live_rebuild_allowed(signed_hash: str | None, draft_hash: str | None) -> bool:
    if not signed_hash:
        return False
    if draft_hash and draft_hash != signed_hash:
        return False
    return True
