"""FastAPI plane-api."""

from __future__ import annotations

import json
from typing import Any

from fastapi import FastAPI, Header, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response

from data_plane.core import (
    Caller,
    PlaneError,
    assert_boot,
    authorize,
    connect,
    canonical_hash,
    content_hash,
    emit_event,
    encrypt_secret,
    jsonb,
    new_id,
    settings,
    storage,
    upload_token,
    utcnow,
    verify_jwt,
)
from data_plane.connectors import connector_ids, connectors
from data_plane.engine import (
    assistant_ask,
    compare_builds,
    discover,
    explain_metric,
    gold_preview,
    gold_schema_view,
    identity_pairs,
    decide_match,
    match_summary,
    matches_fingerprint,
    lineage_graph,
    list_catalog_metrics,
    list_signed_reports,
    model_sql_for,
    issue_bi_credentials,
    pbip_zip,
    report_definition,
    preview_source_rows,
    proposals,
    query_metric,
    reconcile_metric,
    stripe_gap_metric,
    schema_drift,
    test_connection,
)
from data_plane.packs import (
    propose_pack,
    validate_pack_draft,
)
from data_plane.worker import process_run

app = FastAPI(title="Semforge data plane", version=settings.version)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(PlaneError)
async def plane_error(_request: Request, exc: PlaneError) -> JSONResponse:
    return JSONResponse({"code": exc.code, "message": exc.message, "detail": exc.detail}, status_code=exc.status)


@app.on_event("startup")
def startup() -> None:
    assert_boot()


def caller_from(authorization: str | None, trace: str | None) -> Caller:
    if not authorization or not authorization.startswith("Bearer "):
        raise PlaneError("AUTH_INVALID_TOKEN", "missing token")
    claims = verify_jwt(authorization.split(" ", 1)[1])
    return Caller(
        tenant=claims["tenant"],
        sub=claims["sub"],
        role=claims["role"],
        act=claims.get("act"),
        trace_id=trace or new_id(),
    )


def require(caller: Caller, action: str) -> None:
    authorize(caller, action)
    with connect() as conn:
        tenant = conn.execute("SELECT * FROM plane.tenants WHERE tenant_id=%s", (caller.tenant,)).fetchone()
    if action != "tenant.open":
        if not tenant:
            raise PlaneError("TENANT_NOT_FOUND", "tenant not found")
        if tenant["status"] == "erased":
            raise PlaneError("TENANT_ERASED", "tenant erased")


@app.get("/healthz")
def healthz() -> dict:
    db_ok = False
    try:
        with connect() as conn:
            conn.execute("SELECT 1")
            db_ok = True
    except Exception:
        db_ok = False
    storage_ok = storage.ping()
    status = "ok" if db_ok and storage_ok else "degraded"
    return {
        "status": status,
        "version": settings.version,
        "placement": settings.placement,
        "site": settings.site,
        "db": db_ok,
        "storage": storage_ok,
    }


@app.post("/v1/tenant")
def open_tenant(authorization: str | None = Header(default=None), traceparent: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, traceparent)
    require(caller, "tenant.open")
    with connect() as conn:
        existing = conn.execute("SELECT * FROM plane.tenants WHERE tenant_id=%s", (caller.tenant,)).fetchone()
        if existing and existing["status"] != "erased":
            return {"tenant": caller.tenant, "status": existing["status"], "created_at": existing["created_at"].isoformat()}
        if existing and existing["status"] == "erased":
            conn.execute(
                "UPDATE plane.tenants SET status='active', erased_at=NULL, erased_by=NULL WHERE tenant_id=%s",
                (caller.tenant,),
            )
            conn.execute("SELECT plane.open_tenant_roles(%s)", (caller.tenant,))
            row = conn.execute("SELECT * FROM plane.tenants WHERE tenant_id=%s", (caller.tenant,)).fetchone()
            return {"tenant": caller.tenant, "status": row["status"], "created_at": row["created_at"].isoformat()}
        conn.execute(
            "INSERT INTO plane.tenants(tenant_id, status) VALUES (%s, 'active')",
            (caller.tenant,),
        )
        conn.execute("SELECT plane.open_tenant_roles(%s)", (caller.tenant,))
        row = conn.execute("SELECT * FROM plane.tenants WHERE tenant_id=%s", (caller.tenant,)).fetchone()
    return {"tenant": caller.tenant, "status": row["status"], "created_at": row["created_at"].isoformat()}


@app.get("/v1/tenant")
def read_tenant(authorization: str | None = Header(default=None), traceparent: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, traceparent)
    require(caller, "tenant.read")
    with connect() as conn:
        row = conn.execute("SELECT * FROM plane.tenants WHERE tenant_id=%s", (caller.tenant,)).fetchone()
    return {
        "tenant": caller.tenant,
        "status": row["status"],
        "created_at": row["created_at"].isoformat(),
        "placement": settings.placement,
        "site": settings.site,
        "plane_version": settings.version,
    }


