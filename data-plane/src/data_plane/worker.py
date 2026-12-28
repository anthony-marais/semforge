"""Run worker."""

from __future__ import annotations

import time
import traceback

from data_plane.core import connect, emit_event, jsonb, new_id, utcnow
from data_plane.engine import build_gold, extract_stream, log_run, refresh_build_target


def process_run(run_id: str) -> None:
    with connect() as conn:
        run = conn.execute(
            "SELECT * FROM plane.runs WHERE run_id=%s FOR UPDATE",
            (run_id,),
        ).fetchone()
        if not run or run["status"] not in {"queued", "running"}:
            return
        heartbeat = run.get("heartbeat_at")
        if run["status"] == "running" and heartbeat is not None:
            age = (utcnow() - heartbeat).total_seconds()
            if age < 30:
                return
        conn.execute(
            "UPDATE plane.runs SET status='running', started_at=coalesce(started_at, now()), attempts=attempts+1, heartbeat_at=now() WHERE run_id=%s",
            (run_id,),
        )
        log_run(conn, run_id, "started", {"kind": run["kind"]})
    try:
        if run["kind"] == "load":
            _load(run)
        elif run["kind"] == "build":
            _build(run)
        with connect() as conn:
            conn.execute(
                "UPDATE plane.runs SET status='succeeded', finished_at=now() WHERE run_id=%s",
                (run_id,),
            )
            log_run(conn, run_id, "succeeded")
            emit_event(run["tenant_id"], "run.succeeded", {"run_id": run_id, "kind": run["kind"]})
    except Exception as exc:
        with connect() as conn:
            conn.execute(
                "UPDATE plane.runs SET status='failed', error_code=%s, error_detail=%s, finished_at=now() WHERE run_id=%s",
                (getattr(exc, "code", "INTERNAL"), str(exc), run_id),
            )
            log_run(conn, run_id, "failed", {"error": str(exc), "trace": traceback.format_exc()[-500:]})
            emit_event(run["tenant_id"], "run.failed", {"run_id": run_id, "kind": run["kind"]})
        raise


def _load(run: dict) -> None:
    with connect() as conn:
        connection = conn.execute(
            "SELECT * FROM plane.connections WHERE connection_id=%s AND tenant_id=%s",
            (run["connection_id"], run["tenant_id"]),
        ).fetchone()
        streams = conn.execute(
            "SELECT * FROM plane.streams WHERE connection_id=%s AND selected=true",
            (run["connection_id"],),
        ).fetchall()
        if not streams:
            streams = conn.execute("SELECT * FROM plane.streams WHERE connection_id=%s", (run["connection_id"],)).fetchall()
    for stream in streams:
        landed = extract_stream(run["tenant_id"], connection, stream, str(run["run_id"]))
        with connect() as conn:
            conn.execute(
                """
                INSERT INTO plane.extracts(extract_id, tenant_id, connection_id, stream, run_id, extracted_at, status, row_count, byte_count, schema_hash, manifest_key)
                VALUES (%s,%s,%s,%s,%s, now(), 'landed', %s,%s,%s,%s)
                """,
                (
                    landed["extract_id"],
                    run["tenant_id"],
                    run["connection_id"],
                    landed["stream"],
                    run["run_id"],
                    landed["row_count"],
                    landed["byte_count"],
                    landed["schema_hash"],
                    landed["manifest_key"],
                ),
            )
            log_run(conn, str(run["run_id"]), "landed", {"stream": landed["stream"], "rows": landed["row_count"]})
    if connection and connection.get("connector") == "documents":
        from data_plane.rag import index_tenant_documents

        with connect() as conn:
            index_tenant_documents(conn, run["tenant_id"])


def _build(run: dict) -> None:
    with connect() as conn:
        build_gold(conn, run["tenant_id"], run["domain"], str(run["run_id"]), run["target"] or "draft")
        log_run(conn, str(run["run_id"]), "built", {"domain": run["domain"], "target": run["target"]})


def enqueue_due_schedules() -> None:
    with connect() as conn:
        due = conn.execute(
            """
            SELECT tenant_id, domain, cadence FROM plane.schedules
            WHERE cadence <> 'manual' AND (next_due_at IS NULL OR next_due_at <= now())
            """
        ).fetchall()
        for row in due:
            target = refresh_build_target(conn, row["tenant_id"], row["domain"])
            conn.execute(
                """
                INSERT INTO plane.runs(run_id, tenant_id, kind, domain, target, payload, status, requested_by)
                VALUES (%s,%s,'build',%s,%s,%s,'queued','scheduler')
                """,
                (
                    new_id(),
                    row["tenant_id"],
                    row["domain"],
                    target,
                    jsonb({"domain": row["domain"], "target": target, "signed_rebuild": target == "live"}),
                ),
            )
            interval = "1 day" if row["cadence"] == "daily" else "7 days" if row["cadence"] == "weekly" else "1 hour"
            conn.execute(
                f"UPDATE plane.schedules SET next_due_at = now() + interval '{interval}' WHERE tenant_id=%s AND domain=%s",
                (row["tenant_id"], row["domain"]),
            )


def loop() -> None:
    worker_id = new_id()
    while True:
        enqueue_due_schedules()
        run_id = None
        with connect() as conn:
            row = conn.execute(
                """
                SELECT run_id FROM plane.runs
                WHERE status='queued' AND next_attempt_at <= now()
                ORDER BY created_at
                LIMIT 1
                FOR UPDATE SKIP LOCKED
                """
            ).fetchone()
            if row:
                run_id = str(row["run_id"])
                conn.execute(
                    "UPDATE plane.runs SET worker_id=%s WHERE run_id=%s AND status='queued'",
                    (worker_id, run_id),
                )
        if run_id:
            try:
                process_run(run_id)
            except Exception:
                pass
        else:
            time.sleep(1)


if __name__ == "__main__":
    loop()
