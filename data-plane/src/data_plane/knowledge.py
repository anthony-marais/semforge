"""Canonical knowledge models: domain ontologies independent of sources."""

from __future__ import annotations

import json
import re
from pathlib import Path

import yaml

from data_plane.core import PlaneError, canonical_hash
from data_plane.packs import PACKS_DIR, list_models, pack_dir

FIGURE_RE = re.compile(r"(?<![\d.])\d+[.,]\d{2}(?!\d)")
GLOSSARY_PATH = PACKS_DIR / "glossary.yaml"
REQUIRED_CONCEPT = ("id", "name", "definition", "kind")
REQUIRED_RELATION = ("id", "from", "to", "type")
REQUIRED_PROPERTY = ("id", "definition")
REQUIRED_METRIC = ("id", "name", "definition")
REQUIRED_TERM = ("id", "name", "definition")
CONCEPT_KINDS = frozenset({"entity", "time", "concept"})
CANONICAL_KINDS = frozenset({"dimension", "fact"})
REQUIRED_CANONICAL = (
    "id",
    "kind",
    "concept",
    "grain",
    "attributes",
    "dbt_model",
    "ossie_dataset",
)


def glossary_path() -> Path:
    return GLOSSARY_PATH


def ontology_path(pack_id: str, version: str) -> Path:
    return pack_dir(pack_id, version) / "ontology.yaml"


def canonical_path(pack_id: str, version: str) -> Path:
    return pack_dir(pack_id, version) / "canonical.yaml"


def _assert_no_figures(payload: dict) -> None:
    blob = json.dumps(payload, default=str)
    if FIGURE_RE.search(blob):
        raise PlaneError("VALIDATION_FAILED", "ontology must not contain figures")


def _require_mapping(value: object, message: str) -> dict:
    if not isinstance(value, dict):
        raise PlaneError("VALIDATION_FAILED", message)
    return value


def _unique_ids(items: list[dict], label: str, pack_id: str) -> set[str]:
    seen: set[str] = set()
    for item in items:
        item_id = item.get("id")
        if not item_id:
            raise PlaneError("VALIDATION_FAILED", f"{label} missing id in {pack_id}")
        if item_id in seen:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"duplicate {label} id {item_id} in {pack_id}",
            )
        seen.add(str(item_id))
    return seen


def validate_glossary(glossary: dict) -> dict:
    terms = glossary.get("terms")
    if not isinstance(terms, list) or not terms:
        raise PlaneError("VALIDATION_FAILED", "enterprise glossary is empty")
    term_ids: set[str] = set()
    for term in terms:
        row = _require_mapping(term, "glossary term must be an object")
        missing = [key for key in REQUIRED_TERM if not row.get(key)]
        if missing:
            raise PlaneError("VALIDATION_FAILED", f"glossary term missing {missing}")
        term_id = str(row["id"])
        if term_id in term_ids:
            raise PlaneError("VALIDATION_FAILED", f"duplicate glossary term id {term_id}")
        term_ids.add(term_id)
    correspondences = glossary.get("correspondences") or []
    if not isinstance(correspondences, list):
        raise PlaneError("VALIDATION_FAILED", "glossary correspondences must be a list")
    for item in correspondences:
        row = _require_mapping(item, "glossary correspondence must be an object")
        from_domain = row.get("from_domain")
        to_domain = row.get("to_domain")
        if not from_domain or not to_domain:
            raise PlaneError(
                "VALIDATION_FAILED",
                "glossary correspondence needs from_domain and to_domain",
            )
        if from_domain == to_domain:
            raise PlaneError(
                "VALIDATION_FAILED",
                "glossary correspondence must not merge a domain with itself",
            )
    _assert_no_figures(glossary)
    return glossary


def load_glossary() -> dict:
    if not GLOSSARY_PATH.exists():
        raise PlaneError("VALIDATION_FAILED", "enterprise glossary missing")
    glossary = yaml.safe_load(GLOSSARY_PATH.read_text(encoding="utf-8"))
    if not isinstance(glossary, dict) or not glossary.get("terms"):
        raise PlaneError("VALIDATION_FAILED", "enterprise glossary is empty")
    return validate_glossary(glossary)


