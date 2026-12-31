"""Domain Discovery: propose business domain drafts from source catalog profiles.

Deterministic clustering first. Optional local LLM naming stays a draft.
Never activates a domain. Never computes a metric figure.
Shipped packs are out of the product.
"""

from __future__ import annotations

import re
from typing import Any

from data_plane.knowledge import concept_hints

ID_COLUMN = re.compile(r"(^id$|_id$|id$)", re.IGNORECASE)
SLUG = re.compile(r"[^a-z0-9]+")
TIME_HINTS = frozenset({"month", "date", "period", "day", "week", "year"})
HUB_REFERRERS = 2


def _slug(value: str) -> str:
    text = SLUG.sub("_", value.lower()).strip("_")
    return text or "stream"


def stream_concept_id(stream: str) -> str:
    leaf = stream.split(".")[-1]
    return _slug(leaf)


def identifier_columns(columns: list[str]) -> list[str]:
    found = []
    for column in columns:
        name = column.lower()
        if ID_COLUMN.search(name):
            found.append(column)
    return found


def _hint_match(stream: str, columns: list[str]) -> tuple[str, str] | None:
    stream_l = stream.lower()
    blob = " ".join([stream, *columns]).lower()
    best: str | None = None
    best_hint = ""
    best_score = 0
    for concept, hints in concept_hints():
        for hint in hints:
            if not hint or hint not in blob:
                continue
            score = len(hint) + (100 if hint in stream_l else 0)
            if score > best_score:
                best = concept
                best_hint = hint
                best_score = score
    if not best:
        return None
    return best, best_hint


def _concept_kind(concept_id: str, columns: list[str], types: dict[str, str]) -> str:
    blob = " ".join([concept_id, *columns]).lower()
    if any(hint in blob for hint in TIME_HINTS):
        if concept_id in TIME_HINTS or all(
            types.get(column) == "date" for column in columns if column in types
        ):
            return "time"
    return "entity"


def _domain_for_concept(concept_id: str) -> str | None:
    _ = concept_id
    return None


def _layout_key(profile: dict) -> tuple[str, ...]:
    return tuple(sorted(name.lower() for name in profile.get("columns") or []))


def covered_streams(profiles: list[dict], pack_candidates: list[dict]) -> set[str]:
    _ = profiles
    _ = pack_candidates
    return set()


def _known_domain_score(profiles: list[dict], domain_id: str) -> int:
    _ = profiles
    _ = domain_id
    return 0


def known_pack_matches(profiles: list[dict], pack_candidates: list[dict]) -> list[dict]:
    _ = profiles
    _ = pack_candidates
    return []


def _profile_index(profiles: list[dict]) -> dict[str, dict]:
    return {profile["stream"]: profile for profile in profiles}


def _property_rows(profile: dict) -> list[dict]:
    columns = list(profile.get("columns") or [])
    types = dict(profile.get("types") or {})
    ids = set(identifier_columns(columns))
    rows = []
    for column in columns:
        prop_id = _slug(column)
        rows.append(
            {
                "id": prop_id,
                "name": column,
                "definition": f"Propriété candidate depuis {profile['stream']}.{column}.",
                "datatype": types.get(column) or "string",
                "identifier": column in ids,
            }
        )
    return rows


def _mappings_for(profile: dict, concept_id: str) -> list[dict]:
    bronze = bool(profile.get("bronze"))
    verified = bool(profile.get("verified"))
    rows = []
    for prop in _property_rows(profile):
        rows.append(
            {
                "stream": profile["stream"],
                "column": prop["name"],
                "concept": concept_id,
                "property": prop["id"],
                "confidence": 70 if verified else (50 if bronze else 30),
                "provenance": {
                    "connector": profile.get("connector"),
                    "stream": profile["stream"],
                    "method": "source_discovery",
                    "bronze": bronze,
                },
            }
        )
    return rows


def _concept_for_profile(profile: dict) -> dict[str, Any]:
    match = _hint_match(profile["stream"], profile.get("columns") or [])
    if match:
        concept_id, hint = match
        known = True
    else:
        concept_id = stream_concept_id(profile["stream"])
        hint = None
        known = False
    columns = list(profile.get("columns") or [])
    types = dict(profile.get("types") or {})
    ids = identifier_columns(columns)
    return {
        "id": concept_id,
        "name": concept_id.replace("_", " ").title(),
        "kind": _concept_kind(concept_id, columns, types),
        "definition": f"Concept candidate named from stream {profile['stream']}.",
        "streams": [profile["stream"]],
        "hint": hint,
        "known": known,
        "domain": None,
        "properties": _property_rows(profile),
        "identifiers": ids,
        "identity": "unresolved",
    }


