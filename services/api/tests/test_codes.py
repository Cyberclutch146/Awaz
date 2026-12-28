"""Codes for making reports, test reports, and ringing people who are not on the list."""

import asyncio
import sqlite3
from datetime import datetime, timedelta
from functools import partial

import pytest
from conftest import KEY, REPORT, create, person, token

from awaz_api import admin
from awaz_api.app import create_app
from awaz_api.config import Settings
from awaz_api.relay import callable_number
from awaz_api.seal import new_key
from awaz_api.store import new_code, tidy_code


def report(api, code="", id=None, **more):
    body = {"id": id or token(), "key": KEY, "report": REPORT, **more}
    return api.post("/v1/incidents", json=body, headers={"Authorization": f"Bearer {code}"})


def add(api, code="ABCD-EFGH-JKMN", name="Arun", until=None, per_day=10):
    api.app.state.store.add_code(name, code, until, per_day)
    return code


def test_without_codes_nothing_changes(api):
    assert api.get("/v1/code").status_code == 204
    assert create(api)[1].status_code == 201


def test_a_report_needs_a_code_that_works(make):
    api = make(codes=True)
    code = add(api)
    assert [report(api, c).status_code for c in ("", "ABCD-EFGH-JKMM", code)] == [403, 403, 201]
    assert api.get("/v1/code").status_code == 403
    assert api.get("/v1/code", headers={"Authorization": f"Bearer {code}"}).status_code == 204


def test_a_refused_report_leaves_nothing_behind(make):
    api = make(codes=True, relay="simulated")
    id = token()
    assert report(api, "no", id, calls=[person()]).status_code == 403
    assert api.get(f"/v1/incidents/{id}").status_code == 404
    assert not api.app.state.store.calls(id)


def test_however_it_is_typed(make):
    api = make(codes=True)
    add(api, "0123-ABCD-1111")
    assert report(api, "o123 abcd ilIL").status_code == 201


def test_a_withdrawn_code_ends_at_once_but_not_what_it_began(make):
    api = make(codes=True)
    code, id = add(api), token()
    assert report(api, code, id).status_code == 201
    assert api.app.state.store.remove_code("Arun")
    assert report(api, code).status_code == 403
    # The phone did not hear the first answer and asks again.
    assert report(api, code, id).status_code == 200


def test_a_code_ends_on_its_day(make):
    api = make(codes=True)
    store = api.app.state.store
    at = datetime.fromisoformat(store.clock())
    code = add(api, until=(at + timedelta(days=2)).isoformat(timespec="milliseconds"))
    assert report(api, code).status_code == 201
    store.clock = lambda: (at + timedelta(days=3)).isoformat(timespec="milliseconds")
    assert report(api, code).status_code == 403


def test_so_many_reports_a_day_and_repeats_do_not_count(make):
    api = make(codes=True)
    code, id = add(api, per_day=2), token()
    assert [report(api, code, i).status_code for i in (id, id, id, None, None)] == [201, 200, 200, 201, 403]
    store = api.app.state.store
    assert store.codes()[0]["today"] == 2
    # One person's limit is not another's.
    assert report(api, add(api, "ZZZZ-ZZZZ-ZZZZ", "Rina")).status_code == 201
    later = (datetime.fromisoformat(store.clock()) + timedelta(hours=25)).isoformat(timespec="milliseconds")
    store.clock = lambda: later
    assert report(api, code).status_code == 201


def test_the_code_is_not_in_the_database(make, tmp_path):
    api = make(codes=True)
    report(api, add(api))
    kept = b"".join(f.read_bytes() for f in tmp_path.glob("awaz.db*"))
    assert b"ABCD-EFGH" not in kept and b"ABCDEFGHJKMN" not in kept


def test_production_always_asks():
    assert Settings(production=True).needs_code
    assert not Settings().needs_code


def test_codes_are_random_and_readable():
    codes = {new_code() for _ in range(500)}
    assert len(codes) == 500
    assert all(len(c) == 14 and tidy_code(c) == c.replace("-", "") for c in codes)


