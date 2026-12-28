"""Load and validate the Ossie subset used by signed packs."""

from __future__ import annotations

import json
import re
from pathlib import Path

import yaml

from data_plane.core import PlaneError, canonical_hash
from data_plane.packs import pack_dir

METRIC_NAME = re.compile(r"^[a-z][a-z0-9_]{1,40}$")
FORBIDDEN_SQL = re.compile(
    r"\b(select|with|join|union|window|over|insert|update|delete|drop|alter|create|;|--|/\*)\b",
    re.IGNORECASE,
)
REQUIRED_EXT = ("format", "unit", "time_dimension", "time_aggregation", "dimensions")


def ossie_path(pack_id: str, version: str) -> Path:
    return pack_dir(pack_id, version) / "metrics" / f"{pack_id}.ossie.yaml"


def load_ossie(pack_id: str, version: str) -> dict:
    path = ossie_path(pack_id, version)
    if not path.exists():
        raise PlaneError("VALIDATION_FAILED", f"ossie missing for {pack_id} {version}")
    model = yaml.safe_load(path.read_text(encoding="utf-8"))
    validate_ossie(model, pack_id)
    return model


def ossie_hash(pack_id: str, version: str) -> str:
    return canonical_hash(load_ossie(pack_id, version))


def metric_map(model: dict) -> dict[str, dict]:
    out = {}
    for metric in model.get("metrics") or []:
        ext = _semforge_ext(metric)
        label = ext.get("label") or {}
        out[metric["name"]] = {
            "name": metric["name"],
            "description": metric.get("description"),
            "label": label.get("fr") or label.get("en") or metric["name"],
            "unit": ext.get("unit"),
            "format": ext.get("format"),
            "time_aggregation": ext.get("time_aggregation"),
            "time_dimension": ext.get("time_dimension"),
            "dimensions": list(ext.get("dimensions") or []),
            "synonyms": ((metric.get("ai_context") or {}).get("synonyms") or []),
            "expression": ((metric.get("expression") or {}).get("sql")),
            "dataset": ext.get("dataset"),
        }
    return out


def validate_ossie(model: dict, pack_id: str) -> None:
    if not isinstance(model, dict):
        raise PlaneError("VALIDATION_FAILED", "ossie must be a mapping")
    if model.get("name") != pack_id:
        raise PlaneError("VALIDATION_FAILED", "ossie name must equal pack id")
    datasets = model.get("datasets") or []
    if not datasets:
        raise PlaneError("VALIDATION_FAILED", "ossie datasets required")
    names = set()
    for metric in model.get("metrics") or []:
        name = metric.get("name") or ""
        if not METRIC_NAME.match(name):
            raise PlaneError("VALIDATION_FAILED", f"bad metric name {name}")
        if name in names:
            raise PlaneError("VALIDATION_FAILED", f"duplicate metric {name}")
        names.add(name)
        expression = metric.get("expression") or {}
        if expression.get("dialect") != "ANSI_SQL":
            raise PlaneError("VALIDATION_FAILED", f"{name} needs ANSI_SQL")
        sql = str(expression.get("sql") or "")
        if FORBIDDEN_SQL.search(sql):
            raise PlaneError("VALIDATION_FAILED", f"{name} expression out of perimeter")
        ext = _semforge_ext(metric)
        missing = [key for key in REQUIRED_EXT if key not in ext]
        if missing:
            raise PlaneError("VALIDATION_FAILED", f"{name} missing {missing}")
        if ext.get("format") == "currency" and not ext.get("currency"):
            raise PlaneError("VALIDATION_FAILED", f"{name} currency required")


def _semforge_ext(metric: dict) -> dict:
    for item in metric.get("custom_extensions") or []:
        if item.get("vendor_name") == "Semforge":
            data = item.get("data") or "{}"
            return json.loads(data) if isinstance(data, str) else dict(data)
    raise PlaneError("VALIDATION_FAILED", f"{metric.get('name')} missing Semforge extension")
