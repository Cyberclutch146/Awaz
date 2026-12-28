import copy
import logging
import threading
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path

from conftest import DISPATCH, KEY, REPORT, create, events, person, token

CONSOLE = {"Authorization": f"Bearer {DISPATCH}"}


def test_the_link_shows_what_the_phone_sent(api):
    id, answer = create(api)
    assert answer.status_code == 201
    page = api.get(f"/v1/incidents/{id}").json()
    assert page["report"] == REPORT
    assert page["status"] == "active"
    assert "key" not in str(page) and KEY not in str(page)


def test_sending_twice_makes_one_incident(api):
    id, _ = create(api)
    assert create(api, id)[1].status_code == 200
    assert len(api.get("/v1/dispatch", headers=CONSOLE).json()["incidents"]) == 1


def test_nobody_can_take_over_a_link(api):
    id, _ = create(api)
    assert create(api, id, key="someone-elses-key-0123456789")[1].status_code == 409
    assert events(api, id, {"type": "close"}, key="wrong").status_code == 403
    assert (
        api.post(f"/v1/incidents/{id}/events", json={"events": [{"type": "close", "ref": token()}]}).status_code == 403
    )


def test_a_report_outside_the_schema_is_refused_without_repeating_it(api):
    report = copy.deepcopy(REPORT)
    report["medical"]["conditions"] = ["x" * 201]
    report["secret_extra"] = "HIV"
    _, answer = create(api, report=report)
    assert answer.status_code == 422
    assert "HIV" not in answer.text and "xxx" not in answer.text
    bad = api.post("/v1/incidents", json={"id": token(), "key": KEY, "report": REPORT, "diagnosis": "HIV"})
    assert bad.status_code == 422 and "HIV" not in bad.text


def test_one_bad_request_does_not_stop_the_others(api):
    who = person()
    assert create(api, calls=[who, who])[1].status_code == 422
    first, _ = create(api, calls=[who])
    # The same call token in someone else's incident.
    assert create(api, calls=[who])[1].status_code == 409
    assert create(api)[1].status_code == 201
    assert events(api, first, {"type": "reply", "text": "Yes"}).status_code == 200


def test_an_odd_time_does_not_stop_the_console(api):
    for odd in ("2026-12-28T10:00:00z", "2026-12-28T10:00:60Z", "0001-01-01T00:00:00+14:00"):
        create(api, report={**REPORT, "created_at": odd})
    create(api)
    assert api.get("/v1/dispatch", headers=CONSOLE).status_code == 200


def test_a_short_link_is_refused(api):
    assert create(api, id="8KqZ")[1].status_code == 422
    assert api.get("/v1/incidents/8KqZ").status_code == 422
    assert api.get(f"/v1/incidents/{token()}").status_code == 404


def test_question_and_answer(api):
    id, _ = create(api)
    ref = token()
    for _ in range(2):  # the second is the browser trying again
        assert api.post(f"/v1/incidents/{id}/questions", json={"text": "Breathing?", "ref": ref}).status_code == 200
    events(api, id, {"type": "reply", "text": "Yes"})
    page = api.get(f"/v1/incidents/{id}").json()
    assert [(m["from"], m["text"]) for m in page["messages"]] == [("caregiver", "Breathing?"), ("user", "Yes")]
    assert [e["kind"] for e in page["timeline"]] == ["created", "question", "reply"]


def test_repeated_phone_events_count_once(api):
    id, _ = create(api)
    ref = token()
    for _ in range(3):
        events(api, id, {"type": "reply", "text": "No", "ref": ref})
    assert len(api.get(f"/v1/incidents/{id}").json()["messages"]) == 1


def test_the_phone_says_what_got_through(api):
    id, _ = create(api)
    events(
        api,
        id,
        {"type": "channel", "channel": "sms112", "status": "sending"},
        {"type": "channel", "channel": "sms112", "status": "failed"},
        {"type": "channel", "channel": "sms112", "status": "delivered"},
        {"type": "location", "lat": 22.5, "lon": 88.3, "accuracy_m": 8},
    )
    page = api.get(f"/v1/incidents/{id}").json()
    assert {"channel": "sms112", "status": "delivered"} in page["channels"]
    assert [e["kind"] for e in page["timeline"]] == ["created", "failed", "delivered", "moved"]
    assert page["report"]["location"]["lat"] == 22.5
    # The phone cannot claim what only the server knows.
    assert events(api, id, {"type": "channel", "channel": "caregiverCall", "status": "delivered"}).status_code == 422


def test_going_counts_once(api):
    id, _ = create(api)
    api.post(f"/v1/incidents/{id}/going")
    api.post(f"/v1/incidents/{id}/going")
    assert [e["kind"] for e in api.get(f"/v1/incidents/{id}").json()["timeline"]] == ["created", "acknowledged"]


