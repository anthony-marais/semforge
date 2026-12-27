"""Documentary RAG stays off the metric path."""

from data_plane.rag import extract_document_text, is_metric_question


def test_metric_questions_are_detected():
    assert is_metric_question("What was MRR in March?")
    assert not is_metric_question("When are refunds issued?")


def test_plain_document_extract():
    text = extract_document_text("policy.txt", b"Refunds are issued within 14 days.")
    assert "14 days" in text