def validate_domain_ontology(model: dict, pack_id: str, version: str) -> dict:
    if model.get("id") != pack_id or str(model.get("version")) != version:
        raise PlaneError(
            "VALIDATION_FAILED",
            f"ontology id/version mismatch for {pack_id} {version}",
        )
    if model.get("domain") != pack_id:
        raise PlaneError("VALIDATION_FAILED", f"ontology domain mismatch for {pack_id}")
    bounded = model.get("bounded_context")
    if not isinstance(bounded, str) or not bounded.strip():
        raise PlaneError("VALIDATION_FAILED", f"ontology missing bounded_context for {pack_id}")
    concepts = model.get("concepts") or []
    if not isinstance(concepts, list) or not concepts:
        raise PlaneError("VALIDATION_FAILED", f"ontology has no concepts for {pack_id}")
    concept_rows = [
        _require_mapping(concept, f"concept must be an object in {pack_id}") for concept in concepts
    ]
    concept_ids = _unique_ids(concept_rows, "concept", pack_id)
    for concept in concept_rows:
        missing = [key for key in REQUIRED_CONCEPT if not concept.get(key)]
        if missing:
            raise PlaneError("VALIDATION_FAILED", f"concept missing {missing} in {pack_id}")
        if concept.get("kind") not in CONCEPT_KINDS:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"concept {concept['id']} has unknown kind in {pack_id}",
            )
        properties = concept.get("properties") or []
        if not isinstance(properties, list):
            raise PlaneError(
                "VALIDATION_FAILED",
                f"concept properties must be a list in {pack_id}",
            )
        property_rows = [
            _require_mapping(prop, f"property must be an object in {pack_id}")
            for prop in properties
        ]
        _unique_ids(property_rows, f"property of {concept['id']}", pack_id)
        for prop in property_rows:
            missing = [key for key in REQUIRED_PROPERTY if not prop.get(key)]
            if missing:
                raise PlaneError(
                    "VALIDATION_FAILED",
                    f"property missing {missing} in {pack_id}",
                )
    relations = model.get("relations") or []
    if not isinstance(relations, list):
        raise PlaneError(
            "VALIDATION_FAILED",
            f"ontology relations must be a list in {pack_id}",
        )
    relation_rows = [
        _require_mapping(relation, f"relation must be an object in {pack_id}")
        for relation in relations
    ]
    _unique_ids(relation_rows, "relation", pack_id)
    for relation in relation_rows:
        missing = [key for key in REQUIRED_RELATION if not relation.get(key)]
        if missing:
            raise PlaneError("VALIDATION_FAILED", f"relation missing {missing} in {pack_id}")
        if relation.get("from") not in concept_ids or relation.get("to") not in concept_ids:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"relation points outside concepts in {pack_id}",
            )
    metric_concepts = model.get("metric_concepts") or []
    if not isinstance(metric_concepts, list):
        raise PlaneError("VALIDATION_FAILED", f"metric_concepts must be a list in {pack_id}")
    metric_rows = [
        _require_mapping(metric, f"metric concept must be an object in {pack_id}")
        for metric in metric_concepts
    ]
    _unique_ids(metric_rows, "metric concept", pack_id)
    for metric in metric_rows:
        missing = [key for key in REQUIRED_METRIC if not metric.get(key)]
        if missing:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"metric concept missing {missing} in {pack_id}",
            )
    data_contract = model.get("data_contract")
    if data_contract is not None:
        contract = _require_mapping(
            data_contract,
            f"data_contract must be an object in {pack_id}",
        )
        expects = contract.get("expects") or []
        if not isinstance(expects, list) or any(
            not isinstance(item, str) or not item for item in expects
        ):
            raise PlaneError(
                "VALIDATION_FAILED",
                f"data_contract.expects must be strings in {pack_id}",
            )
    _assert_no_figures(model)
    return model


def load_domain_ontology(pack_id: str, version: str) -> dict:
    path = ontology_path(pack_id, version)
    if not path.exists():
        raise PlaneError("VALIDATION_FAILED", f"ontology missing for {pack_id} {version}")
    model = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(model, dict):
        raise PlaneError("VALIDATION_FAILED", f"ontology invalid for {pack_id} {version}")
    return validate_domain_ontology(model, pack_id, version)


def ontology_hash(pack_id: str, version: str) -> str:
    return canonical_hash(load_domain_ontology(pack_id, version))


