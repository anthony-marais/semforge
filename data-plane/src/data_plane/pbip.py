"""Compile a signed Ossie model into a Power BI PBIP archive."""

from __future__ import annotations

import io
import json
import os
import re
import zipfile

from data_plane.core import PlaneError
from data_plane.ossie import metric_map

SUM_RE = re.compile(r"^SUM\(([a-z][a-z0-9_]*)\)$", re.IGNORECASE)
SUM_SCALE_RE = re.compile(r"^SUM\(([a-z][a-z0-9_]*)\)\s*\*\s*(\d+)$", re.IGNORECASE)
COUNT_STAR_RE = re.compile(r"^COUNT\(\*\)$", re.IGNORECASE)
COUNT_DISTINCT_CASE_RE = re.compile(
    r"^COUNT\(DISTINCT CASE WHEN ([a-z][a-z0-9_]*) > 0 THEN ([a-z][a-z0-9_]*) END\)$",
    re.IGNORECASE,
)
COLUMN_RE = re.compile(r"^[a-z][a-z0-9_]*$", re.IGNORECASE)
SECRET_RE = re.compile(r"(://|password|pwd=)", re.IGNORECASE)
AMOUNT_RE = re.compile(r"\b\d{4,}\.\d{2}\b")


def bi_settings() -> dict[str, str | int]:
    return {
        "host": os.environ.get("BI_PUBLIC_HOST", "localhost"),
        "port": int(os.environ.get("BI_PUBLIC_PORT", "5432")),
        "database": os.environ.get("BI_DATABASE", "plane"),
    }


def translate_dax(sql: str, table: str) -> str | None:
    expression = " ".join((sql or "").split())
    matched = SUM_RE.match(expression)
    if matched:
        return f"SUM({table}[{matched.group(1)}])"
    matched = SUM_SCALE_RE.match(expression)
    if matched:
        return f"SUM({table}[{matched.group(1)}]) * {matched.group(2)}"
    if COUNT_STAR_RE.match(expression):
        return f"COUNTROWS({table})"
    matched = COUNT_DISTINCT_CASE_RE.match(expression)
    if matched:
        return (
            f"CALCULATE(DISTINCTCOUNT({table}[{matched.group(2)}]), "
            f"{table}[{matched.group(1)}] > 0)"
        )
    if COLUMN_RE.match(expression):
        return f"MAX({table}[{expression}])"
    return None


def _table_for_metric(metric: dict) -> str:
    time_dimension = str(metric.get("time_dimension") or "")
    if "." in time_dimension:
        return time_dimension.split(".", 1)[0]
    return "fact"


def _wrap_last(dax: str, table: str, time_aggregation: str | None) -> str:
    if time_aggregation != "last":
        return dax
    return (
        f"VAR last_month = MAX({table}[month]) "
        f"RETURN CALCULATE({dax}, {table}[month] = last_month)"
    )


def compile_pbip(tenant: str, domain: str, model: dict, signed_version: int | str) -> bytes:
    catalog = metric_map(model)
    settings = bi_settings()
    omitted: list[str] = []
    measures: list[str] = []
    for name, metric in catalog.items():
        table = _table_for_metric(metric)
        dax = translate_dax(str(metric.get("expression") or ""), table)
        if not dax:
            omitted.append(name)
            continue
        wrapped = _wrap_last(dax, table, metric.get("time_aggregation"))
        label = metric.get("label") or name
        measures.append(
            f"\tmeasure '{label}' = {wrapped}\n"
            f"\t\tdisplayFolder: signed\n"
            f"\t\tannotation Semforge = {name}@{signed_version}\n"
        )

    schema = f"g_{tenant}__{domain}"
    dataset_blocks = []
    for dataset in model.get("datasets") or []:
        table = dataset.get("source") or dataset["name"]
        columns = []
        for field in dataset.get("fields") or []:
            columns.append(f"\tcolumn {field['name']}\n\t\tdataType: string\n")
        dataset_blocks.append(
            f"table {table}\n"
            + "".join(columns)
            + f"\tpartition {table} = m\n"
            + "\t\tmode: import\n"
            + "\t\tsource =\n"
            + f'\t\t\tPostgreSQL.Database("{settings["host"]}:{settings["port"]}", "{settings["database"]}"),\n'
            + f'\t\t\tschema = "{schema}", table = "{table}"\n'
        )

    relationship_blocks = []
    for rel in model.get("relationships") or []:
        from_cols = ", ".join(rel.get("from_columns") or [])
        to_cols = ", ".join(rel.get("to_columns") or [])
        relationship_blocks.append(
            f"relationship {rel['name']}\n"
            f"\tfromColumn: {rel['from']}.{from_cols}\n"
            f"\ttoColumn: {rel['to']}.{to_cols}\n"
        )

    model_tmdl = (
        f"model {domain}\n"
        f"\tculture: en-US\n"
        f"\tschema: {schema}\n\n"
        + "\n".join(dataset_blocks)
        + "\n"
        + "table Measures\n"
        + "".join(measures)
        + "\n"
        + "\n".join(relationship_blocks)
    )
    readme = (
        "Connect with the BI role. No amounts in this archive.\n"
        f"Host {settings['host']} port {settings['port']} database {settings['database']}.\n"
        f"Schema {schema}. User g_{tenant}_bi. The BI secret is issued separately.\n"
        f"Signed version {signed_version}.\n"
    )
    if omitted:
        readme += "Omitted metrics: " + ", ".join(omitted) + ".\n"

    files = {
        f"{domain}.pbip": json.dumps({"name": domain, "domain": domain}),
        f"{domain}.SemanticModel/definition/model.tmdl": model_tmdl,
        "README.txt": readme,
    }
    blob = io.BytesIO()
    with zipfile.ZipFile(blob, "w") as archive:
        for name, content in files.items():
            archive.writestr(name, content)
    payload = blob.getvalue()
    joined = "\n".join(files.values())
    if SECRET_RE.search(joined) or AMOUNT_RE.search(joined):
        raise PlaneError("VALIDATION_FAILED", "pbip contains a secret or amount")
    if "16536.41" in joined or "57448.41" in joined:
        raise PlaneError("VALIDATION_FAILED", "pbip contains a gold amount")
    return payload
