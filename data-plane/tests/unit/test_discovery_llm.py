"""Local Discovery LLM names drafts. Invalid or missing model keeps deterministic ids."""

from data_plane.discovery_llm import apply_naming, name_candidates


class FakeResponse:
    def __init__(self, payload: dict):
        self._payload = payload

    def raise_for_status(self) -> None:
        return None

    def json(self) -> dict:
        return self._payload


class FakeClient:
    def __init__(self, content: str):
        self.content = content

    def post(self, url, json=None, timeout=None):
        _ = url
        _ = json
        _ = timeout
        return FakeResponse({"choices": [{"message": {"content": self.content}}]})


def _candidate() -> dict:
    return {
        "id": "discovered_orders",
        "name": "discovered orders",
        "streams": ["public.orders", "public.order_lines"],
        "reference_streams": ["public.customers"],
        "concepts": [{"id": "orders", "name": "Orders"}],
        "installable": False,
    }


def test_missing_model_keeps_deterministic_candidates(monkeypatch):
    monkeypatch.delenv("DISCOVERY_MODEL_URL", raising=False)
    named = name_candidates([_candidate()])
    assert named[0]["id"] == "discovered_orders"
    assert named[0].get("proposed_id") is None


def test_mock_model_renames_orders_to_ventes(monkeypatch):
    monkeypatch.setenv("DISCOVERY_MODEL_URL", "http://model:11434/v1")
    client = FakeClient(
        '{"domains":[{"id":"discovered_orders","name":"ventes","definition":"Commandes clients"}]}'
    )
    named = name_candidates([_candidate()], client=client)
    assert named[0]["name"] == "ventes"
    assert named[0]["proposed_id"] == "ventes"
    assert named[0]["id"] == "discovered_orders"
    assert named[0]["installable"] is False


def test_invented_stream_and_figure_are_ignored():
    named = apply_naming(
        [_candidate()],
        {
            "domains": [
                {
                    "id": "discovered_orders",
                    "name": "12.50",
                    "split_streams": ["public.invented"],
                }
            ]
        },
    )
    assert named[0]["name"] == "discovered orders"
    assert named[0]["streams"] == ["public.orders", "public.order_lines"]