def test_the_operator_makes_lists_and_withdraws(tmp_path, monkeypatch, capsys):
    monkeypatch.setenv("AWAZ_DB", str(tmp_path / "a.db"))
    assert admin.main(["add-code", "Arun", "--days", "30", "--per-day", "3"]) == 0
    code = capsys.readouterr().out.strip()
    assert admin.main(["codes"]) == 0
    line = capsys.readouterr().out.strip().split("\t")
    assert line[0] == "Arun" and line[2:] == ["0", "3"] and code not in line
    assert admin.main(["add-code", "Arun", "--days", "0"]) == 2
    assert admin.main(["remove-code", "Arun"]) == 0
    assert admin.main(["remove-code", "Arun"]) == 1


def test_a_database_from_before_codes_is_kept(make, tmp_path):
    api = make()
    id, _ = create(api)
    api.app.state.store.db.execute("DROP TABLE code")
    api.app.state.store.db.execute("PRAGMA user_version = 2")
    again = make(codes=True)
    assert again.get(f"/v1/incidents/{id}").status_code == 200
    assert report(again, add(again)).status_code == 201
    assert sqlite3.connect(tmp_path / "awaz.db").execute("PRAGMA user_version").fetchone()[0] == 3


def test_a_test_report_says_so(api):
    id = token()
    report(api, id=id, test=True)
    assert api.get(f"/v1/incidents/{id}").json()["test"] is True
    other, _ = create(api)
    assert "test" not in api.get(f"/v1/incidents/{other}").json()


@pytest.mark.parametrize(
    ("phone", "anyone", "may"),
    [
        ("+919800000001", False, False),
        ("+919800000001", True, True),
        ("+919800000002", False, True),
        ("+14155550100", True, False),
        ("+911234567890", True, False),
        ("+917233000100", True, False),
        ("+917570000100", True, False),
        ("112", True, False),
        ("+91112", True, False),
        ("+9198000000019", True, False),
        ("+919800000001\n", True, False),
        ("", True, False),
    ],
)
def test_who_may_be_rung(phone, anyone, may):
    assert callable_number(phone, ("+919800000002",), anyone) is may


class Phones:
    def __init__(self):
        self.rung = []

    async def ring(self, call):
        self.rung.append(call["phone"])

    async def stop(self, call):
        pass

    async def text(self, phone, words):
        self.rung.append(phone)


@pytest.mark.parametrize(("test", "rung"), [(False, ["+919800000001"]), (True, [])])
def test_a_test_build_never_makes_the_server_ring_a_stranger(make, test, rung):
    phones = Phones()
    api = make(phones, relay="twilio", relay_anyone=True, production=True, dispatch_key="")
    id = token()
    assert report(api, add(api), id, calls=[person()], test=test).status_code == 201
    for _ in range(50):
        if api.app.state.store.calls(id)[0]["status"] != "waiting":
            break
        api.get("/healthz")
    assert phones.rung == rung


def test_ringing_anyone_is_only_for_production():
    with pytest.raises(RuntimeError, match="AWAZ_RELAY_ANYONE"):
        create_app(Settings(database=":memory:", relay_anyone=True))
    assert not Settings(
        production=True, relay_anyone=True, data_key=new_key(), public_url="https://a.example",
        web_origins=("https://b.example",),
    ).problems()  # fmt: skip


def test_only_the_pages_of_that_incident_are_woken(api):
    """And a page left open leaves nothing behind."""
    store = api.app.state.store
    one, _ = create(api)
    two, _ = create(api)
    looked = []

    async def main():
        def ready(id):
            looked.append(id)
            return store.version(id) > 1

        waiting = [asyncio.create_task(store.wait_until(partial(ready, id), 0.3, id)) for id in (one, two)]
        await asyncio.sleep(0.05)
        store.change(one, lambda body, at: body.update(takenBy="Asha"))
        return await asyncio.gather(*waiting)

    assert asyncio.run(main()) == [True, False]
    assert looked == [one, two, one]
    assert not store._bells
