"""Sealing, erasing, the phone at the other end, dispatchers, limits, production."""

import sqlite3
import time
from datetime import timedelta

import pytest
from conftest import KEY, REPORT, create, events, person, token
from test_incidents import CONSOLE, later

from awaz_api import admin
from awaz_api.config import Settings
from awaz_api.people import hashed, matches
from awaz_api.seal import Seal, WrongKey, new_key
from awaz_api.store import Store, digest

PHONE = {"Authorization": f"Bearer {KEY}"}
PASSWORD = "a long password"


def page(api, id):
    return api.get(f"/v1/incidents/{id}").json()


# --- on disk ----------------------------------------------------------------------------------------------------------


def test_nothing_personal_can_be_read_from_the_files(api, tmp_path):
    who = person(name="Mitali", phone="+919800000001", script="Arun has chest pain")
    id, _ = create(api, calls=[who])
    events(api, id, {"type": "reply", "text": "third floor"})
    for file in tmp_path.iterdir():
        data = file.read_bytes()
        for word in ("Arun", "Mitali", "9800000001", "third floor", id, who["token"], KEY):
            assert word.encode() not in data, (file.name, word)


def test_the_data_does_not_open_with_another_key(make, tmp_path):
    make(data_key=new_key())
    with pytest.raises(WrongKey):
        make(data_key=new_key())
    with pytest.raises(WrongKey):
        Seal("short")


def test_a_row_does_not_open_in_the_place_of_another():
    seal = Seal(new_key())
    with pytest.raises(WrongKey):
        seal.open(seal.close({"a": 1}, "one"), "two")


def test_a_database_from_before_is_taken_over_and_sealed(tmp_path):
    import json

    path = tmp_path / "awaz.db"
    old = sqlite3.connect(path)
    old.executescript("""
      CREATE TABLE incident (id TEXT PRIMARY KEY, owner TEXT NOT NULL, version INTEGER NOT NULL, changed_at TEXT NOT NULL,
        closed_at TEXT, body TEXT NOT NULL);
      CREATE TABLE seen (incident TEXT NOT NULL, ref TEXT NOT NULL, PRIMARY KEY (incident, ref));
      CREATE TABLE call (token TEXT PRIMARY KEY, incident TEXT NOT NULL, position INTEGER NOT NULL, name TEXT NOT NULL,
        phone TEXT NOT NULL, language TEXT NOT NULL, script TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'waiting',
        attempts INTEGER NOT NULL DEFAULT 0);
    """)
    from awaz_api.store import now

    id, gone, call = token(), token(), token()
    body = {"id": id, "status": "active", "report": REPORT, "channels": [], "messages": [], "timeline": []}
    old.execute("INSERT INTO incident VALUES (?, ?, 7, ?, NULL, ?)", (id, digest(KEY), now(), json.dumps(body)))
    old.execute("INSERT INTO incident VALUES (?, ?, 2, ?, ?, '{}')", (gone, digest(KEY), now(), now()))
    old.execute("INSERT INTO call VALUES (?, ?, 0, 'Mitali', '+919800000001', 'bn', 'Arun', 'missed', 1)", (call, id))
    old.commit()
    old.close()
    store = Store(str(path), timedelta(hours=24), timedelta(hours=72), Seal(new_key()))
    assert store.get(id)["report"] == REPORT and store.get(id)["version"] == 7
    assert store.owns(id, KEY) and store.total() == 9
    assert store.call(call)["attempts"] == 1 and store.unfinished(2) == [id]
    from awaz_api.store import Expired

    with pytest.raises(Expired):
        store.get(gone)
    for file in tmp_path.iterdir():
        assert b"Arun" not in file.read_bytes(), file.name


def test_the_person_can_erase_it_at_once(api, tmp_path):
    id, _ = create(api, calls=[person()])
    before = api.get("/v1/dispatch", headers=CONSOLE).json()["version"]
    assert api.post(f"/v1/incidents/{id}/erase").status_code == 403
    assert api.post(f"/v1/incidents/{id}/erase", headers=PHONE).status_code == 204
    assert api.get(f"/v1/incidents/{id}").status_code == 410
    assert api.post(f"/v1/incidents/{id}/erase", headers=PHONE).status_code == 410
    # A console that waits for news hears of it.
    news = api.get(f"/v1/dispatch?after={before}", headers=CONSOLE).json()
    assert news["incidents"] == [] and news["version"] > before
    # The phone may still have been trying to make it.
    assert create(api, id)[1].status_code == 410