def _string_list(value: object, message: str) -> list[str]:
    if not isinstance(value, list) or not value:
        raise PlaneError("VALIDATION_FAILED", message)
    items = []
    for item in value:
        if not isinstance(item, str) or not item:
            raise PlaneError("VALIDATION_FAILED", message)
        items.append(item)
    return items


def _ossie_dataset_ids(pack_id: str, version: str) -> set[str]:
    _ = pack_id
    _ = version
    return set()


def validate_canonical_model(model: dict, pack_id: str, version: str) -> dict:
    if model.get("id") != pack_id or str(model.get("version")) != version:
        raise PlaneError(
            "VALIDATION_FAILED",
            f"canonical id/version mismatch for {pack_id} {version}",
        )
    if model.get("domain") != pack_id:
        raise PlaneError(
            "VALIDATION_FAILED",
            f"canonical domain mismatch for {pack_id}",
        )
    objects = model.get("objects") or []
    if not isinstance(objects, list) or not objects:
        raise PlaneError(
            "VALIDATION_FAILED",
            f"canonical model has no objects for {pack_id}",
        )
    object_rows = [
        _require_mapping(item, f"canonical object must be an object in {pack_id}")
        for item in objects
    ]
    _unique_ids(object_rows, "canonical object", pack_id)
    ontology = load_domain_ontology(pack_id, version)
    concept_ids = {
        str(concept["id"])
        for concept in (ontology.get("concepts") or [])
        if isinstance(concept, dict) and concept.get("id")
    }
    dbt_models = {item["name"] for item in list_models(pack_id, version)}
    ossie_datasets = _ossie_dataset_ids(pack_id, version)
    for item in object_rows:
        missing = [key for key in REQUIRED_CANONICAL if not item.get(key)]
        if missing:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"canonical object missing {missing} in {pack_id}",
            )
        if item.get("kind") not in CANONICAL_KINDS:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"canonical object {item['id']} has unknown kind in {pack_id}",
            )
        if item.get("concept") not in concept_ids:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"canonical object {item['id']} points outside concepts in {pack_id}",
            )
        _string_list(
            item.get("grain"),
            f"canonical grain must be strings in {pack_id}",
        )
        _string_list(
            item.get("attributes"),
            f"canonical attributes must be strings in {pack_id}",
        )
        if item.get("dbt_model") not in dbt_models:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"canonical dbt model missing for {item['id']} in {pack_id}",
            )
        if item.get("ossie_dataset") not in ossie_datasets:
            raise PlaneError(
                "VALIDATION_FAILED",
                f"canonical Ossie dataset missing for {item['id']} in {pack_id}",
            )
    _assert_no_figures(model)
    return model


def load_canonical_model(pack_id: str, version: str) -> dict:
    path = canonical_path(pack_id, version)
    if not path.exists():
        raise PlaneError(
            "VALIDATION_FAILED",
            f"canonical model missing for {pack_id} {version}",
        )
    model = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(model, dict):
        raise PlaneError(
            "VALIDATION_FAILED",
            f"canonical model invalid for {pack_id} {version}",
        )
    return validate_canonical_model(model, pack_id, version)


def canonical_model_hash(pack_id: str, version: str) -> str:
    return canonical_hash(load_canonical_model(pack_id, version))


def list_canonical_models() -> list[dict]:
    return []


def list_domain_ontologies() -> list[dict]:
    return []


def knowledge_graph(domains: list[dict]) -> dict:
    nodes: list[dict] = []
    edges: list[dict] = []
    seen: set[str] = set()

    def add_node(node_id: str, kind: str, label: str) -> None:
        if node_id in seen:
            return
        seen.add(node_id)
        nodes.append({"id": node_id, "kind": kind, "label": label})

    for domain in domains:
        domain_id = domain["domain"]
        add_node(
            f"domain:{domain_id}:{domain['version']}",
            "domain",
            f"{domain_id} {domain['version']}",
        )
        for concept in domain.get("concepts") or []:
            concept_id = f"concept:{domain_id}:{concept['id']}"
            add_node(concept_id, "concept", concept["name"])
            edges.append(
                {
                    "from": f"domain:{domain_id}:{domain['version']}",
                    "to": concept_id,
                }
            )
        for relation in domain.get("relations") or []:
            edges.append(
                {
                    "from": f"concept:{domain_id}:{relation['from']}",
                    "to": f"concept:{domain_id}:{relation['to']}",
                }
            )
    return {"nodes": nodes, "edges": edges}


