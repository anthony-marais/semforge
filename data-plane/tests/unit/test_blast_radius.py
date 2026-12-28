"""Ontology blast radius lists touched objects and never a figure."""

from data_plane.knowledge import knowledge_view, ontology_blast_radius
from data_plane.ontology import _assert_no_figures


def test_saas_revenue_upgrade_lists_touched_objects():
    blast = ontology_blast_radius("saas_revenue", "1.0.0", "1.1.0")
    assert blast["changed"] is True
    assert blast["from_hash"] != blast["to_hash"]
    assert "crm_company" in blast["concepts"]["added"]
    assert "movement" in blast["concepts"]["added"]
    assert "nrr" in blast["metric_concepts"]["added"]
    assert "grr" in blast["metric_concepts"]["added"]
    assert "CRM company identity only when matching is in scope." in blast[
        "data_contract"
    ]["added"]
    assert "crm_company" in blast["touched"]["mapping"]
    assert "movement" in blast["touched"]["mapping"]
    assert "nrr" in blast["touched"]["metrics"]
    assert "grr" in blast["touched"]["metrics"]
    assert "fact_mrr_movement" in blast["touched"]["dbt_models"]
    assert "fact_retention_month" in blast["touched"]["dbt_models"]
    assert "fact_mrr_movement" in blast["touched"]["canonical"]
    assert "fact_retention_month" in blast["touched"]["canonical"]
    assert "nrr" in blast["touched"]["agents"]
    assert "grr" in blast["touched"]["agents"]
    assert blast["published"] is False
    _assert_no_figures(blast)


def test_same_ontology_version_has_empty_blast_radius():
    for pack_id, version in (("saas_revenue", "1.1.0"), ("ops_health", "1.0.0")):
        blast = ontology_blast_radius(pack_id, version, version)
        assert blast["changed"] is False
        assert blast["from_hash"] == blast["to_hash"]
        assert blast["concepts"] == {"added": [], "removed": [], "changed": []}
        assert blast["touched"]["mapping"] == []
        assert blast["touched"]["dbt_models"] == []
        _assert_no_figures(blast)


def test_knowledge_view_stays_unpublished_after_blast_radius():
    view = knowledge_view()
    assert view["published"] is False
    _assert_no_figures(view)
