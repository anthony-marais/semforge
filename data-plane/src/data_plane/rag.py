"""Documentary RAG. Cited extracts only. Never a metric amount."""

from __future__ import annotations

import re

from data_plane.core import new_id, utcnow

AMOUNT_RE = re.compile(r"\d+[.,]\d{2}")
METRIC_HINTS = ("mrr", "arr", "ltv", "cac", "paying accounts", "nrr", "grr")


def extract_document_text(filename: str, raw: bytes) -> str:
    lowered = filename.lower()
    if lowered.endswith(".pdf"):
        return _pdf_text(raw)
    return raw.decode("utf-8", errors="replace")


def _pdf_text(raw: bytes) -> str:
    try:
        from pypdf import PdfReader
        import io

        reader = PdfReader(io.BytesIO(raw))
        return "\n".join((page.extract_text() or "") for page in reader.pages)
    except Exception:
        chunks = re.findall(rb"\((?:\\.|[^\\)]){3,}\)", raw)
        texts = []
        for chunk in chunks:
            text = chunk[1:-1].decode("latin-1", errors="ignore")
            text = text.replace("\\n", "\n").replace("\\(", "(").replace("\\)", ")")
            if text.strip():
                texts.append(text)
        return "\n".join(texts)


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    return [part.strip() for part in parts if part.strip()]


def index_tenant_documents(conn, tenant: str) -> int:
    connections = conn.execute(
        "SELECT * FROM plane.connections WHERE tenant_id=%s AND connector='documents'",
        (tenant,),
    ).fetchall()
    conn.execute("DELETE FROM plane.document_chunks WHERE tenant_id=%s", (tenant,))
    indexed = 0
    from data_plane.engine import latest_extract, read_parquet_rows

    for connection in connections:
        streams = conn.execute(
            "SELECT * FROM plane.streams WHERE connection_id=%s AND selected",
            (connection["connection_id"],),
        ).fetchall()
        for stream in streams:
            extract = latest_extract(conn, tenant, str(connection["connection_id"]), stream["stream"])
            if not extract:
                continue
            for row in read_parquet_rows(extract["manifest_key"]):
                body = str(row.get("text") or "")
                source = str(row.get("filename") or connection["name"])
                for index, sentence in enumerate(_sentences(body) or [body]):
                    if not sentence:
                        continue
                    conn.execute(
                        """
                        INSERT INTO plane.document_chunks(chunk_id, tenant_id, connection_id, extract_id, source, locator, body, created_at)
                        VALUES (%s,%s,%s,%s,%s,%s,%s,%s)
                        """,
                        (
                            new_id(),
                            tenant,
                            connection["connection_id"],
                            extract["extract_id"],
                            source,
                            f"sentence:{index + 1}",
                            sentence,
                            utcnow(),
                        ),
                    )
                    indexed += 1
    return indexed


def is_metric_question(question: str) -> bool:
    q = question.lower()
    return any(hint in q for hint in METRIC_HINTS)


def rag_ask(conn, tenant: str, question: str) -> dict:
    if is_metric_question(question):
        return {
            "refused": True,
            "reason": "metric_path",
            "text": "Metric questions stay on query_metric. RAG does not answer amounts.",
            "citations": [],
            "extracts": [],
            "contradictions": [],
        }
    tokens = [token for token in re.findall(r"[a-zA-Z]{3,}", question.lower()) if token not in {"the", "and", "for", "what", "when", "does"}]
    rows = conn.execute(
        "SELECT * FROM plane.document_chunks WHERE tenant_id=%s ORDER BY created_at",
        (tenant,),
    ).fetchall()
    scored = []
    for row in rows:
        body = row["body"].lower()
        score = sum(1 for token in tokens if token in body)
        if score:
            scored.append((score, row))
    scored.sort(key=lambda item: item[0], reverse=True)
    hits = [row for _score, row in scored[:5]]
    extracts = [
        {
            "source": row["source"],
            "locator": row["locator"],
            "text": row["body"],
            "citation": f"{row['source']}#{row['locator']}",
        }
        for row in hits
    ]
    contradictions = []
    texts = [item["text"] for item in extracts]
    if len(texts) >= 2 and texts[0] != texts[1]:
        contradictions = extracts[:2]
    if not extracts:
        return {
            "refused": True,
            "reason": "no_extract",
            "text": "No accepted document extract matches this question.",
            "citations": [],
            "extracts": [],
            "contradictions": [],
        }
    text = extracts[0]["text"]
    if AMOUNT_RE.search(text) and is_metric_question(question):
        text = "Documentary extract withheld from the metric path."
    return {
        "refused": False,
        "text": text,
        "extracts": extracts,
        "contradictions": contradictions,
        "citations": [{"version": item["citation"], "source": item["source"]} for item in extracts],
        "path": "rag",
    }