def _concept_key(concept_id: str) -> str:
    text = str(concept_id or "").lower().strip("_")
    if text.endswith("ies") and len(text) > 4:
        return f"{text[:-3]}y"
    if text.endswith("s") and not text.endswith("ss") and len(text) > 3:
        return text[:-1]
    return text


def _tenant_correspondences(domains: list[dict]) -> list[dict]:
    rows = []
    seen: set[tuple[str, str, str]] = set()
    indexed = []
    for domain in domains:
        domain_id = str(domain.get("domain") or domain.get("id") or "")
        if not domain_id:
            continue
        for concept in domain.get("concepts") or []:
            indexed.append((domain_id, str(concept.get("id") or ""), concept))
    for left_domain, left_id, _left in indexed:
        for right_domain, right_id, _right in indexed:
            if left_domain >= right_domain:
                continue
            if _concept_key(left_id) != _concept_key(right_id):
                continue
            key = (left_domain, right_domain, _concept_key(left_id))
            if key in seen:
                continue
            seen.add(key)
            rows.append(
                {
                    "from_domain": left_domain,
                    "to_domain": right_domain,
                    "from_concept": left_id,
                    "to_concept": right_id,
                    "relation": "unresolved",
                    "note": "Correspondence only. Gold models and identifiers stay distinct.",
                }
            )
    return rows


def knowledge_view(conn=None, tenant: str | None = None) -> dict:
    domains = list_domain_ontologies()
    canonical = list_canonical_models()
    if conn is not None and tenant:
        from data_plane.tenant_domain import list_domain_models

        for model in list_domain_models(conn, tenant):
            raw_ontology = model.get("ontology") or {}
            ontology = json.loads(raw_ontology) if isinstance(raw_ontology, str) else dict(raw_ontology)
            ontology["ontology_hash"] = model.get("ontology_hash")
            ontology["domain"] = model["domain"]
            ontology["version"] = str(model.get("version") or 1)
            domains.append(ontology)
            raw_canonical = model.get("canonical") or {}
            canonical_model = json.loads(raw_canonical) if isinstance(raw_canonical, str) else dict(raw_canonical)
            canonical_model["canonical_hash"] = model.get("canonical_hash")
            canonical_model["domain"] = model["domain"]
            canonical_model["version"] = str(model.get("version") or 1)
            canonical.append(canonical_model)
    glossary = load_glossary()
    correspondences = list(glossary.get("correspondences") or [])
    correspondences.extend(_tenant_correspondences(domains))
    glossary = {**glossary, "correspondences": correspondences}
    view = {
        "status": "ready",
        "glossary": glossary,
        "domains": domains,
        "canonical": canonical,
        "graph": knowledge_graph(domains),
        "activated": False,
        "published": False,
        "note": (
            "Tenant knowledge proposed from sources. "
            "A human retains. Nothing is published."
        ),
    }
    _assert_no_figures(view)
    return view


def concept_hints(domains: list[dict] | None = None) -> list[tuple[str, tuple[str, ...]]]:
    hints: list[tuple[str, tuple[str, ...]]] = []
    for domain in domains if domains is not None else list_domain_ontologies():
        for concept in domain.get("concepts") or []:
            values = [concept["id"], str(concept.get("name") or "").lower()]
            values.extend(str(item).lower() for item in (concept.get("source_hints") or []))
            unique = tuple(dict.fromkeys(item for item in values if item))
            hints.append((concept["id"], unique))
    return hints


def _index_by_id(items: list[dict]) -> dict[str, dict]:
    return {str(item["id"]): item for item in items if item.get("id")}


def _diff_ids(before: dict[str, dict], after: dict[str, dict]) -> dict[str, list[str]]:
    before_ids = set(before)
    after_ids = set(after)
    return {
        "added": sorted(after_ids - before_ids),
        "removed": sorted(before_ids - after_ids),
        "changed": sorted(
            item_id
            for item_id in before_ids & after_ids
            if before[item_id] != after[item_id]
        ),
    }


def _diff_strings(before: list[str], after: list[str]) -> dict[str, list[str]]:
    before_set = set(before)
    after_set = set(after)
    return {
        "added": sorted(after_set - before_set),
        "removed": sorted(before_set - after_set),
        "changed": [],
    }


