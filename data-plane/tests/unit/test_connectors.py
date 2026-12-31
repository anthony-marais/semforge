"""New connectors keep the four-operation contract and never invent a tile."""

from __future__ import annotations

import io
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pyarrow as pa
import pyarrow.parquet as pq
from openpyxl import Workbook

from data_plane.connectors import (
    catalog_stream,
    connectors,
    discover,
    extract_rows,
    parse_jdbc_url,
    parquet_rows,
    rest_pointer,
)


def test_catalog_stream_carries_keys_without_rows():
    stream = catalog_stream(
        "public.orders",
        [{"name": "customer_id", "type": "integer", "nullable": False}],
        primary_key=["order_id"],
        foreign_keys=[
            {
                "column": "customer_id",
                "ref_stream": "public.customers",
                "ref_column": "customer_id",
            }
        ],
    )
    assert stream["primary_key"] == ["order_id"]
    assert stream["foreign_keys"][0]["ref_stream"] == "public.customers"
    assert "rows" not in stream


def test_catalog_lists_families_and_new_connectors():
    rows = connectors()
    ids = {item["id"] for item in rows}
    assert {"sqlserver", "excel", "parquet", "s3", "jdbc", "rest"} <= ids
    assert all(item.get("family") for item in rows)
    families = {item["family"] for item in rows}
    assert {"database", "warehouse", "saas", "file", "document", "generic"} <= families


def test_jdbc_url_routes_to_python_drivers():
    postgres = parse_jdbc_url("jdbc:postgresql://localhost:5436/editeur")
    assert postgres["driver"] == "postgres"
    assert postgres["database"] == "editeur"
    mysql = parse_jdbc_url("jdbc:mysql://127.0.0.1:3307/app")
    assert mysql["driver"] == "mysql"
    sqlserver = parse_jdbc_url("jdbc:sqlserver://db.example:1433;databaseName=erp")
    assert sqlserver["driver"] == "sqlserver"
    assert sqlserver["database"] == "erp"


def test_parquet_and_excel_discover_extract(monkeypatch):
    parquet_buf = io.BytesIO()
    pq.write_table(pa.table({"account_id": ["a1"], "month": ["2025-03"]}), parquet_buf)
    parquet_bytes = parquet_buf.getvalue()

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "accounts"
    sheet.append(["account_id", "name"])
    sheet.append(["a1", "North"])
    excel_buf = io.BytesIO()
    workbook.save(excel_buf)
    excel_bytes = excel_buf.getvalue()

    store = {
        "t/uploads/p/file.parquet": parquet_bytes,
        "t/uploads/e/file.xlsx": excel_bytes,
    }

    monkeypatch.setattr(
        "data_plane.connectors.storage.get_bytes",
        lambda key: store[key],
    )
    monkeypatch.setattr(
        "data_plane.connectors.lake_key",
        lambda tenant, *parts: "/".join((tenant, *parts)),
    )

    parquet_cfg = {
        "tenant_id": "t",
        "upload_id": "p",
        "filename": "file.parquet",
        "stream": "parquet.data",
    }
    streams = discover("parquet", parquet_cfg, {})
    assert streams[0]["stream"] == "parquet.data"
    assert {col["name"] for col in streams[0]["columns"]} == {"account_id", "month"}
    rows = extract_rows("parquet", parquet_cfg, {}, "parquet.data", "t")
    assert rows[0]["account_id"] == "a1"
    assert parquet_rows(parquet_bytes)[0]["month"] == "2025-03"

    excel_cfg = {"tenant_id": "t", "upload_id": "e", "filename": "file.xlsx"}
    excel_streams = discover("excel", excel_cfg, {})
    assert excel_streams[0]["stream"] == "excel.accounts"
    excel_rows = extract_rows("excel", excel_cfg, {}, "excel.accounts", "t")
    assert excel_rows[0]["name"] == "North"


def test_rest_discover_and_extract_from_stub():
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path == "/openapi.json":
                body = {"paths": {"/accounts": {"get": {}}}}
            elif self.path == "/accounts":
                body = {"data": [{"id": "a1", "name": "North"}]}
            else:
                self.send_response(404)
                self.end_headers()
                return
            payload = json.dumps(body).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def log_message(self, format, *args):
            return

    server = HTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        port = server.server_address[1]
        config = {
            "base_url": f"http://127.0.0.1:{port}",
            "streams": json.dumps(
                [{"stream": "accounts", "path": "/accounts", "pointer": "/data"}]
            ),
        }
        streams = discover("rest", config, {})
        assert streams[0]["stream"] == "accounts"
        rows = extract_rows("rest", config, {}, "accounts", "t")
        assert rows[0]["id"] == "a1"
        assert rest_pointer({"data": [{"id": 1}]}, "/data")[0]["id"] == 1
    finally:
        server.shutdown()
