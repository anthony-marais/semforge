"""Optional local LLM naming for Domain Discovery drafts.

The model sees catalog islands only. It never retains, never publishes, never
returns a figure. Invalid JSON is ignored. Missing URL keeps deterministic names.
"""

from __future__ import annotations

import json
import os
import re
from typing import Any

FIGURE_RE = re.compile(r"(?<![\d.])\d+[.,]\d{2}(?!\d)")
SLUG = re.compile(r"[^a-z0-9]+")


def _slug(value: str) -> str:
    text = SLUG.sub("_", value.lower()).strip("_")
    return text or "domain"


def _islands_payload(candidates: list[dict]) -> list[dict]:
    islands = []
    for candidate in candidates:
        islands.append(
            {
                "id": candidate.get("id"),
                "role": candidate.get("role") or "domain",
                "streams": candidate.get("streams") or [],
                "reference_streams": candidate.get("reference_streams") or [],
                "concepts": [
                    {"id": item.get("id"), "name": item.get("name")}
                    for item in (candidate.get("concepts") or [])
                ],
            }
        )
    return islands


def _extract_json(text: str) -> dict | None:
    raw = text.strip()
    if raw.startswith("```"):
        raw = re.sub(r"^```(?:json)?", "", raw).removesuffix("```").strip()
    try:
        payload = json.loads(raw)
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start < 0 or end <= start:
            return None
        try:
            payload = json.loads(raw[start : end + 1])
        except json.JSONDecodeError:
            return None
    return payload if isinstance(payload, dict) else None


def _valid_name(name: object) -> str | None:
    text = str(name or "").strip()
    if not text or FIGURE_RE.search(text):
        return None
    if any(token in text.lower() for token in ("mrr_eur", "amount_eur")):
        return None
    return text


def apply_naming(candidates: list[dict], payload: dict) -> list[dict]:
    by_id = {str(item.get("id")): dict(item) for item in candidates}
    known_streams = {
        stream
        for item in candidates
        for stream in list(item.get("streams") or []) + list(item.get("reference_streams") or [])
    }
    named = payload.get("domains")
    if not isinstance(named, list):
        return candidates
    for row in named:
        if not isinstance(row, dict):
            continue
        candidate_id = str(row.get("id") or "")
        current = by_id.get(candidate_id)
        if not current:
            continue
        name = _valid_name(row.get("name"))
        if name:
            current["name"] = name
            current["proposed_id"] = _slug(name)
        definition = str(row.get("definition") or "").strip()
        if definition and not FIGURE_RE.search(definition):
            current["definition"] = definition
        split_streams = row.get("split_streams")
        if isinstance(split_streams, list) and split_streams:
            moved = [str(stream) for stream in split_streams if str(stream) in known_streams]
            stay = [stream for stream in (current.get("streams") or []) if stream not in moved]
            if moved and stay:
                current["streams"] = stay
                current["proposed_split"] = moved
        current["naming"] = {"method": "local_llm", "status": "draft"}
        by_id[candidate_id] = current
    return [by_id[str(item.get("id"))] for item in candidates]


def name_candidates(candidates: list[dict], client: Any | None = None) -> list[dict]:
    url = os.environ.get("DISCOVERY_MODEL_URL")
    if not candidates:
        return candidates
    if not url and client is None:
        return candidates
    model = os.environ.get("DISCOVERY_MODEL_NAME") or "llama3.1"
    timeout = float(os.environ.get("DISCOVERY_TIMEOUT_S") or 60)
    body = {
        "model": model,
        "temperature": 0,
        "messages": [
            {
                "role": "system",
                "content": (
                    "Name business domains from catalog islands. "
                    "Return JSON {\"domains\":[{\"id\",\"name\",\"definition\",\"split_streams\"}]}. "
                    "Use only given ids and streams. Never invent a stream. Never output a figure."
                ),
            },
            {"role": "user", "content": json.dumps({"islands": _islands_payload(candidates)})},
        ],
    }
    try:
        if client is not None:
            response = client.post(url or "http://discovery-model/v1/chat/completions", json=body, timeout=timeout)
        else:
            import httpx

            endpoint = url.rstrip("/")
            if not endpoint.endswith("/chat/completions"):
                endpoint = f"{endpoint}/chat/completions" if endpoint.endswith("/v1") else f"{endpoint}/v1/chat/completions"
            response = httpx.post(endpoint, json=body, timeout=timeout)
        response.raise_for_status()
        data = response.json()
        content = (
            ((data.get("choices") or [{}])[0].get("message") or {}).get("content")
            if isinstance(data, dict)
            else None
        )
        payload = _extract_json(str(content or ""))
        if not payload:
            return candidates
        return apply_naming(candidates, payload)
    except Exception:
        return candidates
