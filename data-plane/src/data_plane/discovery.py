"""Domain Discovery: propose known packs and new domain drafts from source catalog profiles.

Deterministic. No LLM. Never activates a pack. Never computes a metric figure.
"""

from __future__ import annotations

import re
from typing import Any

from data_plane.knowledge import concept_hints, list_domain_ontologies
from data_plane.packs import RELEASED

ID_COLUMN = re.compile(r"(^id$|_id$|id$)", re.IGNORECASE)
SLUG = re.compile(r"[^a-z0-9]+")
TIME_HINTS = frozenset({"month", "date", "period", "day", "week", "year"})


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
    for domain in list_domain_ontologies():
        ids = {str(item["id"]) for item in domain.get("concepts") or []}
        if concept_id in ids:
            return str(domain["domain"])
    return None


def _layout_key(profile: dict) -> tuple[str, ...]:
    return tuple(sorted(name.lower() for name in profile.get("columns") or []))


def covered_streams(profiles: list[dict], pack_candidates: list[dict]) -> set[str]:
    """Streams that belong to a known pack: winning inputs, domain hints, same layout."""
    covered: set[str] = set()
    released_domains = {str(candidate.get("pack")) for candidate in pack_candidates}
    for candidate in pack_candidates:
        for item in candidate.get("inputs") or []:
            if isinstance(item, str):
                continue
            rows = item.get("candidates") or []
            if rows:
                stream = rows[0].get("stream")
                if stream:
                    covered.add(str(stream))
        for stream in candidate.get("streams") or []:
            covered.add(str(stream))
    for profile in profiles:
        match = _hint_match(profile["stream"], profile.get("columns") or [])
        if match and _domain_for_concept(match[0]) in released_domains:
            covered.add(profile["stream"])
    covered_layouts = {
        _layout_key(profile) for profile in profiles if profile["stream"] in covered
    }
    if covered_layouts:
        for profile in profiles:
            if _layout_key(profile) in covered_layouts:
                covered.add(profile["stream"])
    return covered


def _known_domain_score(profiles: list[dict], domain_id: str) -> int:
    if not profiles:
        return 0
    matched = 0
    for profile in profiles:
        match = _hint_match(profile["stream"], profile.get("columns") or [])
        if match and _domain_for_concept(match[0]) == domain_id:
            matched += 1
    return int(round(100 * matched / len(profiles)))


def known_pack_matches(profiles: list[dict], pack_candidates: list[dict]) -> list[dict]:
    """Keep released pack candidates. Discovery does not invent installable packs."""
    released_ids = {pack_id for pack_id, _version in RELEASED}
    known = []
    for candidate in pack_candidates:
        pack_id = candidate.get("pack")
        if pack_id in released_ids:
            known.append(candidate)
    return known


def _profile_index(profiles: list[dict]) -> dict[str, dict]:
    return {profile["stream"]: profile for profile in profiles}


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
    return {
        "id": concept_id,
        "name": concept_id.replace("_", " ").title(),
        "kind": _concept_kind(concept_id, columns, types),
        "definition": f"Concept candidate named from stream {profile['stream']}.",
        "streams": [profile["stream"]],
        "hint": hint,
        "known": known,
        "domain": _domain_for_concept(concept_id) if known else None,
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
    return [by_id[key] for key in sorted(by_id)]


def _relations_for(profiles: list[dict], concepts: list[dict]) -> list[dict]:
    stream_concept = {}
    for concept in concepts:
        for stream in concept.get("streams") or []:
            stream_concept[stream] = concept["id"]
    concept_ids = {concept["id"] for concept in concepts}
    relations = []
    seen: set[tuple[str, str, str]] = set()
    for profile in profiles:
        source = stream_concept.get(profile["stream"])
        if not source:
            continue
        for column in identifier_columns(profile.get("columns") or []):
            target_guess = _slug(re.sub(r"_?id$", "", column.lower()))
            if not target_guess or target_guess == source:
                continue
            target = None
            if target_guess in concept_ids:
                target = target_guess
            else:
                for concept_id in concept_ids:
                    if target_guess in concept_id or concept_id in target_guess:
                        target = concept_id
                        break
            if not target or target == source:
                continue
            key = (source, target, column.lower())
            if key in seen:
                continue
            seen.add(key)
            relations.append(
                {
                    "id": f"{source}_{_slug(column)}_{target}",
                    "from": source,
                    "to": target,
                    "type": "references",
                    "statement": f"{source} references {target} via {column}. Identifiers stay distinct.",
                }
            )
    return relations


def _connected_groups(profiles: list[dict], relations: list[dict], concepts: list[dict]) -> list[list[str]]:
    stream_concept = {}
    for concept in concepts:
        for stream in concept.get("streams") or []:
            stream_concept[stream] = concept["id"]
    parent = {profile["stream"]: profile["stream"] for profile in profiles}

    def find(item: str) -> str:
        while parent[item] != item:
            parent[item] = parent[parent[item]]
            item = parent[item]
        return item

    def union(left: str, right: str) -> None:
        root_l, root_r = find(left), find(right)
        if root_l != root_r:
            parent[root_r] = root_l

    concept_streams: dict[str, list[str]] = {}
    for stream, concept_id in stream_concept.items():
        concept_streams.setdefault(concept_id, []).append(stream)
    for relation in relations:
        left_streams = concept_streams.get(relation["from"]) or []
        right_streams = concept_streams.get(relation["to"]) or []
        for left in left_streams:
            for right in right_streams:
                if left in parent and right in parent:
                    union(left, right)

    layouts: dict[tuple[str, ...], list[str]] = {}
    for profile in profiles:
        key = tuple(sorted(name.lower() for name in profile.get("columns") or []))
        layouts.setdefault(key, []).append(profile["stream"])
    for streams in layouts.values():
        for stream in streams[1:]:
            union(streams[0], stream)

    groups: dict[str, list[str]] = {}
    for profile in profiles:
        bucket = groups.setdefault(find(profile["stream"]), [])
        if profile["stream"] not in bucket:
            bucket.append(profile["stream"])
    return [sorted(streams) for streams in groups.values()]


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


def discover_domains(profiles: list[dict], pack_candidates: list[dict]) -> dict:
    known = known_pack_matches(profiles, pack_candidates)
    released_domains = sorted({pack_id for pack_id, _version in RELEASED})

    domain_candidates = []
    if profiles:
        concepts = _merge_concepts([_concept_for_profile(profile) for profile in profiles])
        relations = _relations_for(profiles, concepts)
        groups = _connected_groups(profiles, relations, concepts)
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
            domain_candidates.append(
                {
                    "id": unique_id,
                    "status": "verified" if verified else "draft",
                    "concepts": [
                        {
                            "id": concept["id"],
                            "name": concept["name"],
                            "kind": concept["kind"],
                            "definition": concept["definition"],
                            "streams": concept["streams"],
                        }
                        for concept in group_concepts
                    ],
                    "relations": group_relations,
                    "streams": streams,
                    "confidence": _confidence(group_profiles),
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
        "pack_candidates": known,
        "domain_candidates": domain_candidates,
        "released_domain_scores": {
            domain_id: _known_domain_score(profiles, domain_id) for domain_id in released_domains
        },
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
                    "reason": "no_released_pack",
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
    return claims