# --- the phone at the other end ----------------------------------------------------------------------------------------


def test_a_question_is_marked_when_the_phone_has_it(api):
    id, _ = create(api)
    api.post(f"/v1/incidents/{id}/questions", json={"text": "Breathing?", "ref": token()})
    first = api.get(f"/v1/incidents/{id}", headers=PHONE).json()
    assert "received" not in first["messages"][0]
    # Someone else who reads it proves nothing.
    api.get(f"/v1/incidents/{id}?after={first['version']}")
    assert "received" not in page(api, id)["messages"][0]
    # Asking for what comes after it does.
    api.get(f"/v1/incidents/{id}?after={first['version']}", headers=PHONE)
    now = page(api, id)
    assert now["messages"][0]["received"]
    # And that is the end of it: no version for the sake of a version.
    for _ in range(3):
        assert api.get(f"/v1/incidents/{id}?after={now['version']}", headers=PHONE).status_code == 204
    assert page(api, id)["version"] == now["version"]


def test_a_phone_that_falls_silent_is_noticed_and_so_is_its_return(api):
    store = api.app.state.store
    id, _ = create(api)
    ended, _ = create(api)
    events(api, ended, {"type": "close"})
    limit = timedelta(seconds=75)
    later(api, seconds=60)
    assert store.find_quiet(limit) == 0
    later(api, seconds=80)
    assert store.find_quiet(limit) == 1 and store.find_quiet(limit) == 0
    assert page(api, id)["phoneQuietSince"] and "phoneQuietSince" not in page(api, ended)
    events(api, id, {"type": "reply", "text": "Yes"})
    assert "phoneQuietSince" not in page(api, id)


def test_a_silent_phone_does_not_keep_the_data_for_longer(api):
    store = api.app.state.store
    id, _ = create(api)
    later(api, hours=71)
    store.find_quiet(timedelta(seconds=75))
    later(api, hours=73)
    assert api.get(f"/v1/incidents/{id}").status_code == 410


def test_nobody_is_called_silent_for_the_time_the_server_was_off(make):
    first = make()
    create(first)
    later(first, seconds=100)
    assert first.app.state.store.find_quiet(timedelta(seconds=75)) == 1
    second = make()
    create(second)
    assert second.app.state.store.find_quiet(timedelta(seconds=0.5)) == 0


# --- helpers ----------------------------------------------------------------------------------------------------------


def test_two_helpers_are_two_and_one_pressing_twice_is_one(api):
    id, _ = create(api)
    ria, sam = token(), token()
    mine = [api.post(f"/v1/incidents/{id}/going", json={"name": "Ria", "ref": ria}).json()["helper"] for _ in range(2)]
    api.post(f"/v1/incidents/{id}/going", json={"ref": sam})
    going = [e for e in page(api, id)["timeline"] if e["kind"] == "acknowledged"]
    assert [e.get("name") for e in going] == ["Ria", None]
    assert mine == [going[0]["helper"]] * 2 and ria not in str(going)


def test_nobody_can_flood_the_phone_with_questions(api):
    id, _ = create(api)
    codes = [
        api.post(f"/v1/incidents/{id}/questions", json={"text": "?", "ref": token()}).status_code for _ in range(20)
    ]
    assert codes.count(200) == 12 and codes[-1] == 429


def test_many_phones_behind_one_address_do_not_block_each_other(api):
    id, _ = create(api)
    for _ in range(300):
        api.get(f"/v1/incidents/{token()}")
    assert api.get(f"/v1/incidents/{token()}").status_code == 429
    assert api.get(f"/v1/incidents/{id}").status_code == 200
    assert events(api, id, {"type": "reply", "text": "Yes"}).status_code == 200


# --- dispatchers ------------------------------------------------------------------------------------------------------


@pytest.fixture
def desk(make):
    api = make(dispatch_key="")
    api.app.state.store.set_dispatcher("Asha", hashed(PASSWORD))
    return api


def sign_in(api, name="Asha", password=PASSWORD):
    return api.post("/v1/dispatch/session", json={"name": name, "password": password})


def test_a_password_is_kept_only_as_a_hash():
    assert PASSWORD not in hashed(PASSWORD) and hashed(PASSWORD) != hashed(PASSWORD)
    assert matches(PASSWORD, hashed(PASSWORD)) and not matches("another one", hashed(PASSWORD))