def _touched_ids(delta: dict[str, list[str]]) -> set[str]:
    return set(delta["added"]) | set(delta["removed"]) | set(delta["changed"])


def _metric_ids_from_ontology(model: dict) -> set[str]:
    names: set[str] = set()
    for metric in model.get("metric_concepts") or []:
        if isinstance(metric, dict) and metric.get("id"):
            names.add(str(metric["id"]))
    return names


def _ossie_metric_ids_from_model(model: dict) -> set[str]:
    ossie = model.get("ossie") if isinstance(model.get("ossie"), dict) else {}
    names: set[str] = set()
    for metric in ossie.get("metrics") or []:
        if isinstance(metric, dict) and metric.get("name"):
            names.add(str(metric["name"]))
    return names


def _model_names_from_sql(model: dict) -> set[str]:
    models = model.get("models") if isinstance(model.get("models"), dict) else {}
    return {path.rsplit("/", 1)[-1].removesuffix(".sql") for path in models}


def _empty_delta() -> dict[str, list[str]]:
    return {"added": [], "removed": [], "changed": []}


def empty_ontology_blast_radius(pack_id: str, version: str | None = None) -> dict:
    resolved = version or "1.0.0"
    digest = None
    if version and ontology_path(pack_id, version).exists():
        digest = ontology_hash(pack_id, version)
        resolved = version
    payload = {
        "domain": pack_id,
        "from_version": resolved if version else None,
        "to_version": resolved if version else None,
        "from_hash": digest,
        "to_hash": digest,
        "changed": False,
        "concepts": _empty_delta(),
        "relations": _empty_delta(),
        "metric_concepts": _empty_delta(),
        "data_contract": _empty_delta(),
        "rules": _empty_delta(),
        "touched": {
            "mapping": [],
            "data_contract": [],
            "metrics": [],
            "dbt_models": [],
            "canonical": [],
            "agents": [],
            "glossary": [],
            "lineage": [],
        },
        "published": False,
    }
    _assert_no_figures(payload)
    return payload


