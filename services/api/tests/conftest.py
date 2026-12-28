import json
import secrets
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from awaz_api.app import create_app
from awaz_api.config import Settings

REPORT = json.loads((Path(__file__).parent / "report.json").read_text())
KEY = "phone-key-0123456789abcdef"
DISPATCH = "console-key"


def token() -> str:
    return secrets.token_urlsafe(16)


@pytest.fixture
def make(tmp_path):
    """A running server. `make(relay="simulated")` changes a setting."""
    opened = []

    def build(provider=None, relay_pause=None, **changes):
        settings = Settings(**{"database": str(tmp_path / "awaz.db"), "dispatch_key": DISPATCH, **changes})
        client = TestClient(create_app(settings, provider, relay_pause))
        client.__enter__()
        opened.append(client)
        return client

    yield build
    for client in opened:
        client.__exit__(None, None, None)


@pytest.fixture
def api(make):
    return make()


def person(name="Mitali", phone="+919800000001", language="bn", script="Press 1."):
    return {"token": token(), "name": name, "phone": phone, "language": language, "script": script}


def create(api, id=None, calls=(), report=REPORT, key=KEY):
    id = id or token()
    answer = api.post("/v1/incidents", json={"id": id, "key": key, "report": report, "calls": list(calls)})
    return id, answer


def events(api, id, *list_, key=KEY):
    batch = [{"ref": token(), **e} for e in list_]
    return api.post(f"/v1/incidents/{id}/events", json={"events": batch}, headers={"Authorization": f"Bearer {key}"})
