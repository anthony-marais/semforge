"""Assistant metric matching uses the signed Ossie catalog."""

from data_plane.engine import match_signed_metric


CATALOG = [
    {"name": "mrr", "label": "MRR", "synonyms": ["monthly recurring revenue"], "domain": "saas_revenue"},
    {"name": "arr", "label": "ARR", "synonyms": ["annual recurring revenue"], "domain": "saas_revenue"},
    {"name": "paying_accounts", "label": "Paying accounts", "synonyms": ["clients payants"], "domain": "saas_revenue"},
]


def test_match_mrr_synonym():
    matched = match_signed_metric("What was monthly recurring revenue in March?", CATALOG)
    assert matched is not None
    assert matched["name"] == "mrr"


def test_unknown_metric_is_unmatched():
    assert match_signed_metric("What is LTV?", CATALOG) is None