def test_a_dispatcher_signs_in_takes_asks_closes_and_leaves(desk):
    id, _ = create(desk)
    assert desk.get("/v1/dispatch").status_code == 401
    me = {"Authorization": f"Bearer {sign_in(desk).json()['token']}"}
    assert len(desk.get("/v1/dispatch", headers=me).json()["incidents"]) == 1
    for _ in range(2):
        assert desk.post(f"/v1/dispatch/{id}/take", headers=me).status_code == 200
    desk.post(f"/v1/dispatch/{id}/questions", json={"text": "Which floor?", "ref": token()}, headers=me)
    assert desk.post(f"/v1/dispatch/{id}/close", json={"falseAlarm": True}).status_code == 401
    desk.post(f"/v1/dispatch/{id}/close", json={"falseAlarm": True}, headers=me)
    now = page(desk, id)
    assert now["takenBy"] == "Asha" and now["status"] == "falseAlarm"
    assert [e["kind"] for e in now["timeline"]] == ["created", "taken", "question", "falseAlarm"]
    assert desk.post(f"/v1/dispatch/{id}/take", headers=me).status_code == 409
    assert desk.post("/v1/dispatch/session/end", headers=me).status_code == 204
    assert desk.get("/v1/dispatch", headers=me).status_code == 401
    record = desk.app.state.store.record()
    assert [r["did"] for r in record] == ["signed in", "took", "took", "asked", "marked as a false alarm", "signed out"]
    assert "floor" not in str(record) and id not in str(record)


def test_a_session_ends_after_a_shift_and_when_someone_is_taken_out(desk):
    me = {"Authorization": f"Bearer {sign_in(desk).json()['token']}"}
    later(desk, hours=11)
    assert desk.get("/v1/dispatch", headers=me).status_code == 200
    later(desk, hours=13)
    assert desk.get("/v1/dispatch", headers=me).status_code == 401
    later(desk, hours=0)
    me = {"Authorization": f"Bearer {sign_in(desk).json()['token']}"}
    desk.app.state.store.set_dispatcher("Asha", None)
    assert desk.get("/v1/dispatch", headers=me).status_code == 404


def test_guessing_a_password_is_stopped(desk):
    assert sign_in(desk, name="Nobody").status_code == 401
    codes = [sign_in(desk, password=f"wrong password {i}").status_code for i in range(10)]
    assert codes[0] == 401 and codes[-1] == 429
    assert sign_in(desk).status_code == 429


def test_signing_in_does_not_hold_up_an_emergency(desk):
    import threading

    threads = [threading.Thread(target=sign_in, args=(desk,)) for _ in range(4)]
    for t in threads:
        t.start()
    began = time.monotonic()
    assert create(desk)[1].status_code == 201
    assert time.monotonic() - began < 1
    for t in threads:
        t.join()


# --- running it -------------------------------------------------------------------------------------------------------


def test_production_does_not_start_half_set_up():
    bare = Settings(production=True, dispatch_key="x", relay="simulated", web_origins=("http://a",))
    assert len(bare.problems()) == 5
    good = Settings(production=True, data_key=new_key(), public_url="https://a", web_origins=("https://b",))
    assert good.problems() == []
    assert Settings().problems() == []
    assert Settings(relay="twilio").problems()


def test_ready_and_metrics(make):
    api = make(metrics_key="look")
    create(api)
    assert api.get("/readyz").status_code == 200
    assert api.get("/metrics").status_code == 404
    seen = api.get("/metrics", headers={"Authorization": "Bearer look"}).text
    assert "awaz_incidents_open 1" in seen and "Arun" not in seen


def test_the_admin_command(tmp_path, monkeypatch, capsys):
    import io

    monkeypatch.setenv("AWAZ_DB", str(tmp_path / "a.db"))
    monkeypatch.setattr("sys.stdin", io.StringIO("short\n"))
    assert admin.main(["add-dispatcher", "Asha"]) == 1
    monkeypatch.setattr("sys.stdin", io.StringIO(PASSWORD + "\n"))
    assert admin.main(["add-dispatcher", "Asha"]) == 0
    capsys.readouterr()
    admin.main(["dispatchers"])
    assert capsys.readouterr().out == "Asha\n"
    assert admin.main(["remove-dispatcher", "Asha"]) == 0 and admin.main(["remove-dispatcher", "Asha"]) == 1
    assert admin.main(["check"]) == 0
    admin.main(["record"])
    assert "removed Asha" in capsys.readouterr().out