@app.delete("/v1/tenant")
def erase_tenant(
    authorization: str | None = Header(default=None),
    x_confirm_tenant: str | None = Header(default=None),
    traceparent: str | None = Header(default=None),
) -> JSONResponse:
    caller = caller_from(authorization, traceparent)
    require(caller, "tenant.erase")
    if x_confirm_tenant != caller.tenant:
        raise PlaneError("VALIDATION_FAILED", "confirm tenant")
    with connect() as conn:
        conn.execute(
            "UPDATE plane.tenants SET status='erased', erased_at=now(), erased_by=%s WHERE tenant_id=%s",
            (caller.sub, caller.tenant),
        )
        from data_plane.engine import enter_runtime

        enter_runtime(conn)
        conn.execute("SELECT plane.drop_tenant_roles(%s)", (caller.tenant,))
        conn.execute("DELETE FROM plane.identity_pairs WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("DELETE FROM plane.match_pairs WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("DELETE FROM plane.schedules WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("DELETE FROM plane.activations WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("DELETE FROM plane.definitions WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("DELETE FROM plane.domain_models WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("DELETE FROM plane.gold_batches WHERE tenant_id=%s", (caller.tenant,))
        conn.execute(
            "DELETE FROM plane.streams WHERE connection_id IN (SELECT connection_id FROM plane.connections WHERE tenant_id=%s)",
            (caller.tenant,),
        )
        conn.execute("DELETE FROM plane.extracts WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("DELETE FROM plane.uploads WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("DELETE FROM plane.connections WHERE tenant_id=%s", (caller.tenant,))
        conn.execute("SELECT plane.drop_tenant_roles(%s)", (caller.tenant,))
        conn.execute(
            "UPDATE plane.tenants SET status='erased' WHERE tenant_id=%s",
            (caller.tenant,),
        )
    storage.delete_prefix(caller.tenant)
    return JSONResponse({"status": "erased"}, status_code=202)


@app.get("/v1/connectors")
def list_connectors(authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "catalog.read")
    return connectors()


@app.get("/v1/packs")
def list_packs(authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "catalog.read")
    return []


@app.post("/v1/packs/propose")
def propose_pack_from_text(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.write")
    return propose_pack(body.get("description") or "")


@app.get("/v1/packs/{pack_id}")
def get_pack(
    pack_id: str,
    version: str | None = Query(default=None),
    authorization: str | None = Header(default=None),
) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "catalog.read")
    from data_plane.tenant_domain import load_domain_model, tenant_pack_view

    with connect() as conn:
        tenant_model = load_domain_model(conn, caller.tenant, pack_id)
        if tenant_model:
            return tenant_pack_view(tenant_model)
    raise PlaneError("NOT_FOUND", "domain model not found")


@app.get("/v1/packs/{pack_id}/models/{model_path:path}")
def get_pack_model(
    pack_id: str,
    model_path: str,
    version: str | None = Query(default=None),
    authorization: str | None = Header(default=None),
) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "catalog.read")
    from data_plane.tenant_domain import load_domain_model

    with connect() as conn:
        tenant_model = load_domain_model(conn, caller.tenant, pack_id)
        if tenant_model:
            models = tenant_model.get("models") or {}
            sql = models.get(model_path) or models.get(f"models/{model_path}")
            if not sql:
                raise PlaneError("NOT_FOUND", "model not found")
            return {"path": model_path, "sql": sql}
    raise PlaneError("NOT_FOUND", "model not found")


def public_connection(row: dict) -> dict:
    return {
        "id": str(row["connection_id"]),
        "connector": row["connector"],
        "name": row["name"],
        "config": row["config"],
        "has_secret": bool(row.get("secret")),
        "last_test": row.get("last_test_code"),
        "last_test_at": row["last_test_at"].isoformat() if row.get("last_test_at") else None,
        "last_load_at": row["last_load_at"].isoformat() if row.get("last_load_at") else None,
        "selected_stream_count": int(row.get("selected_stream_count") or 0),
        "selected_streams": [],
    }


@app.get("/v1/connections")
def list_connections(authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "connection.read")
    with connect() as conn:
        rows = conn.execute(
            """
            SELECT c.*, (
                SELECT max(e.extracted_at) FROM plane.extracts e
                WHERE e.connection_id = c.connection_id AND e.status = 'landed'
            ) AS last_load_at, (
                SELECT count(*) FROM plane.streams s
                WHERE s.connection_id = c.connection_id AND s.selected
            ) AS selected_stream_count
            FROM plane.connections c
            WHERE c.tenant_id=%s
            """,
            (caller.tenant,),
        ).fetchall()
    return [public_connection(r) for r in rows]


@app.post("/v1/connections")
def create_connection(body: dict, authorization: str | None = Header(default=None)) -> JSONResponse:
    caller = caller_from(authorization, None)
    require(caller, "connection.write")
    connector = body.get("connector")
    if connector not in connector_ids():
        raise PlaneError("VALIDATION_FAILED", "unknown connector")
    connection_id = new_id()
    secret = encrypt_secret(body.get("secret") or {}) if body.get("secret") else None
    try:
        with connect() as conn:
            conn.execute(
                """
                INSERT INTO plane.connections(connection_id, tenant_id, connector, name, config, secret, secret_key_version, created_by)
                VALUES (%s,%s,%s,%s,%s,%s,1,%s)
                """,
                (connection_id, caller.tenant, body["connector"], body["name"], jsonb(body.get("config") or {}), secret, caller.sub),
            )
            row = conn.execute("SELECT * FROM plane.connections WHERE connection_id=%s", (connection_id,)).fetchone()
    except Exception as exc:
        if getattr(exc, "sqlstate", None) == "23505":
            raise PlaneError("VALIDATION_FAILED", "connection name already exists") from exc
        raise
    return JSONResponse(public_connection(row), status_code=201)


def get_connection(conn, tenant: str, connection_id: str) -> dict:
    row = conn.execute(
        "SELECT * FROM plane.connections WHERE tenant_id=%s AND connection_id=%s",
        (tenant, connection_id),
    ).fetchone()
    if not row:
        raise PlaneError("NOT_FOUND", "connection not found")
    return row


@app.get("/v1/connections/{connection_id}")
def read_connection(connection_id: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "connection.read")
    with connect() as conn:
        row = get_connection(conn, caller.tenant, connection_id)
        streams = conn.execute("SELECT * FROM plane.streams WHERE connection_id=%s", (connection_id,)).fetchall()
        loaded = conn.execute(
            """
            SELECT max(extracted_at) AS last_load_at FROM plane.extracts
            WHERE connection_id=%s AND status='landed'
            """,
            (connection_id,),
        ).fetchone()
    payload = public_connection(
        {
            **row,
            "last_load_at": (loaded or {}).get("last_load_at"),
            "selected_stream_count": sum(1 for stream in streams if stream.get("selected")),
        }
    )
    payload["streams"] = [
        {
            "stream": s["stream"],
            "selected": s["selected"],
            "mode": s["mode"],
            "sensitive_columns": s["sensitive_columns"],
            "columns": s["columns"],
            "primary_key": s.get("primary_key") or [],
            "foreign_keys": s.get("foreign_keys") or [],
        }
        for s in streams
    ]
    return payload


@app.patch("/v1/connections/{connection_id}")
def patch_connection(connection_id: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "connection.write")
    with connect() as conn:
        get_connection(conn, caller.tenant, connection_id)
        if body.get("name"):
            conn.execute("UPDATE plane.connections SET name=%s, updated_at=now() WHERE connection_id=%s", (body["name"], connection_id))
        if body.get("secret"):
            conn.execute(
                "UPDATE plane.connections SET secret=%s, updated_at=now() WHERE connection_id=%s",
                (encrypt_secret(body["secret"]), connection_id),
            )
        for stream in body.get("streams") or []:
            conn.execute(
                """
                UPDATE plane.streams SET selected=%s, mode=%s, cursor_column=%s, sensitive_columns=%s
                WHERE connection_id=%s AND stream=%s
                """,
                (
                    stream.get("selected", False),
                    stream.get("mode") or "full",
                    stream.get("cursor_column"),
                    stream.get("sensitive_columns") or [],
                    connection_id,
                    stream["stream"],
                ),
            )
    return read_connection(connection_id, authorization)


@app.delete("/v1/connections/{connection_id}")
def delete_connection(connection_id: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "connection.write")
    with connect() as conn:
        get_connection(conn, caller.tenant, connection_id)
        conn.execute(
            "DELETE FROM plane.extracts WHERE tenant_id=%s AND connection_id=%s",
            (caller.tenant, connection_id),
        )
        conn.execute(
            "DELETE FROM plane.connections WHERE tenant_id=%s AND connection_id=%s",
            (caller.tenant, connection_id),
        )
    return {"ok": True}


@app.post("/v1/connections/{connection_id}/test")
def test_conn(connection_id: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "connection.write")
    with connect() as conn:
        row = get_connection(conn, caller.tenant, connection_id)
        from data_plane.core import decrypt_secret

        secret = decrypt_secret(row["secret"]) if row.get("secret") else {}
        config = dict(row["config"] or {})
        config["tenant_id"] = caller.tenant
        result = test_connection(row["connector"], config, secret)
        conn.execute(
            "UPDATE plane.connections SET last_test_at=now(), last_test_code=%s WHERE connection_id=%s",
            ("ok" if result.get("ok") else result.get("code"), connection_id),
        )
    return result


@app.post("/v1/connections/{connection_id}/discover")
def discover_conn(connection_id: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "connection.write")
    with connect() as conn:
        row = get_connection(conn, caller.tenant, connection_id)
        from data_plane.core import decrypt_secret

        secret = decrypt_secret(row["secret"]) if row.get("secret") else {}
        config = dict(row["config"] or {})
        config["tenant_id"] = caller.tenant
        streams = discover(row["connector"], config, secret)
        for stream in streams:
            conn.execute(
                """
                INSERT INTO plane.streams(
                  connection_id, stream, selected, mode, sensitive_columns, columns,
                  primary_key, foreign_keys, discovered_at
                )
                VALUES (%s,%s,%s,'full',%s,%s,%s,%s, now())
                ON CONFLICT (connection_id, stream) DO UPDATE SET
                  columns=EXCLUDED.columns,
                  primary_key=EXCLUDED.primary_key,
                  foreign_keys=EXCLUDED.foreign_keys,
                  discovered_at=now()
                """,
                (
                    connection_id,
                    stream["stream"],
                    bool(stream.get("suggested_selected")),
                    [c["name"] for c in stream.get("columns") or [] if "email" in c["name"].lower() or "mail" in c["name"].lower()],
                    jsonb(stream["columns"]),
                    jsonb(stream.get("primary_key") or []),
                    jsonb(stream.get("foreign_keys") or []),
                ),
            )
    return {"streams": streams}


@app.get("/v1/connections/{connection_id}/streams/{stream}/preview")
def preview(connection_id: str, stream: str, limit: int = 50, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "connection.read")
    from data_plane.engine import latest_extract, try_read_parquet_rows

    with connect() as conn:
        extract = latest_extract(conn, caller.tenant, connection_id, stream)
        if extract:
            rows = try_read_parquet_rows(extract["manifest_key"])
            if rows is not None:
                rows = rows[: min(max(limit, 1), 50)]
                columns = list(rows[0].keys()) if rows else []
                return {"extract_id": str(extract["extract_id"]), "extracted_at": extract["extracted_at"].isoformat(), "columns": columns, "rows": rows, "hashed": True}
        row = get_connection(conn, caller.tenant, connection_id)
        stream_row = conn.execute(
            "SELECT * FROM plane.streams WHERE connection_id=%s AND stream=%s",
            (connection_id, stream),
        ).fetchone()
        sensitive = list((stream_row or {}).get("sensitive_columns") or [])
        if not sensitive:
            cols = (stream_row or {}).get("columns") or []
            sensitive = [c["name"] for c in cols if "email" in c["name"].lower() or "mail" in c["name"].lower()]
        rows = preview_source_rows(row, stream, caller.tenant, sensitive, limit)
    columns = list(rows[0].keys()) if rows else []
    return {"extract_id": None, "extracted_at": None, "columns": columns, "rows": rows, "hashed": True}


@app.post("/v1/uploads")
def create_upload(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "connection.write")
    upload_id = new_id()
    with connect() as conn:
        conn.execute(
            "INSERT INTO plane.uploads(upload_id, tenant_id, filename, size_bytes, status) VALUES (%s,%s,%s,%s,'pending')",
            (upload_id, caller.tenant, body["filename"], body["size_bytes"]),
        )
    token = upload_token(caller.tenant, upload_id)
    return {
        "upload_id": upload_id,
        "put_url": f"/v1/uploads/{upload_id}?token={token}",
        "expires_at": utcnow().isoformat(),
    }


@app.put("/v1/uploads/{upload_id}")
async def put_upload(
    upload_id: str,
    request: Request,
    authorization: str | None = Header(default=None),
    token: str | None = Query(default=None),
) -> dict:
    data = await request.body()
    from data_plane.core import lake_key

    with connect() as conn:
        row = conn.execute("SELECT * FROM plane.uploads WHERE upload_id=%s", (upload_id,)).fetchone()
        if not row:
            raise PlaneError("NOT_FOUND", "upload not found")
        tenant = row["tenant_id"]
        if token:
            if token != upload_token(tenant, upload_id):
                raise PlaneError("AUTH_INVALID_TOKEN", "bad upload token")
        else:
            caller = caller_from(authorization, None)
            require(caller, "connection.write")
            if caller.tenant != tenant:
                raise PlaneError("NOT_FOUND", "upload not found")
        key = lake_key(tenant, "uploads", upload_id, row["filename"])
        storage.put_bytes(key, data, "text/csv")
        conn.execute("UPDATE plane.uploads SET status='received' WHERE upload_id=%s", (upload_id,))
    return {"status": "received"}


def enqueue(conn, caller: Caller, kind: str, payload: dict, connection_id=None, domain=None, target=None) -> dict:
    run_id = new_id()
    conn.execute(
        """
        INSERT INTO plane.runs(run_id, tenant_id, kind, connection_id, domain, target, payload, status, requested_by, trace_id)
        VALUES (%s,%s,%s,%s,%s,%s,%s,'queued',%s,%s)
        """,
        (run_id, caller.tenant, kind, connection_id, domain, target, jsonb(payload), caller.sub, caller.trace_id),
    )
    return {"id": run_id, "kind": kind, "status": "queued"}


@app.post("/v1/runs")
def create_run(body: dict, authorization: str | None = Header(default=None)) -> JSONResponse:
    caller = caller_from(authorization, None)
    require(caller, "run.write")
    kind = body.get("kind")
    with connect() as conn:
        if kind == "refresh":
            from data_plane.engine import refresh_build_target

            load_ids = []
            signed = conn.execute(
                "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
                (caller.tenant, body["domain"]),
            ).fetchone()
            draft = conn.execute(
                "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
                (caller.tenant, body["domain"]),
            ).fetchone()
            source = draft or signed
            if not source:
                raise PlaneError("NOT_FOUND", "definition missing")
            for binding in (source["bindings"] or {}).values():
                run = enqueue(conn, caller, "load", {"connection_id": binding["connection_id"]}, connection_id=binding["connection_id"])
                load_ids.append(run["id"])
            target = refresh_build_target(conn, caller.tenant, body["domain"])
            run = enqueue(
                conn,
                caller,
                "build",
                {"domain": body["domain"], "target": target, "signed_rebuild": target == "live"},
                domain=body["domain"],
                target=target,
            )
            runs = [{"id": i, "kind": "load", "status": "queued"} for i in load_ids] + [run]
        elif kind == "load":
            runs = [enqueue(conn, caller, "load", body, connection_id=body["connection_id"])]
        elif kind == "build":
            target = body.get("target") or "draft"
            if target == "live":
                raise PlaneError("VALIDATION_FAILED", "live publish requires signature")
            runs = [enqueue(conn, caller, "build", body, domain=body["domain"], target=target)]
        else:
            raise PlaneError("VALIDATION_FAILED", "bad run kind")
    for run in runs:
        process_run(run["id"])
        run["status"] = "succeeded"
    return JSONResponse({"runs": runs}, status_code=202)


@app.get("/v1/runs")
def list_runs(authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "run.read")
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM plane.runs WHERE tenant_id=%s ORDER BY created_at DESC LIMIT 100",
            (caller.tenant,),
        ).fetchall()
    return [
        {
            "id": str(r["run_id"]),
            "kind": r["kind"],
            "status": r["status"],
            "domain": r["domain"],
            "connection_id": str(r["connection_id"]) if r["connection_id"] else None,
            "error_code": r["error_code"],
            "created_at": r["created_at"].isoformat() if r.get("created_at") else None,
            "started_at": r["started_at"].isoformat() if r.get("started_at") else None,
            "finished_at": r["finished_at"].isoformat() if r.get("finished_at") else None,
            "target": r.get("target"),
        }
        for r in rows
    ]


@app.get("/v1/runs/{run_id}")
def get_run(run_id: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "run.read")
    with connect() as conn:
        row = conn.execute("SELECT * FROM plane.runs WHERE tenant_id=%s AND run_id=%s", (caller.tenant, run_id)).fetchone()
    if not row:
        raise PlaneError("NOT_FOUND", "run not found")
    return {"id": str(row["run_id"]), "kind": row["kind"], "status": row["status"], "error_code": row["error_code"], "error_detail": row["error_detail"]}


@app.get("/v1/runs/{run_id}/logs")
def run_logs(run_id: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "run.read")
    with connect() as conn:
        run = conn.execute(
            "SELECT run_id FROM plane.runs WHERE tenant_id=%s AND run_id=%s",
            (caller.tenant, run_id),
        ).fetchone()
        if not run:
            raise PlaneError("NOT_FOUND", "run not found")
        rows = conn.execute(
            "SELECT * FROM plane.run_logs WHERE run_id=%s AND tenant_id=%s ORDER BY seq",
            (run_id, caller.tenant),
        ).fetchall()
    return {"lines": rows}


@app.post("/v1/runs/{run_id}/cancel")
def cancel_run(run_id: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "run.write")
    with connect() as conn:
        conn.execute("UPDATE plane.runs SET cancel_requested=true, status='cancelled' WHERE run_id=%s AND tenant_id=%s", (run_id, caller.tenant))
    return get_run(run_id, authorization)


@app.post("/v1/runs/{run_id}/retry")
def retry_run(run_id: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "run.write")
    with connect() as conn:
        row = conn.execute("SELECT * FROM plane.runs WHERE tenant_id=%s AND run_id=%s", (caller.tenant, run_id)).fetchone()
        if not row:
            raise PlaneError("NOT_FOUND", "run not found")
        payload = dict(row.get("payload") or {})
        if row["kind"] == "load":
            payload["connection_id"] = str(row["connection_id"])
        if row["kind"] == "build":
            payload["domain"] = row["domain"]
            payload["target"] = row.get("target") or "draft"
        run = enqueue(conn, caller, row["kind"], payload, connection_id=row["connection_id"], domain=row["domain"], target=row.get("target"))
    process_run(run["id"])
    run["status"] = "succeeded"
    return run


@app.get("/v1/domains/proposals")
def domain_proposals(authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "domain.write")
    with connect() as conn:
        return proposals(conn, caller.tenant)


@app.post("/v1/ontology/runs")
def create_ontology_run(body: dict | None = None, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.write")
    from data_plane.ontology import latest_ontology, propose_ontology

    _ = body  # blind to business questions
    with connect() as conn:
        propose_ontology(conn, caller.tenant, caller.sub)
        return latest_ontology(conn, caller.tenant)


@app.get("/v1/ontology/knowledge")
def read_ontology_knowledge(authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.write")
    from data_plane.knowledge import knowledge_view

    with connect() as conn:
        return knowledge_view(conn, caller.tenant)


@app.post("/v1/ontology/domains/reshape")
def reshape_ontology_domain(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.write")
    from data_plane.domain_reshape import reshape_candidates

    with connect() as conn:
        return reshape_candidates(conn, caller.tenant, body)


@app.post("/v1/ontology/domains/retain")
def retain_ontology_domain(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.write")
    from data_plane.ontology import profile_sources
    from data_plane.tenant_domain import retain_candidate

    candidate_id = str(body.get("candidate_id") or "")
    if not candidate_id:
        raise PlaneError("VALIDATION_FAILED", "candidate_id required")
    with connect() as conn:
        return retain_candidate(conn, caller.tenant, candidate_id, caller.sub, profile_sources(conn, caller.tenant))


@app.get("/v1/ontology/blast-radius")
def read_ontology_blast_radius(
    domain: str = Query(...),
    from_version: str = Query(...),
    to_version: str = Query(...),
    authorization: str | None = Header(default=None),
) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.write")
    from data_plane.knowledge import tenant_ontology_blast_radius

    with connect() as conn:
        return tenant_ontology_blast_radius(conn, caller.tenant, domain, from_version, to_version)


@app.get("/v1/ontology")
def read_ontology(authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.write")
    from data_plane.knowledge import knowledge_view
    from data_plane.ontology import latest_ontology

    with connect() as conn:
        row = latest_ontology(conn, caller.tenant)
        if not row:
            return {
                "status": "empty",
                "claims": [],
                "ossie_draft": None,
                "pack_candidates": [],
                "domain_candidates": [],
                "graph": {"nodes": [], "edges": []},
                "knowledge": knowledge_view(conn, caller.tenant),
                "activated": False,
                "published": False,
            }
        return row


@app.post("/v1/domains/reset")
def reset_retained_domains(authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.forget")
    from data_plane.domain_reset import reset_domains

    with connect() as conn:
        return reset_domains(conn, caller.tenant)


@app.get("/v1/domains")
def list_domains(authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "domain.read")
    with connect() as conn:
        rows = conn.execute("SELECT * FROM plane.activations WHERE tenant_id=%s", (caller.tenant,)).fetchall()
        out = []
        for row in rows:
            if caller.role == "reader" and not row.get("signed_version"):
                continue
            draft = conn.execute(
                "SELECT batch_id FROM plane.gold_batches WHERE tenant_id=%s AND domain=%s AND status='draft' ORDER BY built_at DESC LIMIT 1",
                (caller.tenant, row["domain"]),
            ).fetchone()
            live = conn.execute(
                "SELECT batch_id FROM plane.gold_batches WHERE tenant_id=%s AND domain=%s AND status='live' ORDER BY built_at DESC LIMIT 1",
                (caller.tenant, row["domain"]),
            ).fetchone()
            out.append(
                {
                    "domain": row["domain"],
                    "state": row["status"],
                    "signed_version": row["signed_version"],
                    "live_batch": str(live["batch_id"]) if live else None,
                    "draft_batch": None if caller.role == "reader" else (str(draft["batch_id"]) if draft else None),
                }
            )
    return out


@app.get("/v1/domains/{domain}")
def get_domain(domain: str, authorization: str | None = Header(default=None)) -> dict:
    items = [d for d in list_domains(authorization) if d["domain"] == domain]
    if not items:
        raise PlaneError("NOT_FOUND", "domain not found")
    return items[0]


@app.delete("/v1/domains/{domain}")
def delete_domain(domain: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.forget")
    from data_plane.domain_reset import forget_domain

    with connect() as conn:
        return forget_domain(conn, caller.tenant, domain)


@app.put("/v1/domains/{domain}")
def put_domain(domain: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.write")
    from data_plane.packs import latest_released_version
    from data_plane.tenant_domain import load_domain_model

    with connect() as conn:
        tenant_model = load_domain_model(conn, caller.tenant, domain)
        if not tenant_model:
            raise PlaneError("VALIDATION_FAILED", "tenant model missing")
        pack_version = str(tenant_model.get("version") or body.get("pack_version") or "1")
        conn.execute(
            """
            INSERT INTO plane.activations(tenant_id, domain, status, activated_by, activated_at)
            VALUES (%s,%s,%s,%s, now())
            ON CONFLICT (tenant_id, domain) DO UPDATE SET status=EXCLUDED.status
            """,
            (caller.tenant, domain, body.get("status") or "active", caller.sub),
        )
        existing = conn.execute(
            "SELECT 1 FROM plane.definitions WHERE tenant_id=%s AND domain=%s",
            (caller.tenant, domain),
        ).fetchone()
        if not existing:
            draft = {
                "domain": domain,
                "pack_version": pack_version,
                "bindings": {},
                "parameters": {},
                "metrics_meta": {},
            }
            conn.execute(
                """
                INSERT INTO plane.definitions(tenant_id, domain, version, status, pack_version, bindings, parameters, metrics_meta, content_hash, created_by, created_at)
                VALUES (%s,%s,1,'draft',%s,%s,%s,%s,%s,%s, now())
                """,
                (
                    caller.tenant,
                    domain,
                    pack_version,
                    jsonb({}),
                    jsonb(draft["parameters"]),
                    jsonb({}),
                    content_hash(draft),
                    caller.sub,
                ),
            )
        if body.get("schedule"):
            sched = body["schedule"]
            conn.execute(
                """
                INSERT INTO plane.schedules(tenant_id, domain, cadence, at_time, timezone)
                VALUES (%s,%s,%s,%s,%s)
                ON CONFLICT (tenant_id, domain) DO UPDATE SET cadence=EXCLUDED.cadence, at_time=EXCLUDED.at_time, timezone=EXCLUDED.timezone
                """,
                (caller.tenant, domain, sched.get("cadence") or "manual", sched.get("at_time"), sched.get("timezone") or "Europe/Paris"),
            )
    return get_domain(domain, authorization)


@app.get("/v1/domains/{domain}/definition")
def get_definition(domain: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.read")
    with connect() as conn:
        rows = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s ORDER BY version",
            (caller.tenant, domain),
        ).fetchall()
        from data_plane.tenant_domain import load_domain_model

        model = load_domain_model(
            conn,
            caller.tenant,
            domain,
            "signed" if caller.role == "reader" else None,
        )
    draft = next((r for r in rows if r["status"] == "draft"), None)
    signed = next((r for r in rows if r["status"] == "signed"), None)
    if caller.role == "reader":
        draft = None
    def ser(row):
        if not row:
            return None
        return {
            "version": row["version"],
            "status": row["status"],
            "pack_version": row["pack_version"],
            "bindings": row["bindings"],
            "parameters": row["parameters"],
            "metrics_meta": row["metrics_meta"],
            "content_hash": row["content_hash"],
        }
    ossie = None
    if model:
        raw = model.get("ossie")
        ossie = raw if isinstance(raw, dict) else json.loads(raw) if raw else None
    return {
        "signed": ser(signed),
        "draft": ser(draft),
        "versions": [ser(r) for r in rows],
        "ossie": ossie,
    }


@app.put("/v1/domains/{domain}/definition")
def save_definition(domain: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.write")
    with connect() as conn:
        draft = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (caller.tenant, domain),
        ).fetchone()
        if not draft:
            last = conn.execute(
                "SELECT coalesce(max(version),0) AS v FROM plane.definitions WHERE tenant_id=%s AND domain=%s",
                (caller.tenant, domain),
            ).fetchone()
            signed = conn.execute(
                "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed'",
                (caller.tenant, domain),
            ).fetchone()
            draft = {
                "domain": domain,
                "version": last["v"] + 1,
                "pack_version": body.get("pack_version") or (signed["pack_version"] if signed else "1.0.0"),
                "bindings": signed["bindings"] if signed else {},
                "parameters": signed["parameters"] if signed else {},
                "metrics_meta": signed["metrics_meta"] if signed else {},
            }
            conn.execute(
                """
                INSERT INTO plane.definitions(tenant_id, domain, version, status, pack_version, bindings, parameters, metrics_meta, content_hash, created_by, created_at)
                VALUES (%s,%s,%s,'draft',%s,%s,%s,%s,%s,%s, now())
                """,
                (
                    caller.tenant,
                    domain,
                    draft["version"],
                    draft["pack_version"],
                    jsonb(draft["bindings"]),
                    jsonb(draft["parameters"]),
                    jsonb(draft["metrics_meta"]),
                    content_hash(draft),
                    caller.sub,
                ),
            )
            draft = conn.execute(
                "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
                (caller.tenant, domain),
            ).fetchone()
        updated = {
            "domain": domain,
            "pack_version": body.get("pack_version") or draft["pack_version"],
            "bindings": body.get("bindings") or draft["bindings"],
            "parameters": body.get("parameters") or draft["parameters"],
            "metrics_meta": body.get("metrics_meta") or draft["metrics_meta"],
        }
        updated["matches_hash"] = matches_fingerprint(conn, caller.tenant, domain)
        digest = content_hash({**updated, "domain": domain})
        conn.execute(
            """
            UPDATE plane.definitions SET pack_version=%s, bindings=%s, parameters=%s, metrics_meta=%s, content_hash=%s
            WHERE tenant_id=%s AND domain=%s AND status='draft'
            """,
            (updated["pack_version"], jsonb(updated["bindings"]), jsonb(updated["parameters"]), jsonb(updated["metrics_meta"]), digest, caller.tenant, domain),
        )
    return {"version": draft["version"], "content_hash": digest, "validation": {"ok": True}}


@app.post("/v1/domains/{domain}/definition/sign")
def sign_definition(domain: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.sign")
    with connect() as conn:
        from data_plane.engine import enter_runtime

        enter_runtime(conn)
        draft = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (caller.tenant, domain),
        ).fetchone()
        if not draft:
            raise PlaneError("NOT_FOUND", "no draft")
        if draft["content_hash"] != body.get("content_hash"):
            raise PlaneError("DEFINITION_HASH_MISMATCH", "hash mismatch")
        batch = conn.execute(
            """
            SELECT * FROM plane.gold_batches
            WHERE tenant_id=%s AND domain=%s AND status='draft' AND content_hash=%s
            ORDER BY built_at DESC LIMIT 1
            """,
            (caller.tenant, domain, draft["content_hash"]),
        ).fetchone()
        if not batch:
            raise PlaneError("DRAFT_NOT_BUILT", "draft not built")
        schema_draft = f"g_{caller.tenant}__{domain}__draft"
        schema_live = f"g_{caller.tenant}__{domain}"
        schema_prev = f"g_{caller.tenant}__{domain}__prev"
        conn.execute(f"DROP SCHEMA IF EXISTS {schema_prev} CASCADE")
        exists = conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema_live,)).fetchone()
        if exists:
            conn.execute(f"ALTER SCHEMA {schema_live} RENAME TO {schema_prev}")
            conn.execute(
                "UPDATE plane.gold_batches SET status='prev' WHERE tenant_id=%s AND domain=%s AND status='live'",
                (caller.tenant, domain),
            )
        conn.execute(f"ALTER SCHEMA {schema_draft} RENAME TO {schema_live}")
        conn.execute(f"GRANT USAGE ON SCHEMA {schema_live} TO g_{caller.tenant}_live")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema_live} TO g_{caller.tenant}_live")
        from data_plane.engine import grant_bi_live

        grant_bi_live(conn, caller.tenant)
        conn.execute(
            "UPDATE plane.definitions SET status='superseded' WHERE tenant_id=%s AND domain=%s AND status='signed'",
            (caller.tenant, domain),
        )
        conn.execute(
            "UPDATE plane.definitions SET status='signed', signed_by=%s, signed_at=now() WHERE tenant_id=%s AND domain=%s AND version=%s",
            (caller.sub, caller.tenant, domain, draft["version"]),
        )
        conn.execute(
            "UPDATE plane.activations SET signed_version=%s WHERE tenant_id=%s AND domain=%s",
            (draft["version"], caller.tenant, domain),
        )
        conn.execute(
            "UPDATE plane.domain_models SET status='signed' WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (caller.tenant, domain),
        )
        conn.execute("UPDATE plane.gold_batches SET status='live' WHERE batch_id=%s", (batch["batch_id"],))
    emit_event(
        caller.tenant,
        "build.published",
        {"batch_id": str(batch["batch_id"]), "version": draft["version"], "domain": domain},
    )
    return {"version": draft["version"], "batch_id": str(batch["batch_id"]), "signed_at": utcnow().isoformat()}


@app.post("/v1/domains/{domain}/rollback")
def rollback(domain: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "domain.rollback")
    schema_live = f"g_{caller.tenant}__{domain}"
    schema_prev = f"g_{caller.tenant}__{domain}__prev"
    schema_tmp = f"g_{caller.tenant}__{domain}__next"
    with connect() as conn:
        from data_plane.engine import enter_runtime

        enter_runtime(conn)
        prev = conn.execute("SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema_prev,)).fetchone()
        if not prev:
            raise PlaneError("NOT_FOUND", "no previous batch")
        conn.execute(f"ALTER SCHEMA {schema_live} RENAME TO {schema_tmp}")
        conn.execute(f"ALTER SCHEMA {schema_prev} RENAME TO {schema_live}")
        conn.execute(f"ALTER SCHEMA {schema_tmp} RENAME TO {schema_prev}")
        conn.execute(f"GRANT USAGE ON SCHEMA {schema_live} TO g_{caller.tenant}_live")
        conn.execute(f"GRANT SELECT ON ALL TABLES IN SCHEMA {schema_live} TO g_{caller.tenant}_live")
        from data_plane.engine import grant_bi_live

        grant_bi_live(conn, caller.tenant)
        live = conn.execute(
            "SELECT * FROM plane.gold_batches WHERE tenant_id=%s AND domain=%s AND status='live'",
            (caller.tenant, domain),
        ).fetchone()
        previous = conn.execute(
            "SELECT * FROM plane.gold_batches WHERE tenant_id=%s AND domain=%s AND status='prev' ORDER BY built_at DESC LIMIT 1",
            (caller.tenant, domain),
        ).fetchone()
        if live:
            conn.execute("UPDATE plane.gold_batches SET status='prev' WHERE batch_id=%s", (live["batch_id"],))
        if previous:
            conn.execute("UPDATE plane.gold_batches SET status='live' WHERE batch_id=%s", (previous["batch_id"],))
            conn.execute(
                "UPDATE plane.activations SET signed_version=%s WHERE tenant_id=%s AND domain=%s",
                (previous["definition_version"], caller.tenant, domain),
            )
    return get_domain(domain, authorization)


@app.get("/v1/domains/{domain}/lineage")
def lineage(domain: str, target: str = "live", authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    if caller.role == "reader":
        require(caller, "lineage.read_answer")
        target = "live"
    else:
        require(caller, "lineage.read")
    with connect() as conn:
        graph = lineage_graph(conn, caller.tenant, domain, target)
    if caller.role == "reader":
        allowed = {"source", "bronze", "mapping", "gold", "column", "publication"}
        nodes = [node for node in graph.get("nodes") or [] if node.get("kind") in allowed]
        ids = {node["id"] for node in nodes}
        graph["nodes"] = nodes
        graph["edges"] = [
            edge
            for edge in graph.get("edges") or []
            if edge.get("from") in ids and edge.get("to") in ids
        ]
        graph["workshop"] = False
    else:
        graph["workshop"] = True
    return graph


@app.get("/v1/domains/{domain}/schema")
def domain_schema(domain: str, target: str = "live", authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "catalog.read")
    if caller.role == "reader":
        target = "live"
    with connect() as conn:
        return gold_schema_view(conn, caller.tenant, domain, target)


@app.get("/v1/domains/{domain}/gold/{table}/preview")
def domain_gold_preview(domain: str, table: str, target: str = "draft", limit: int = 20, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "lineage.read")
    with connect() as conn:
        return gold_preview(conn, caller.tenant, domain, target, table, limit)


@app.get("/v1/domains/{domain}/builds/compare")
def domain_build_compare(domain: str, left: str = "draft", right: str = "live", authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "lineage.read")
    with connect() as conn:
        return compare_builds(conn, caller.tenant, domain, left, right)


@app.get("/v1/domains/{domain}/health")
def domain_health(domain: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "lineage.read")
    with connect() as conn:
        drift = schema_drift(conn, caller.tenant, domain)
        batch = conn.execute(
            """
            SELECT tests, row_counts, built_at, status FROM plane.gold_batches
            WHERE tenant_id=%s AND domain=%s AND status IN ('draft','live')
            ORDER BY built_at DESC LIMIT 1
            """,
            (caller.tenant, domain),
        ).fetchone()
    return {
        "drift": drift,
        "tests": batch["tests"] if batch else [],
        "row_counts": batch["row_counts"] if batch else {},
        "status": batch["status"] if batch else None,
        "built_at": batch["built_at"].isoformat() if batch and batch.get("built_at") else None,
    }


@app.get("/v1/domains/{domain}/pack-draft")
def get_pack_draft(domain: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.read")
    if caller.role == "reader":
        raise PlaneError("AUTH_FORBIDDEN", "forbidden")
    with connect() as conn:
        row = conn.execute(
            "SELECT * FROM plane.pack_drafts WHERE tenant_id=%s AND domain=%s",
            (caller.tenant, domain),
        ).fetchone()
        if row:
            return {
                "source": "tenant_draft",
                "pack_yaml": row["pack_yaml"],
                "models": row["models"],
                "updated_at": row["updated_at"].isoformat(),
                "released_locked": True,
            }
        sql_map = model_sql_for(conn, caller.tenant, domain)
    return {
        "source": "tenant_model",
        "pack_yaml": json.dumps({"id": domain, "version": "1"}),
        "models": sql_map,
        "released_locked": True,
    }


@app.put("/v1/domains/{domain}/pack-draft")
def put_pack_draft(domain: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.write")
    pack_yaml = body.get("pack_yaml") or ""
    models = body.get("models") or {}
    check = validate_pack_draft(pack_yaml, models)
    if not check["ok"]:
        raise PlaneError("VALIDATION_FAILED", "pack draft invalid", check)
    with connect() as conn:
        conn.execute(
            """
            INSERT INTO plane.pack_drafts(tenant_id, domain, pack_yaml, models, updated_by, updated_at)
            VALUES (%s,%s,%s,%s,%s, now())
            ON CONFLICT (tenant_id, domain) DO UPDATE SET pack_yaml=EXCLUDED.pack_yaml, models=EXCLUDED.models, updated_by=EXCLUDED.updated_by, updated_at=now()
            """,
            (caller.tenant, domain, pack_yaml, jsonb(models), caller.sub),
        )
        draft = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (caller.tenant, domain),
        ).fetchone()
        if not draft:
            last = conn.execute(
                "SELECT coalesce(max(version),0) AS v FROM plane.definitions WHERE tenant_id=%s AND domain=%s",
                (caller.tenant, domain),
            ).fetchone()
            signed = conn.execute(
                "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed'",
                (caller.tenant, domain),
            ).fetchone()
            if not signed:
                raise PlaneError("NOT_FOUND", "no definition to draft")
            conn.execute(
                """
                INSERT INTO plane.definitions(tenant_id, domain, version, status, pack_version, bindings, parameters, metrics_meta, content_hash, created_by, created_at)
                VALUES (%s,%s,%s,'draft',%s,%s,%s,%s,%s,%s, now())
                """,
                (
                    caller.tenant,
                    domain,
                    last["v"] + 1,
                    signed["pack_version"],
                    jsonb(signed["bindings"]),
                    jsonb(signed["parameters"]),
                    jsonb(signed["metrics_meta"] or {}),
                    signed["content_hash"],
                    caller.sub,
                ),
            )
            draft = conn.execute(
                "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
                (caller.tenant, domain),
            ).fetchone()
        meta = dict(draft["metrics_meta"] or {})
        meta["pack_draft"] = True
        meta["pack_draft_hash"] = canonical_hash({"pack_yaml": pack_yaml, "models": models})
        digest = content_hash(
            {
                "domain": domain,
                "pack_version": draft["pack_version"],
                "bindings": draft["bindings"],
                "parameters": draft["parameters"],
                "metrics_meta": meta,
                "matches_hash": matches_fingerprint(conn, caller.tenant, domain),
            }
        )
        conn.execute(
            "UPDATE plane.definitions SET metrics_meta=%s, content_hash=%s WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (jsonb(meta), digest, caller.tenant, domain),
        )
    return {"ok": True, "validation": check, "content_hash": digest}


@app.post("/v1/domains/{domain}/pack-draft/validate")
def validate_draft_pack(domain: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.write")
    return validate_pack_draft(body.get("pack_yaml") or "", body.get("models") or {})


@app.get("/v1/domains/{domain}/build")
def build_view(domain: str, target: str = "draft", authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "lineage.read")
    with connect() as conn:
        wanted = "draft" if target == "draft" else "live"
        batch = conn.execute(
            """
            SELECT * FROM plane.gold_batches WHERE tenant_id=%s AND domain=%s AND status=%s
            ORDER BY built_at DESC LIMIT 1
            """,
            (caller.tenant, domain, wanted),
        ).fetchone()
        if not batch and wanted == "draft":
            batch = conn.execute(
                """
                SELECT * FROM plane.gold_batches WHERE tenant_id=%s AND domain=%s AND status='live'
                ORDER BY built_at DESC LIMIT 1
                """,
                (caller.tenant, domain),
            ).fetchone()
        history = conn.execute(
            """
            SELECT run_id, status, target, created_at, finished_at, error_code
            FROM plane.runs
            WHERE tenant_id=%s AND domain=%s AND kind='build'
            ORDER BY created_at DESC LIMIT 20
            """,
            (caller.tenant, domain),
        ).fetchall()
    if not batch:
        raise PlaneError("NOT_FOUND", "no build")
    from data_plane.engine import complete_build_graph

    meta = batch.get("build_meta") or {}
    if isinstance(meta, str):
        meta = json.loads(meta)
    nodes, edges = complete_build_graph(meta if isinstance(meta, dict) else {})
    tests = batch["tests"] or []
    failed = any(item.get("status") == "fail" for item in tests)
    node_status = {
        node["id"]: ("fail" if failed else "success")
        for node in nodes
    }
    impact = {}
    for node in nodes:
        node_id = node["id"]
        impact[node_id] = {
            "upstream": [edge["from"] for edge in edges if edge.get("to") == node_id],
            "downstream": [edge["to"] for edge in edges if edge.get("from") == node_id],
        }
    return {
        "batch_id": str(batch["batch_id"]),
        "nodes": nodes,
        "edges": edges,
        "tests": tests,
        "rejects": meta.get("rejects", []),
        "sql": meta.get("sql", {}),
        "fingerprints": batch.get("fingerprints"),
        "row_counts": batch.get("row_counts") or meta.get("row_counts"),
        "pack_source": meta.get("pack_source"),
        "gold_engine": meta.get("gold_engine"),
        "dbt_matched": meta.get("dbt_matched"),
        "silver": meta.get("silver") or {},
        "node_status": node_status,
        "impact": impact,
        "history": [
            {
                "id": str(row["run_id"]),
                "status": row["status"],
                "target": row["target"],
                "created_at": row["created_at"].isoformat() if row.get("created_at") else None,
                "finished_at": row["finished_at"].isoformat() if row.get("finished_at") else None,
                "error_code": row["error_code"],
            }
            for row in history
        ],
        "built_at": batch["built_at"].isoformat() if batch.get("built_at") else None,
        "content_hash": batch.get("content_hash"),
        "freshness": batch["built_at"].isoformat() if batch.get("built_at") else None,
    }


@app.get("/v1/domains/{domain}/identity")
def get_identity(domain: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.read")
    with connect() as conn:
        pairs = identity_pairs(conn, caller.tenant, domain)
    return {"pairs": pairs, "unresolved": [p for p in pairs if p["relation"] == "unresolved"]}


@app.put("/v1/domains/{domain}/identity")
def put_identity(domain: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.write")
    with connect() as conn:
        for pair in body.get("pairs") or []:
            relation = pair.get("relation") or "unresolved"
            if relation not in {"same", "narrower", "unresolved"}:
                raise PlaneError("VALIDATION_FAILED", "unknown identity relation")
            conn.execute(
                """
                INSERT INTO plane.identity_pairs(tenant_id, domain, left_id, right_id, relation)
                VALUES (%s,%s,%s,%s,%s)
                ON CONFLICT (tenant_id, domain, left_id, right_id) DO UPDATE SET relation=EXCLUDED.relation, updated_at=now()
                """,
                (caller.tenant, domain, pair["left_id"], pair.get("right_id") or "", relation),
            )
    return get_identity(domain, authorization)


@app.get("/v1/domains/{domain}/matches")
def get_matches(domain: str, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.read")
    with connect() as conn:
        return match_summary(conn, caller.tenant, domain)


@app.put("/v1/domains/{domain}/matches")
def put_matches(domain: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.write")
    with connect() as conn:
        summary = decide_match(conn, caller.tenant, domain, body)
        draft = conn.execute(
            "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
            (caller.tenant, domain),
        ).fetchone()
        if not draft:
            signed = conn.execute(
                "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='signed' ORDER BY version DESC LIMIT 1",
                (caller.tenant, domain),
            ).fetchone()
            if signed:
                last = conn.execute(
                    "SELECT coalesce(max(version),0) AS v FROM plane.definitions WHERE tenant_id=%s AND domain=%s",
                    (caller.tenant, domain),
                ).fetchone()
                conn.execute(
                    """
                    INSERT INTO plane.definitions(tenant_id, domain, version, status, pack_version, bindings, parameters, metrics_meta, content_hash, created_by, created_at)
                    VALUES (%s,%s,%s,'draft',%s,%s,%s,%s,%s,%s, now())
                    """,
                    (
                        caller.tenant,
                        domain,
                        last["v"] + 1,
                        signed["pack_version"],
                        jsonb(signed["bindings"]),
                        jsonb(signed["parameters"]),
                        jsonb(signed["metrics_meta"] or {}),
                        signed["content_hash"],
                        caller.sub,
                    ),
                )
                draft = conn.execute(
                    "SELECT * FROM plane.definitions WHERE tenant_id=%s AND domain=%s AND status='draft'",
                    (caller.tenant, domain),
                ).fetchone()
        if draft:
            digest = content_hash(
                {
                    "domain": domain,
                    "pack_version": draft["pack_version"],
                    "bindings": draft["bindings"],
                    "parameters": draft["parameters"],
                    "metrics_meta": draft["metrics_meta"] or {},
                    "matches_hash": summary["matches_hash"],
                }
            )
            conn.execute(
                "UPDATE plane.definitions SET content_hash=%s WHERE tenant_id=%s AND domain=%s AND status='draft'",
                (digest, caller.tenant, domain),
            )
            summary["content_hash"] = digest
        return summary


def _latest_signed_month(conn, tenant: str, domain: str) -> str:
    from data_plane.engine import schema_for

    if not domain:
        return "2025-03"
    schema = schema_for(tenant, domain, "live")
    exists = conn.execute(
        "SELECT 1 FROM pg_namespace WHERE nspname=%s", (schema,)
    ).fetchone()
    if not exists:
        return "2025-03"
    tables = conn.execute(
        "SELECT table_name FROM information_schema.tables WHERE table_schema=%s",
        (schema,),
    ).fetchall()
    for table in tables:
        cols = conn.execute(
            """
            SELECT column_name FROM information_schema.columns
            WHERE table_schema=%s AND table_name=%s AND column_name IN ('period', 'month')
            """,
            (schema, table["table_name"]),
        ).fetchall()
        if not cols:
            continue
        column = cols[0]["column_name"]
        row = conn.execute(
            f"SELECT to_char(max({column}), 'YYYY-MM') AS period FROM {schema}.{table['table_name']}"
        ).fetchone()
        if row and row.get("period"):
            return str(row["period"])
    return "2025-03"


def _pack_draft_changed(conn, tenant: str, domain: str, signed: dict | None) -> bool:
    row = conn.execute(
        "SELECT pack_yaml, models FROM plane.pack_drafts WHERE tenant_id=%s AND domain=%s",
        (tenant, domain),
    ).fetchone()
    if not row:
        return False
    draft_hash = canonical_hash({"pack_yaml": row["pack_yaml"], "models": row["models"]})
    signed_hash = ((signed or {}).get("metrics_meta") or {}).get("pack_draft_hash")
    if signed_hash:
        return draft_hash != signed_hash
    return True


@app.get("/v1/domains/{domain}/diff")
def semantic_diff(
    domain: str,
    period: str | None = Query(default=None),
    authorization: str | None = Header(default=None),
) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "definition.read")
    definition = get_definition(domain, authorization)
    figures = {"draft": None, "live": None}
    draft = definition.get("draft")
    signed = definition.get("signed")
    with connect() as conn:
        month = period or _latest_signed_month(conn, caller.tenant, domain)
        window = {"from": month, "to": month}
        from data_plane.engine import list_catalog_metrics

        catalog = [
            item["name"]
            for item in list_catalog_metrics(conn, caller.tenant)
            if item.get("domain") == domain
        ]
        metric_name = catalog[0] if catalog else ""
        if draft:
            try:
                figures["draft"] = query_metric(
                    conn,
                    caller,
                    {"metric": metric_name, "period": window, "target": "draft", "domain": domain},
                )
            except Exception:
                conn.rollback()
                figures["draft"] = None
        try:
            figures["live"] = query_metric(
                conn,
                caller,
                {"metric": metric_name, "period": window, "target": "live", "domain": domain},
            )
        except Exception:
            conn.rollback()
            figures["live"] = None
        pack_changed = _pack_draft_changed(conn, caller.tenant, domain, signed)
    parameters_changed = bool(draft) and draft.get("parameters") != (signed or {}).get("parameters")
    bindings_changed = bool(draft) and draft.get("bindings") != (signed or {}).get("bindings")
    ossie_changed = False
    if draft and signed and draft.get("pack_version") != signed.get("pack_version"):
        from data_plane.engine import _tenant_ossie
        from data_plane.ossie import metric_map

        with connect() as conn:
            draft_ossie = _tenant_ossie(conn, caller.tenant, domain, signed=False)
            signed_ossie = _tenant_ossie(conn, caller.tenant, domain, signed=True)
        try:
            draft_metrics = set(metric_map(draft_ossie or {"metrics": [], "name": domain, "datasets": [{"name": "x"}]}))
            signed_metrics = set(metric_map(signed_ossie or {"metrics": [], "name": domain, "datasets": [{"name": "x"}]}))
            ossie_changed = draft_metrics != signed_metrics
        except Exception:
            ossie_changed = True
    from data_plane.knowledge import empty_ontology_blast_radius, tenant_ontology_blast_radius

    blast = empty_ontology_blast_radius(
        domain,
        str((signed or draft or {}).get("pack_version") or "") or None,
    )
    if draft and signed:
        try:
            with connect() as blast_conn:
                blast = tenant_ontology_blast_radius(
                    blast_conn,
                    caller.tenant,
                    domain,
                    str(signed.get("pack_version") or "1"),
                    str(draft.get("pack_version") or "1"),
                )
        except Exception:
            blast = empty_ontology_blast_radius(
                domain,
                str(draft.get("pack_version") or "") or None,
            )
    return {
        "parameters_changed": parameters_changed,
        "bindings_changed": bindings_changed,
        "ossie_metrics_changed": ossie_changed,
        "pack_draft": pack_changed,
        "period": month,
        "draft": draft,
        "signed": signed,
        "figures": figures,
        "identity": get_identity(domain, authorization),
        "has_draft": bool(draft),
        "ontology_blast_radius": blast,
    }


@app.get("/v1/metrics")
def list_metrics(target: str = "live", authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "metric.read")
    if caller.role == "reader":
        target = "live"
    with connect() as conn:
        return list_catalog_metrics(conn, caller.tenant)


@app.post("/v1/metrics/query")
def metrics_query(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "metric.read_draft" if body.get("target") == "draft" else "metric.read")
    with connect() as conn:
        return query_metric(conn, caller, body)


@app.post("/v1/metrics/explain")
def metrics_explain(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "metric.read")
    with connect() as conn:
        return explain_metric(conn, caller, body)


@app.post("/v1/metrics/stripe-gap")
def metrics_stripe_gap(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "metric.read")
    with connect() as conn:
        return stripe_gap_metric(conn, caller, body)


@app.post("/v1/metrics/reconcile")
def metrics_reconcile(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "metric.read")
    with connect() as conn:
        return reconcile_metric(conn, caller, body)


@app.get("/v1/reports")
def list_reports(authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "report.read")
    with connect() as conn:
        return list_signed_reports(conn, caller.tenant)


@app.post("/v1/reports/{report_id}/data")
def report_data(report_id: str, body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "report.read")
    period = body.get("period") or {"from": "2025-03", "to": "2025-03"}
    target = body.get("target") or "live"
    with connect() as conn:
        report = report_definition(conn, caller.tenant, report_id)
        domain = body.get("domain") or report["domain"]
        if domain != report["domain"]:
            raise PlaneError("NOT_FOUND", "report not found")
        visuals = []
        for metric in report["metrics"]:
            visuals.append(
                {
                    "id": metric,
                    "result": query_metric(
                        conn,
                        caller,
                        {
                            "metric": metric,
                            "domain": domain,
                            "period": period,
                            "target": target,
                            "group_by": body.get("group_by") or [],
                            "plan": body.get("plan"),
                        },
                    ),
                }
            )
    return {"report": report_id, "domain": domain, "visuals": visuals}


@app.post("/v1/assistant/ask")
def ask(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "assistant.ask")
    with connect() as conn:
        return assistant_ask(
            conn,
            caller,
            body.get("question") or "",
            body.get("target") or "live",
            body.get("domain"),
        )


@app.get("/v1/published")
def published_model(domain: str | None = None, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "record.read")
    from data_plane.published_read import published_catalog

    with connect() as conn:
        return published_catalog(conn, caller.tenant, domain)


@app.post("/v1/records/lookup")
def records_lookup(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "record.read_draft" if body.get("target") == "draft" else "record.read")
    from data_plane.published_read import lookup_entity

    with connect() as conn:
        return lookup_entity(conn, caller, body)


@app.post("/v1/records/query")
def records_query(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "record.read_draft" if body.get("target") == "draft" else "record.read")
    from data_plane.published_read import query_records

    with connect() as conn:
        return query_records(conn, caller, body)


@app.post("/v1/rag/ask")
def rag_question(body: dict, authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "assistant.ask")
    from data_plane.rag import rag_ask

    with connect() as conn:
        return rag_ask(conn, caller.tenant, body.get("question") or "")


@app.get("/v1/exports/pbip")
def export_pbip(domain: str | None = None, authorization: str | None = Header(default=None)) -> Response:
    caller = caller_from(authorization, None)
    require(caller, "export.pbip")
    with connect() as conn:
        data = pbip_zip(conn, caller.tenant, domain)
    filename = f"{domain or 'signed'}.zip"
    return Response(data, media_type="application/zip", headers={"Content-Disposition": f"attachment; filename={filename}"})


@app.post("/v1/exports/bi-credentials")
def bi_credentials(authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "bi.credentials")
    with connect() as conn:
        from data_plane.engine import enter_runtime

        enter_runtime(conn)
        return issue_bi_credentials(conn, caller.tenant)


@app.get("/v1/status")
def status(authorization: str | None = Header(default=None)) -> dict:
    caller = caller_from(authorization, None)
    require(caller, "status.read")
    with connect() as conn:
        connections = conn.execute("SELECT connection_id, name, connector, last_test_code FROM plane.connections WHERE tenant_id=%s", (caller.tenant,)).fetchall()
        runs = conn.execute("SELECT run_id, kind, status FROM plane.runs WHERE tenant_id=%s ORDER BY created_at DESC LIMIT 20", (caller.tenant,)).fetchall()
    return {"connections": connections, "runs": [{"id": str(r["run_id"]), "kind": r["kind"], "status": r["status"]} for r in runs]}


@app.get("/v1/usage")
def usage(authorization: str | None = Header(default=None)) -> list:
    caller = caller_from(authorization, None)
    require(caller, "usage.read")
    with connect() as conn:
        rows = conn.execute(
            "SELECT tenant_id, day, runs, queries, assistant_questions FROM plane.tenant_usage WHERE tenant_id=%s ORDER BY day",
            (caller.tenant,),
        ).fetchall()
    return [
        {
            "tenant_id": row["tenant_id"],
            "day": str(row["day"])[:10],
            "runs": int(row["runs"] or 0),
            "queries": int(row["queries"] or 0),
            "assistant_questions": int(row["assistant_questions"] or 0),
        }
        for row in rows
    ]
