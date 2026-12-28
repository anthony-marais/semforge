"""Released packs, tenant drafts, and SELECT-only SQL checks."""

from __future__ import annotations

import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]
PACKS_DIR = ROOT / "packs"
RELEASED = {("saas_revenue", "1.0.0"), ("saas_revenue", "1.1.0"), ("ops_health", "1.0.0")}

FORBIDDEN_SQL = re.compile(
    r"\b(insert|update|delete|drop|alter|create|grant|revoke|copy|truncate|attach|detach|pragma|call|execute|merge|replace|vacuum|analyze)\b",
    re.IGNORECASE,
)
COMMENT_SQL = re.compile(r"--.*?$|/\*.*?\*/", re.MULTILINE | re.DOTALL)


def pack_dir(pack_id: str, version: str = "1.0.0") -> Path:
    return PACKS_DIR / pack_id / version


def latest_released_version(pack_id: str) -> str:
    versions = sorted(version for released_id, version in RELEASED if released_id == pack_id)
    if not versions:
        raise FileNotFoundError(pack_id)
    return versions[-1]


def load_pack(pack_id: str = "saas_revenue", version: str = "1.0.0") -> dict:
    path = pack_dir(pack_id, version) / "pack.yaml"
    if not path.exists():
        raise FileNotFoundError(pack_id)
    pack = yaml.safe_load(path.read_text(encoding="utf-8"))
    from data_plane.knowledge import load_canonical_model, load_domain_ontology
    from data_plane.ossie import load_ossie

    load_ossie(pack_id, version)
    load_domain_ontology(pack_id, version)
    load_canonical_model(pack_id, version)
    return pack


def list_released_packs() -> list[dict]:
    out = []
    for pack_id, version in sorted(RELEASED):
        pack = load_pack(pack_id, version)
        out.append(
            {
                "id": pack["id"],
                "version": pack["version"],
                "title": pack.get("title"),
                "description": pack.get("description"),
                "metrics": pack.get("metrics") or [],
                "reports": pack.get("reports") or [],
            }
        )
    return out


def list_models(pack_id: str, version: str = "1.0.0") -> list[dict]:
    models_root = pack_dir(pack_id, version) / "models"
    if not models_root.exists():
        return []
    items = []
    for path in sorted(models_root.rglob("*.sql")):
        rel = path.relative_to(pack_dir(pack_id, version)).as_posix()
        items.append({"path": rel, "name": path.stem, "kind": path.parent.name})
    return items


def read_model(pack_id: str, model_path: str, version: str = "1.0.0") -> str:
    root = pack_dir(pack_id, version).resolve()
    target = (root / model_path).resolve()
    if root not in target.parents and target != root:
        raise ValueError("invalid model path")
    if target.suffix != ".sql" or not target.exists():
        raise FileNotFoundError(model_path)
    return target.read_text(encoding="utf-8")


def released_models(pack_id: str = "saas_revenue", version: str = "1.0.0") -> dict[str, str]:
    return {item["path"]: read_model(pack_id, item["path"], version) for item in list_models(pack_id, version)}


def validate_sql(sql: str) -> dict:
    stripped = COMMENT_SQL.sub("", sql).strip().rstrip(";")
    if not stripped:
        return {"ok": False, "reason": "empty"}
    if ";" in stripped:
        return {"ok": False, "reason": "multiple_statements"}
    head = stripped.split(None, 1)[0].lower()
    if head not in {"select", "with"}:
        return {"ok": False, "reason": "select_only"}
    if FORBIDDEN_SQL.search(stripped):
        return {"ok": False, "reason": "forbidden_keyword"}
    lowered = stripped.lower()
    if "g_" in lowered and "__" in lowered:
        return {"ok": False, "reason": "tenant_schema_forbidden"}
    return {"ok": True}


def validate_pack_draft(pack_yaml: str, models: dict[str, str]) -> dict:
    errors = []
    try:
        parsed = yaml.safe_load(pack_yaml)
    except yaml.YAMLError as exc:
        return {"ok": False, "errors": [{"field": "pack_yaml", "reason": str(exc)}]}
    if not isinstance(parsed, dict) or not parsed.get("id"):
        errors.append({"field": "pack_yaml", "reason": "id required"})
    for path, sql in (models or {}).items():
        if ".." in path or not path.endswith(".sql"):
            errors.append({"field": path, "reason": "invalid path"})
            continue
        check = validate_sql(sql)
        if not check["ok"]:
            errors.append({"field": path, "reason": check["reason"]})
    return {"ok": not errors, "errors": errors, "pack": parsed if isinstance(parsed, dict) else None}


def propose_pack(description: str) -> dict:
    text = description.lower()
    pack = load_pack()
    reasons = []
    if any(token in text for token in ("mrr", "arr", "saas", "subscription", "abonnement", "revenu")):
        reasons.append("revenue vocabulary")
    if any(token in text for token in ("stripe", "invoice", "facture")):
        reasons.append("stripe mentioned")
    if any(token in text for token in ("postgres", "csv", "table", "base")):
        reasons.append("tabular source mentioned")
    models = released_models()
    return {
        "pack_id": pack["id"],
        "version": pack["version"],
        "confidence": 0.9 if reasons else 0.4,
        "reasons": reasons or ["default released pack"],
        "pack_yaml": (pack_dir(pack["id"], pack["version"]) / "pack.yaml").read_text(encoding="utf-8"),
        "models": models,
        "bindings_hint": {
            "subscription_month": "map account_id, month, is_active, seats, unit_price_cents, billing_interval, currency",
            "account": "optional accounts table",
            "plan": "optional plans table",
        },
        "note": "Proposal only. No metric value is computed here.",
    }