def test_nothing_is_added_after_the_end(api):
    id, _ = create(api)
    assert events(api, id, {"type": "falseAlarm"}).json()["status"] == "falseAlarm"
    assert events(api, id, {"type": "reply", "text": "late"}, {"type": "close"}).json()["status"] == "falseAlarm"
    assert api.post(f"/v1/incidents/{id}/questions", json={"text": "Hello?", "ref": token()}).status_code == 409
    assert api.post(f"/v1/incidents/{id}/going").status_code == 409
    assert api.get(f"/v1/incidents/{id}").json()["messages"] == []


def test_waiting_returns_as_soon_as_something_happens(api):
    id, _ = create(api)
    version = api.get(f"/v1/incidents/{id}").json()["version"]
    assert api.get(f"/v1/incidents/{id}?after={version}").status_code == 204
    began = time.monotonic()
    assert api.get(f"/v1/incidents/{id}?after={version}&wait=0.3").status_code == 204
    assert 0.25 < time.monotonic() - began < 2
    threading.Timer(0.3, lambda: events(api, id, {"type": "reply", "text": "Yes"})).start()
    began = time.monotonic()
    page = api.get(f"/v1/incidents/{id}?after={version}&wait=10")
    assert page.json()["messages"][0]["text"] == "Yes"
    assert time.monotonic() - began < 3


def test_the_console_needs_its_key(make):
    api = make()
    id, _ = create(api)
    assert api.get("/v1/dispatch").status_code == 401
    assert api.get("/v1/dispatch", headers={"Authorization": "Bearer nope"}).status_code == 401
    all_ = api.get("/v1/dispatch", headers=CONSOLE).json()
    assert [i["id"] for i in all_["incidents"]] == [id]
    ask = {"text": "Which floor?", "ref": token()}
    assert api.post(f"/v1/dispatch/{id}/questions", json=ask).status_code == 401
    assert api.post(f"/v1/dispatch/{id}/questions", json=ask, headers=CONSOLE).status_code == 200
    assert api.get(f"/v1/incidents/{id}").json()["messages"][0]["from"] == "dispatcher"
    news = api.get(f"/v1/dispatch?after={all_['version']}", headers=CONSOLE)
    assert news.status_code == 200


def test_without_a_key_there_is_no_console(tmp_path):
    from fastapi.testclient import TestClient

    from awaz_api.app import create_app
    from awaz_api.config import Settings

    api = TestClient(create_app(Settings(database=str(tmp_path / "x.db"))))
    assert api.get("/v1/dispatch", headers={"Authorization": "Bearer "}).status_code == 404


def later(api, **hours):
    api.app.state.store.clock = lambda: (datetime.now(UTC) + timedelta(**hours)).isoformat(timespec="milliseconds")


def test_links_expire_a_day_after_the_end_and_everything_is_forgotten(api):
    id, _ = create(api)
    events(api, id, {"type": "close"})
    later(api, hours=23)
    assert api.get(f"/v1/incidents/{id}").status_code == 200
    later(api, hours=25)
    assert api.get(f"/v1/incidents/{id}").status_code == 410
    assert api.get(f"/v1/incidents/{id}").status_code == 410
    assert api.get("/v1/dispatch", headers=CONSOLE).json()["incidents"] == []
    # Not in the database file, and not in the log beside it.
    for file in Path(api.app.state.store.db.execute("PRAGMA database_list").fetchone()["file"]).parent.iterdir():
        assert b"Arun" not in file.read_bytes(), file.name


def test_an_open_incident_nobody_touches_is_forgotten_after_three_days(api):
    id, _ = create(api)
    later(api, hours=71)
    assert api.get(f"/v1/incidents/{id}").status_code == 200
    later(api, hours=73)
    assert api.get(f"/v1/incidents/{id}").status_code == 410


def test_incidents_survive_a_restart(make):
    first = make()
    id, _ = create(first)
    events(first, id, {"type": "reply", "text": "Yes"})
    assert make().get(f"/v1/incidents/{id}").json()["messages"][0]["text"] == "Yes"


def test_too_much_is_refused(api):
    assert api.post("/v1/incidents", content=b"x" * 70_000).status_code == 413
    codes = {api.get(f"/v1/incidents/{token()}").status_code for _ in range(300)}
    assert codes == {404, 429}
    assert api.get("/healthz").status_code == 200


def test_a_body_without_a_length_is_refused(api):
    def drip():
        for _ in range(70):
            yield b"x" * 1024

    assert api.post("/v1/incidents", content=drip()).status_code == 411


def test_nothing_personal_is_logged(api, caplog):
    caplog.set_level(logging.DEBUG)
    id, _ = create(api)
    events(api, id, {"type": "reply", "text": "my chest"})
    api.get(f"/v1/incidents/{id}")
    logged = "\n".join(r.getMessage() for r in caplog.records if not r.name.startswith(("httpx", "httpcore")))
    for word in ("Arun", "stroke", "my chest", id, KEY):
        assert word not in logged


def test_answers_are_not_cached_or_indexed(api):
    id, _ = create(api)
    headers = api.get(f"/v1/incidents/{id}").headers
    assert headers["cache-control"] == "no-store" and headers["x-robots-tag"] == "noindex"
