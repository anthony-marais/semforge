"""Ontology blast radius lists touched objects and never a figure."""

from data_plane.knowledge import blast_radius_from_models, knowledge_view
from data_plane.ontology import _assert_no_figures
from data_plane.tenant_domain import compile_candidate


def _model(concept_id: str, extra: bool = False) -> dict:
    concepts = [
        {
            "id": concept_id,
            "name": concept_id,
            "kind": "entity",
            "definition": "Concept.",
            "streams": [f"public.{concept_id}"],
        }
    ]
    if extra:
        concepts.append(
            {
                "id": "tickets",
                "name": "Tickets",
                "kind": "entity",
                "definition": "Ticket rows.",
                "streams": ["public.tickets"],
            }
        )
    return compile_candidate(
        {
            "id": f"discovered_{concept_id}",
            "streams": [item["streams"][0] for item in concepts],
            "concepts": concepts,
            "relations": [],
        },
        [
            {
                "stream": item["streams"][0],
                "columns": ["id"],
                "types": {"id": "string"},
                "connection_id": "c1",
            }
            for item in concepts
        ],
    )


def test_tenant_upgrade_lists_touched_objects():
    before = _model("accounts")
    after = _model("accounts", extra=True)
    blast = blast_radius_from_models(
        before["domain"],
        "1",
        "2",
        before["ontology"],
        after["ontology"],
        before_canonical=before["canonical"],
        after_canonical=after["canonical"],
        before_models={"models": before["models"]},
        after_models={"models": after["models"]},
    )
    assert blast["changed"] is True
    assert blast["from_hash"] != blast["to_hash"]
    assert "tickets" in blast["concepts"]["added"]
    assert blast["touched"]["mapping"]
    assert blast["touched"]["lineage"]
    assert blast["published"] is False
    _assert_no_figures(blast)


def test_same_ontology_version_has_empty_blast_radius():
    model = _model("accounts")
    blast = blast_radius_from_models(
        model["domain"],
        "1",
        "1",
        model["ontology"],
        model["ontology"],
        before_canonical=model["canonical"],
        after_canonical=model["canonical"],
        before_models={"models": model["models"]},
        after_models={"models": model["models"]},
    )
    assert blast["changed"] is False
    assert blast["from_hash"] == blast["to_hash"]
    assert blast["concepts"] == {"added": [], "removed": [], "changed": []}
    assert blast["touched"]["mapping"] == []
    _assert_no_figures(blast)


def test_knowledge_view_stays_unpublished_after_blast_radius():
    view = knowledge_view()
    assert view["published"] is False
    _assert_no_figures(view)
