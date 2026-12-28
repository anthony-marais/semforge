"""Disposable dbt + DuckDB project that builds a candidate Gold from Bronze parquet."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

import duckdb
import pyarrow as pa
import pyarrow.parquet as pq

from data_plane.core import storage
from data_plane.packs import released_models, validate_sql


def _parquet_path(manifest_key: str) -> str:
    manifest = json.loads(storage.get_bytes(manifest_key))
    return str(storage.local_path(manifest["files"][0]))


def _empty_parquet(path: Path, columns: dict[str, pa.DataType]) -> None:
    table = pa.table({name: pa.array([], type=dtype) for name, dtype in columns.items()})
    pq.write_table(table, path)


def month_totals(facts: list[dict]) -> dict[str, str]:
    totals: dict[str, Decimal] = {}
    for fact in facts:
        month = str(fact["month"])[:7]
        totals[month] = totals.get(month, Decimal(0)) + Decimal(str(fact["mrr_eur"]))
    return {
        month: str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
        for month, value in totals.items()
    }


def run_dbt_gold(
    *,
    pack_version: str,
    sql_map: dict[str, str],
    subscription_manifest: str,
    account_manifest: str | None,
    plan_manifest: str | None,
    params: dict,
    annual_billed_months: int,
) -> dict:
    work = Path(tempfile.mkdtemp(prefix="semforge-dbt-"))
    try:
        models_dir = work / "models"
        for rel, sql in sql_map.items():
            check = validate_sql(sql)
            if not check["ok"]:
                return {"ok": False, "reason": f"{rel}:{check['reason']}"}
            dest = models_dir / rel.replace("models/", "", 1)
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(sql, encoding="utf-8")
        bronze = work / "bronze"
        bronze.mkdir()
        sub_path = _parquet_path(subscription_manifest)
        account_path = bronze / "account.parquet"
        plan_path = bronze / "plan.parquet"
        if account_manifest:
            shutil.copy(_parquet_path(account_manifest), account_path)
        else:
            _empty_parquet(
                account_path,
                {"id": pa.string(), "name": pa.string(), "plan_id": pa.string()},
            )
        if plan_manifest:
            shutil.copy(_parquet_path(plan_manifest), plan_path)
        else:
            _empty_parquet(plan_path, {"id": pa.string(), "name": pa.string()})
        (work / "dbt_project.yml").write_text(
            "name: semforge\nversion: '1.0.0'\nprofile: semforge\nmodel-paths: ['models']\n",
            encoding="utf-8",
        )
        (models_dir / "sources.yml").write_text(
            "\n".join(
                [
                    "version: 2",
                    "sources:",
                    "  - name: bronze",
                    "    tables:",
                    "      - name: subscription_month",
                    "        meta:",
                    f"          external_location: '{sub_path}'",
                    "      - name: account",
                    "        meta:",
                    f"          external_location: '{account_path}'",
                    "      - name: plan",
                    "        meta:",
                    f"          external_location: '{plan_path}'",
                    "",
                ]
            ),
            encoding="utf-8",
        )
        rates = (params.get("currency_conversion") or {}).get("rates") or {}
        usd_rate = str(rates.get("USD") or rates.get("usd") or "0.92")
        (work / "profiles.yml").write_text(
            "\n".join(
                [
                    "semforge:",
                    "  target: duck",
                    "  outputs:",
                    "    duck:",
                    "      type: duckdb",
                    f"      path: '{work / 'gold.duckdb'}'",
                    "      schema: main",
                    "      threads: 1",
                    "",
                ]
            ),
            encoding="utf-8",
        )
        vars_payload = {
            "annual_normalization": params.get("annual_normalization") or "divide_by_12",
            "discount": params.get("discount") or "deduct_while_active",
            "trial": params.get("trial") or "exclude_until_paid",
            "paused": params.get("paused") or "exclude",
            "unpaid": params.get("unpaid") or "include_until_cancel",
            "annual_billed_months": int(annual_billed_months),
            "usd_rate": usd_rate,
        }
        env = os.environ.copy()
        env["DBT_SEND_ANONYMOUS_USAGE_STATS"] = "0"
        proc = subprocess.run(
            [
                "dbt",
                "run",
                "--project-dir",
                str(work),
                "--profiles-dir",
                str(work),
                "--vars",
                json.dumps(vars_payload),
            ],
            capture_output=True,
            text=True,
            env=env,
            timeout=120,
            check=False,
        )
        if proc.returncode != 0:
            return {
                "ok": False,
                "reason": (proc.stdout or proc.stderr)[-4000:],
                "log": proc.stdout[-2000:],
            }
        compiled: dict[str, str] = {}
        compiled_root = work / "target" / "compiled" / "semforge" / "models"
        if compiled_root.exists():
            for path in compiled_root.rglob("*.sql"):
                compiled[path.stem] = path.read_text(encoding="utf-8")
        con = duckdb.connect(str(work / "gold.duckdb"), read_only=True)

        def rows(sql: str) -> list[dict]:
            result = con.execute(sql)
            cols = [item[0] for item in result.description]
            return [dict(zip(cols, row, strict=True)) for row in result.fetchall()]

        facts = rows("SELECT * FROM fact_mrr_month")
        dim_account = rows("SELECT * FROM dim_account")
        dim_month = rows("SELECT * FROM dim_month")
        tables = {
            row[0]
            for row in con.execute(
                "SELECT table_name FROM information_schema.tables WHERE table_schema='main'"
            ).fetchall()
        }
        movements = rows("SELECT * FROM fact_mrr_movement") if "fact_mrr_movement" in tables else []
        retention = rows("SELECT * FROM fact_retention_month") if "fact_retention_month" in tables else []
        silver = {}
        for name in sorted(tables):
            if name.startswith("stg_") or name.startswith("int_"):
                preview = rows(f"SELECT * FROM {name} LIMIT 20")
                counted = con.execute(f"SELECT count(*) FROM {name}").fetchone()[0]
                silver[name] = {
                    "row_count": int(counted),
                    "columns": list(preview[0].keys()) if preview else [],
                    "preview": preview,
                }
        con.close()
        normalized = []
        for row in facts:
            month = row["month"]
            month_text = month.isoformat()[:10] if hasattr(month, "isoformat") else str(month)[:10]
            normalized.append(
                {
                    "account_id": str(row["account_id"]),
                    "month": month_text,
                    "plan": str(row.get("plan") or "unknown"),
                    "currency": str(row.get("currency") or "eur"),
                    "status_reason": str(row.get("status_reason") or "counted"),
                    "list_mrr_eur": Decimal(str(row.get("list_mrr_eur") or 0)),
                    "mrr_eur": Decimal(str(row.get("mrr_eur") or 0)),
                    "is_paying": bool(row.get("is_paying")),
                }
            )
        def _month(value):
            return value.isoformat()[:10] if hasattr(value, "isoformat") else str(value)[:10]

        normalized_movements = []
        for row in movements:
            if not row.get("movement_type"):
                continue
            normalized_movements.append(
                {
                    "account_id": str(row["account_id"]),
                    "month": _month(row["month"]),
                    "movement_type": str(row["movement_type"]),
                    "amount_eur": Decimal(str(row.get("amount_eur") or 0)),
                    "signed_eur": Decimal(str(row.get("signed_eur") or 0)),
                }
            )
        normalized_retention = []
        for row in retention:
            normalized_retention.append(
                {
                    "month": _month(row["month"]),
                    "starting_mrr": Decimal(str(row.get("starting_mrr") or 0)),
                    "ending_mrr": Decimal(str(row.get("ending_mrr") or 0)),
                    "mrr_new": Decimal(str(row.get("mrr_new") or 0)),
                    "mrr_reactivation": Decimal(str(row.get("mrr_reactivation") or 0)),
                    "mrr_expansion": Decimal(str(row.get("mrr_expansion") or 0)),
                    "mrr_contraction": Decimal(str(row.get("mrr_contraction") or 0)),
                    "mrr_churn": Decimal(str(row.get("mrr_churn") or 0)),
                    "logo_churn_rate": Decimal(str(row.get("logo_churn_rate") or 0)),
                    "nrr": Decimal(str(row.get("nrr") or 0)),
                    "grr": Decimal(str(row.get("grr") or 0)),
                }
            )
        silver_json = {}
        for name, spec in silver.items():
            silver_json[name] = {
                "row_count": spec["row_count"],
                "columns": spec["columns"],
                "preview": [
                    {
                        key: (
                            value.isoformat()
                            if hasattr(value, "isoformat")
                            else (str(value) if isinstance(value, Decimal) else value)
                        )
                        for key, value in row.items()
                    }
                    for row in spec["preview"]
                ],
            }
        return {
            "ok": True,
            "facts": normalized,
            "dim_account": dim_account,
            "dim_month": dim_month,
            "movements": normalized_movements,
            "retention": normalized_retention,
            "silver": silver_json,
            "compiled": compiled,
            "pack_version": pack_version,
            "months": month_totals(normalized),
        }
    except Exception as exc:
        return {"ok": False, "reason": str(exc)}
    finally:
        shutil.rmtree(work, ignore_errors=True)


def released_sql(pack_version: str) -> dict[str, str]:
    return released_models("saas_revenue", pack_version)


def run_dbt_generic(
    *,
    sql_map: dict[str, str],
    bronze_sources: dict[str, str],
    gold_tables: list[str],
) -> dict:
    work = Path(tempfile.mkdtemp(prefix="semforge-dbt-tenant-"))
    try:
        models_dir = work / "models"
        for rel, sql in sql_map.items():
            check = validate_sql(sql.replace("{{", "").replace("}}", ""))
            if not check["ok"] and any(
                token in sql.lower() for token in ("insert", "update", "delete", "drop", "alter")
            ):
                return {"ok": False, "reason": f"{rel}:{check['reason']}"}
            dest = models_dir / rel.replace("models/", "", 1)
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(sql, encoding="utf-8")
        (work / "dbt_project.yml").write_text(
            "name: semforge\nversion: '1.0.0'\nprofile: semforge\nmodel-paths: ['models']\n",
            encoding="utf-8",
        )
        source_lines = ["version: 2", "sources:", "  - name: bronze", "    tables:"]
        for name, manifest in bronze_sources.items():
            source_lines.extend(
                [
                    f"      - name: {name}",
                    "        meta:",
                    f"          external_location: '{_parquet_path(manifest)}'",
                ]
            )
        source_lines.append("")
        (models_dir / "sources.yml").write_text("\n".join(source_lines), encoding="utf-8")
        (work / "profiles.yml").write_text(
            "\n".join(
                [
                    "semforge:",
                    "  target: duck",
                    "  outputs:",
                    "    duck:",
                    "      type: duckdb",
                    f"      path: '{work / 'gold.duckdb'}'",
                    "      schema: main",
                    "      threads: 1",
                    "",
                ]
            ),
            encoding="utf-8",
        )
        env = os.environ.copy()
        env["DBT_SEND_ANONYMOUS_USAGE_STATS"] = "0"
        proc = subprocess.run(
            ["dbt", "run", "--project-dir", str(work), "--profiles-dir", str(work)],
            capture_output=True,
            text=True,
            env=env,
            timeout=120,
            check=False,
        )
        if proc.returncode != 0:
            return {"ok": False, "reason": (proc.stdout or proc.stderr)[-4000:]}
        compiled = {}
        compiled_root = work / "target" / "compiled" / "semforge" / "models"
        if compiled_root.exists():
            for path in compiled_root.rglob("*.sql"):
                compiled[path.stem] = path.read_text(encoding="utf-8")
        con = duckdb.connect(str(work / "gold.duckdb"), read_only=True)
        tables: dict[str, dict] = {}
        for table in gold_tables:
            result = con.execute(f"SELECT * FROM {table}")
            cols = [item[0] for item in result.description]
            types = [str(item[1]) for item in result.description]
            rows = []
            for row in result.fetchall():
                item = dict(zip(cols, row, strict=True))
                rows.append(
                    {
                        key: (value.isoformat() if hasattr(value, "isoformat") else value)
                        for key, value in item.items()
                    }
                )
            tables[table] = {"columns": cols, "types": types, "rows": rows}
        silver = {}
        for rel in sql_map:
            stem = rel.rsplit("/", 1)[-1].removesuffix(".sql")
            if not stem.startswith("stg_"):
                continue
            preview = con.execute(f"SELECT * FROM {stem} LIMIT 20")
            preview_cols = [item[0] for item in preview.description]
            preview_rows = [dict(zip(preview_cols, row, strict=True)) for row in preview.fetchall()]
            counted = con.execute(f"SELECT count(*) FROM {stem}").fetchone()[0]
            silver[stem] = {
                "row_count": int(counted),
                "columns": preview_cols,
                "preview": [
                    {key: (value.isoformat() if hasattr(value, "isoformat") else value) for key, value in row.items()}
                    for row in preview_rows
                ],
            }
        con.close()
        return {"ok": True, "tables": tables, "compiled": compiled, "silver": silver}
    except Exception as exc:
        return {"ok": False, "reason": str(exc)}
    finally:
        shutil.rmtree(work, ignore_errors=True)


def run_dbt_events(*, sql_map: dict[str, str], events_manifest: str) -> dict:
    work = Path(tempfile.mkdtemp(prefix="semforge-dbt-ops-"))
    try:
        models_dir = work / "models"
        for rel, sql in sql_map.items():
            check = validate_sql(sql)
            if not check["ok"]:
                return {"ok": False, "reason": f"{rel}:{check['reason']}"}
            dest = models_dir / rel.replace("models/", "", 1)
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(sql, encoding="utf-8")
        (work / "dbt_project.yml").write_text(
            "name: semforge\nversion: '1.0.0'\nprofile: semforge\nmodel-paths: ['models']\n",
            encoding="utf-8",
        )
        events_path = _parquet_path(events_manifest)
        (models_dir / "sources.yml").write_text(
            "\n".join(
                [
                    "version: 2",
                    "sources:",
                    "  - name: bronze",
                    "    tables:",
                    "      - name: events",
                    "        meta:",
                    f"          external_location: '{events_path}'",
                    "",
                ]
            ),
            encoding="utf-8",
        )
        (work / "profiles.yml").write_text(
            "\n".join(
                [
                    "semforge:",
                    "  target: duck",
                    "  outputs:",
                    "    duck:",
                    "      type: duckdb",
                    f"      path: '{work / 'gold.duckdb'}'",
                    "      schema: main",
                    "      threads: 1",
                    "",
                ]
            ),
            encoding="utf-8",
        )
        env = os.environ.copy()
        env["DBT_SEND_ANONYMOUS_USAGE_STATS"] = "0"
        proc = subprocess.run(
            ["dbt", "run", "--project-dir", str(work), "--profiles-dir", str(work)],
            capture_output=True,
            text=True,
            env=env,
            timeout=120,
            check=False,
        )
        if proc.returncode != 0:
            return {"ok": False, "reason": (proc.stdout or proc.stderr)[-4000:]}
        compiled = {}
        compiled_root = work / "target" / "compiled" / "semforge" / "models"
        if compiled_root.exists():
            for path in compiled_root.rglob("*.sql"):
                compiled[path.stem] = path.read_text(encoding="utf-8")
        con = duckdb.connect(str(work / "gold.duckdb"), read_only=True)
        result = con.execute("SELECT * FROM fact_event_month")
        cols = [item[0] for item in result.description]
        facts = []
        for row in result.fetchall():
            item = dict(zip(cols, row, strict=True))
            month = item["month"]
            facts.append(
                {
                    "month": month.isoformat()[:10] if hasattr(month, "isoformat") else str(month)[:10],
                    "event_count": int(item["event_count"]),
                }
            )
        silver = {}
        preview = con.execute("SELECT * FROM stg_events LIMIT 20")
        preview_cols = [item[0] for item in preview.description]
        preview_rows = [dict(zip(preview_cols, row, strict=True)) for row in preview.fetchall()]
        counted = con.execute("SELECT count(*) FROM stg_events").fetchone()[0]
        silver["stg_events"] = {
            "row_count": int(counted),
            "columns": preview_cols,
            "preview": [
                {key: (value.isoformat() if hasattr(value, "isoformat") else value) for key, value in row.items()}
                for row in preview_rows
            ],
        }
        con.close()
        return {"ok": True, "facts": facts, "compiled": compiled, "silver": silver}
    except Exception as exc:
        return {"ok": False, "reason": str(exc)}
    finally:
        shutil.rmtree(work, ignore_errors=True)