def blast_radius_from_models(
    pack_id: str,
    from_version: str,
    to_version: str,
    before: dict,
    after: dict,
    *,
    before_canonical: dict | None = None,
    after_canonical: dict | None = None,
    before_models: dict | None = None,
    after_models: dict | None = None,
) -> dict:
    from_hash = canonical_hash(before)
    to_hash = canonical_hash(after)
    concepts = _diff_ids(
        _index_by_id(list(before.get("concepts") or [])),
        _index_by_id(list(after.get("concepts") or [])),
    )
    relations = _diff_ids(
        _index_by_id(list(before.get("relations") or [])),
        _index_by_id(list(after.get("relations") or [])),
    )
    metric_concepts = _diff_ids(
        _index_by_id(list(before.get("metric_concepts") or [])),
        _index_by_id(list(after.get("metric_concepts") or [])),
    )
    data_contract = _diff_strings(
        list((before.get("data_contract") or {}).get("expects") or []),
        list((after.get("data_contract") or {}).get("expects") or []),
    )
    rules = _diff_strings(
        [str(item) for item in (before.get("rules") or [])],
        [str(item) for item in (after.get("rules") or [])],
    )
    touched_concepts = _touched_ids(concepts)
    touched_metrics = _touched_ids(metric_concepts)
    ossie_metrics = _ossie_metric_ids_from_model({"ossie": after.get("ossie") or before.get("ossie")})
    ossie_metrics |= _metric_ids_from_ontology(before) | _metric_ids_from_ontology(after)
    shared_metrics = sorted(touched_metrics & ossie_metrics) if ossie_metrics else sorted(touched_metrics)
    from_models = _model_names_from_sql(before_models or before)
    to_models = _model_names_from_sql(after_models or after)
    dbt_models = sorted((from_models - to_models) | (to_models - from_models) | from_models | to_models) if (
        from_hash != to_hash
    ) else []
    from_canonical = {
        str(item["id"]): item
        for item in ((before_canonical or {}).get("objects") or before.get("objects") or [])
        if isinstance(item, dict) and item.get("id")
    }
    to_canonical = {
        str(item["id"]): item
        for item in ((after_canonical or {}).get("objects") or after.get("objects") or [])
        if isinstance(item, dict) and item.get("id")
    }
    canonical_delta = _diff_ids(from_canonical, to_canonical)
    canonical_touched = sorted(
        object_id
        for object_id, item in {**from_canonical, **to_canonical}.items()
        if object_id in _touched_ids(canonical_delta)
        or item.get("concept") in touched_concepts
    )
    from data_plane.rag import METRIC_HINTS

    hint_keys = {hint.replace(" ", "_") for hint in METRIC_HINTS} | set(METRIC_HINTS)
    agents = sorted(
        metric_id
        for metric_id in touched_metrics
        if metric_id in ossie_metrics or metric_id in hint_keys
    )
    glossary = []
    for item in load_glossary().get("correspondences") or []:
        if not isinstance(item, dict):
            continue
        from_concept = item.get("from_concept")
        to_concept = item.get("to_concept")
        if item.get("from_domain") == pack_id and from_concept in touched_concepts:
            glossary.append(str(from_concept))
        if item.get("to_domain") == pack_id and to_concept in touched_concepts:
            glossary.append(str(to_concept))
    changed = from_hash != to_hash
    lineage = []
    if changed:
        lineage.extend(f"concept:{item}" for item in sorted(touched_concepts))
        lineage.extend(f"mapping:{item}" for item in sorted(touched_concepts))
        lineage.extend(f"model:{item}" for item in dbt_models)
        lineage.extend(f"canonical:{item}" for item in canonical_touched)
        lineage.extend(f"column:{item}" for item in dbt_models)
    payload = {
        "domain": pack_id,
        "from_version": from_version,
        "to_version": to_version,
        "from_hash": from_hash,
        "to_hash": to_hash,
        "changed": changed,
        "concepts": concepts if changed else _empty_delta(),
        "relations": relations if changed else _empty_delta(),
        "metric_concepts": metric_concepts if changed else _empty_delta(),
        "data_contract": data_contract if changed else _empty_delta(),
        "rules": rules if changed else _empty_delta(),
        "touched": {
            "mapping": sorted(touched_concepts) if changed else [],
            "data_contract": (
                sorted(set(data_contract["added"]) | set(data_contract["removed"]))
                if changed
                else []
            ),
            "metrics": shared_metrics if changed else [],
            "dbt_models": dbt_models if changed else [],
            "canonical": canonical_touched if changed else [],
            "agents": agents if changed else [],
            "glossary": sorted(set(glossary)) if changed else [],
            "lineage": lineage,
        },
        "published": False,
    }
    _assert_no_figures(payload)
    return payload


def ontology_blast_radius(pack_id: str, from_version: str, to_version: str) -> dict:
    return empty_ontology_blast_radius(pack_id, to_version)


def tenant_ontology_blast_radius(conn, tenant: str, domain: str, from_version: str, to_version: str) -> dict:
    from data_plane.tenant_domain import load_domain_model

    before_row = conn.execute(
        """
        SELECT * FROM plane.domain_models
        WHERE tenant_id=%s AND domain=%s AND version=%s
        ORDER BY created_at DESC LIMIT 1
        """,
        (tenant, domain, int(from_version) if str(from_version).isdigit() else 0),
    ).fetchone()
    after_row = conn.execute(
        """
        SELECT * FROM plane.domain_models
        WHERE tenant_id=%s AND domain=%s AND version=%s
        ORDER BY created_at DESC LIMIT 1
        """,
        (tenant, domain, int(to_version) if str(to_version).isdigit() else 0),
    ).fetchone()
    current = load_domain_model(conn, tenant, domain)
    if not before_row or not after_row:
        if current:
            ontology = current.get("ontology") or {}
            return blast_radius_from_models(
                domain,
                str(current.get("version") or 1),
                str(current.get("version") or 1),
                ontology,
                ontology,
                before_canonical=current.get("canonical") or {},
                after_canonical=current.get("canonical") or {},
                before_models={"models": current.get("models") or {}},
                after_models={"models": current.get("models") or {}},
            )
        return empty_ontology_blast_radius(domain, to_version)
    return blast_radius_from_models(
        domain,
        str(from_version),
        str(to_version),
        before_row.get("ontology") or {},
        after_row.get("ontology") or {},
        before_canonical=before_row.get("canonical") or {},
        after_canonical=after_row.get("canonical") or {},
        before_models={"models": before_row.get("models") or {}},
        after_models={"models": after_row.get("models") or {}},
    )