def _merge_concepts(concepts: list[dict]) -> list[dict]:
    by_id: dict[str, dict] = {}
    for concept in concepts:
        current = by_id.get(concept["id"])
        if not current:
            by_id[concept["id"]] = dict(concept)
            continue
        streams = list(current.get("streams") or [])
        for stream in concept.get("streams") or []:
            if stream not in streams:
                streams.append(stream)
        current["streams"] = streams
        properties = list(current.get("properties") or [])
        seen = {item.get("id") for item in properties}
        for prop in concept.get("properties") or []:
            if prop.get("id") not in seen:
                properties.append(prop)
                seen.add(prop.get("id"))
        current["properties"] = properties
        identifiers = list(current.get("identifiers") or [])
        for item in concept.get("identifiers") or []:
            if item not in identifiers:
                identifiers.append(item)
        current["identifiers"] = identifiers
        current["identity"] = "unresolved"
    return [by_id[key] for key in sorted(by_id)]


def _stream_leaf(stream: str) -> str:
    return _slug(stream.split(".")[-1])


def _match_stream(profiles: list[dict], guess: str) -> str | None:
    if not guess:
        return None
    leaves = {_stream_leaf(profile["stream"]): profile["stream"] for profile in profiles}
    if guess in leaves:
        return leaves[guess]
    for leaf, stream in leaves.items():
        if guess in leaf or leaf in guess:
            return stream
    return None


def catalog_edges(profiles: list[dict]) -> list[dict]:
    streams = {profile["stream"] for profile in profiles}
    edges = []
    seen: set[tuple[str, str, str]] = set()
    for profile in profiles:
        source = profile["stream"]
        for fk in profile.get("foreign_keys") or []:
            target = str(fk.get("ref_stream") or "")
            column = str(fk.get("column") or "")
            if not target or target not in streams or target == source or not column:
                continue
            key = (source, target, column.lower())
            if key in seen:
                continue
            seen.add(key)
            edges.append(
                {
                    "from_stream": source,
                    "to_stream": target,
                    "column": column,
                    "ref_column": str(fk.get("ref_column") or ""),
                    "method": "catalog_fk",
                }
            )
        if profile.get("foreign_keys"):
            continue
        for column in identifier_columns(profile.get("columns") or []):
            guess = _slug(re.sub(r"_?id$", "", column.lower()))
            target = _match_stream(profiles, guess)
            if not target or target == source:
                continue
            key = (source, target, column.lower())
            if key in seen:
                continue
            seen.add(key)
            edges.append(
                {
                    "from_stream": source,
                    "to_stream": target,
                    "column": column,
                    "method": "id_column",
                }
            )
    return edges


def _undirected_components(streams: list[str], edges: list[dict], skip: str | None = None) -> dict[str, str]:
    parent = {stream: stream for stream in streams if stream != skip}

    def find(item: str) -> str:
        while parent[item] != item:
            parent[item] = parent[parent[item]]
            item = parent[item]
        return item

    def union(left: str, right: str) -> None:
        if left not in parent or right not in parent:
            return
        root_l, root_r = find(left), find(right)
        if root_l != root_r:
            parent[root_r] = root_l

    for edge in edges:
        union(edge["from_stream"], edge["to_stream"])
    return {stream: find(stream) for stream in parent}


def hub_streams(profiles: list[dict], edges: list[dict]) -> set[str]:
    streams = [profile["stream"] for profile in profiles]
    referrers: dict[str, set[str]] = {}
    for edge in edges:
        referrers.setdefault(edge["to_stream"], set()).add(edge["from_stream"])
    hubs: set[str] = set()
    for stream, sources in referrers.items():
        if len(sources) < HUB_REFERRERS:
            continue
        components = _undirected_components(streams, edges, skip=stream)
        roots = {components[source] for source in sources if source in components}
        if len(roots) >= 2:
            hubs.add(stream)
    return hubs


