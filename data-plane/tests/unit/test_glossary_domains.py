"""Glossary correspondences link domains without merging Gold models."""

from data_plane.knowledge import _tenant_correspondences


def test_customer_correspondence_does_not_merge_domains():
    rows = _tenant_correspondences(
        [
            {
                "domain": "ventes",
                "concepts": [{"id": "customer"}, {"id": "order"}],
            },
            {
                "domain": "support",
                "concepts": [{"id": "customers"}, {"id": "ticket"}],
            },
        ]
    )
    assert rows
    match = rows[0]
    assert match["from_domain"] != match["to_domain"]
    assert match["relation"] == "unresolved"
    assert "Gold" in match["note"]
    assert "identifiers" in match["note"]