def _relations_for(profiles: list[dict], concepts: list[dict]) -> list[dict]:
    stream_concept = {}
    for concept in concepts:
        for stream in concept.get("streams") or []:
            stream_concept[stream] = concept["id"]
    relations = []
    seen: set[tuple[str, str, str]] = set()
    for edge in catalog_edges(profiles):
        source = stream_concept.get(edge["from_stream"])
        target = stream_concept.get(edge["to_stream"])
        if not source or not target or source == target:
            continue
        key = (source, target, str(edge["column"]).lower())
        if key in seen:
            continue
        seen.add(key)
        relations.append(
            {
                "id": f"{source}_{_slug(edge['column'])}_{target}",
                "from": source,
                "to": target,
                "type": "references",
                "via": _slug(edge["column"]),
                "statement": (
                    f"{source} references {target} via {edge['column']}. "
                    "Identifiers stay distinct."
                ),
            }
        )
    return relations


def _connected_groups(
    profiles: list[dict],
    relations: list[dict],
    concepts: list[dict],
    edges: list[dict] | None = None,
    hubs: set[str] | None = None,
) -> list[list[str]]:
    _ = relations
    _ = concepts
    hub_set = hubs if hubs is not None else hub_streams(profiles, edges or catalog_edges(profiles))
    parent = {profile["stream"]: profile["stream"] for profile in profiles}

    def find(item: str) -> str:
        while parent[item] != item:
            parent[item] = parent[parent[item]]
            item = parent[item]
        return item

    def union(left: str, right: str) -> None:
        if left in hub_set or right in hub_set:
            return
        root_l, root_r = find(left), find(right)
        if root_l != root_r:
            parent[root_r] = root_l

    for edge in edges or catalog_edges(profiles):
        union(edge["from_stream"], edge["to_stream"])

    layouts: dict[tuple[str, ...], list[str]] = {}
    for profile in profiles:
        if profile["stream"] in hub_set:
            continue
        key = tuple(sorted(name.lower() for name in profile.get("columns") or []))
        layouts.setdefault(key, []).append(profile["stream"])
    for streams in layouts.values():
        for stream in streams[1:]:
            union(streams[0], stream)

    groups: dict[str, list[str]] = {}
    for profile in profiles:
        stream = profile["stream"]
        if stream in hub_set:
            continue
        bucket = groups.setdefault(find(stream), [])
        if stream not in bucket:
            bucket.append(stream)
    clustered = [sorted(streams) for streams in groups.values()]
    for hub in sorted(hub_set):
        clustered.append([hub])
    return clustered


def _candidate_id(streams: list[str], concepts: list[dict]) -> str:
    if concepts:
        return f"discovered_{concepts[0]['id']}"
    return f"discovered_{stream_concept_id(streams[0])}"


def _confidence(profiles: list[dict]) -> int:
    if not profiles:
        return 0
    if all(profile.get("verified") for profile in profiles):
        return 70
    if any(profile.get("bronze") for profile in profiles):
        return 50
    return 30


def _example_questions(concepts: list[dict], relations: list[dict]) -> list[str]:
    questions = []
    for concept in concepts:
        name = concept.get("name") or concept["id"]
        questions.append(f"Montre ce {name}.")
        questions.append(f"Combien de {name} ?")
    for relation in relations:
        questions.append(f"Quels {relation['to']} sont liés à ce {relation['from']} ?")
    questions.append("D’où vient cette valeur ?")
    return questions


def _contract_rules(streams: list[str], concepts: list[dict]) -> list[str]:
    rules = [
        "Les identifiants restent distincts. Discovery ne fusionne pas les identités.",
        "Un chiffre se lit uniquement dans le Gold signé via query_metric.",
    ]
    for stream in streams:
        rules.append(f"Le stream {stream} reste lié avant la construction.")
    for concept in concepts:
        ids = concept.get("identifiers") or []
        if ids:
            rules.append(f"{concept['id']} porte l’identifiant {ids[0]}.")
        else:
            rules.append(f"{concept['id']} n’a pas encore d’identifiant déclaré.")
    return rules


def _references_for(streams: list[str], edges: list[dict], hubs: set[str]) -> list[str]:
    members = set(streams)
    found = []
    for edge in edges:
        if edge["from_stream"] in members and edge["to_stream"] in hubs:
            if edge["to_stream"] not in found:
                found.append(edge["to_stream"])
    return found


def discover_domains(profiles: list[dict], pack_candidates: list[dict]) -> dict:
    _ = pack_candidates
    domain_candidates = []
    if profiles:
        concepts = _merge_concepts([_concept_for_profile(profile) for profile in profiles])
        edges = catalog_edges(profiles)
        hubs = hub_streams(profiles, edges)
        relations = _relations_for(profiles, concepts)
        groups = _connected_groups(profiles, relations, concepts, edges, hubs)
        index = _profile_index(profiles)
        used_ids: set[str] = set()
        for streams in groups:
            group_profiles = [index[stream] for stream in streams]
            group_concepts = _merge_concepts(
                [_concept_for_profile(profile) for profile in group_profiles]
            )
            group_relations = _relations_for(group_profiles, group_concepts)
            candidate_id = _candidate_id(streams, group_concepts)
            suffix = 2
            unique_id = candidate_id
            while unique_id in used_ids:
                unique_id = f"{candidate_id}_{suffix}"
                suffix += 1
            used_ids.add(unique_id)
            verified = all(profile.get("verified") for profile in group_profiles)
            bronze = any(profile.get("bronze") for profile in group_profiles)
            mappings = []
            for profile in group_profiles:
                concept = next(
                    (
                        item
                        for item in group_concepts
                        if profile["stream"] in (item.get("streams") or [])
                    ),
                    None,
                )
                if concept:
                    mappings.extend(_mappings_for(profile, concept["id"]))
            refs = _references_for(streams, edges, hubs)
            role = "reference" if streams and streams[0] in hubs and len(streams) == 1 else "domain"
            evidence = {
                "method": "catalog_fk" if any(edge["method"] == "catalog_fk" for edge in edges) else "id_column",
                "hubs_excluded": sorted(hubs),
                "reason": (
                    "shared reference stream"
                    if role == "reference"
                    else "streams linked by foreign keys or identifiers, hubs kept aside"
                ),
            }
            domain_candidates.append(
                {
                    "id": unique_id,
                    "name": unique_id.replace("_", " "),
                    "role": role,
                    "status": "verified" if verified else "draft",
                    "concepts": [
                        {
                            "id": concept["id"],
                            "name": concept["name"],
                            "kind": concept["kind"],
                            "definition": concept["definition"],
                            "streams": concept["streams"],
                            "properties": concept.get("properties") or [],
                            "identifiers": concept.get("identifiers") or [],
                            "identity": concept.get("identity") or "unresolved",
                        }
                        for concept in group_concepts
                    ],
                    "relations": group_relations,
                    "mappings": mappings,
                    "questions": _example_questions(group_concepts, group_relations),
                    "rules": _contract_rules(streams, group_concepts),
                    "streams": streams,
                    "reference_streams": refs,
                    "confidence": _confidence(group_profiles),
                    "evidence": evidence,
                    "provenance": {
                        "method": "source_discovery",
                        "bronze": bronze,
                        "connector": group_profiles[0].get("connector"),
                    },
                    "installable": False,
                    "pack": None,
                    "connection_ids": [
                        profile.get("connection_id")
                        for profile in group_profiles
                        if profile.get("connection_id")
                    ],
                }
            )

    return {
        "pack_candidates": [],
        "domain_candidates": domain_candidates,
        "released_domain_scores": {},
        "activated": False,
        "published": False,
    }


def discovery_claims(domain_candidates: list[dict]) -> list[dict]:
    claims = []
    for candidate in domain_candidates:
        bronze = bool((candidate.get("provenance") or {}).get("bronze"))
        claims.append(
            {
                "id": f"domain_candidate:{candidate['id']}",
                "kind": "domain_candidate",
                "subject": candidate["id"],
                "payload": {
                    "streams": candidate.get("streams") or [],
                    "concepts": [item["id"] for item in candidate.get("concepts") or []],
                    "installable": False,
                },
                "status": candidate.get("status") or "draft",
                "evidence": {
                    "bronze": bronze,
                    "reason": (candidate.get("evidence") or {}).get("reason") or "source_discovery",
                    "hubs_excluded": (candidate.get("evidence") or {}).get("hubs_excluded") or [],
                },
                "provenance": {
                    "connector": (candidate.get("provenance") or {}).get("connector"),
                    "stream": (candidate.get("streams") or [None])[0],
                    "hint": None,
                    "method": "source_discovery",
                    "bronze": bronze,
                },
                "confidence": int(candidate.get("confidence") or 0),
            }
        )
        for mapping in candidate.get("mappings") or []:
            claims.append(
                {
                    "id": f"mapping:{mapping['stream']}:{mapping['column']}:{mapping['concept']}",
                    "kind": "mapping",
                    "subject": mapping["concept"],
                    "payload": mapping,
                    "status": candidate.get("status") or "draft",
                    "evidence": {"bronze": bronze, "column": mapping["column"]},
                    "provenance": mapping.get("provenance") or {},
                    "confidence": int(mapping.get("confidence") or 0),
                }
            )
    return claims
