import base64
import hashlib
import hmac
import time
import xml.etree.ElementTree as ET  # noqa: S405, reads our own answer
from urllib.parse import parse_qs

import httpx
import pytest
from conftest import create, events, person, token

from awaz_api.config import Settings
from awaz_api.relay import Twilio, callable_number

FIRST, SECOND = "+919800000001", "+919800000002"


class Phones:
    """Records who was rung. `answers[phone]` is what each does: a digit, "hang up", or None to let it ring."""

    def __init__(self, **answers):
        self.rung = []
        self.answers = answers
        self.relay = None

    async def ring(self, call):
        self.rung.append(call["name"])
        does = self.answers.get(call["name"])
        if does == "breaks":
            raise httpx.ConnectError("no line")
        if does == "crashes":
            raise ValueError("bug")
        if does and does.isdigit():
            await self.relay.answered(call["token"])
            await self.relay.pressed(call["token"], does)
        if does != "1":
            await self.relay.ended(call["token"], answered=does is not None)


def start(make, phones, **more):
    api = make(provider=phones, relay_pause=0.05, relay="twilio", relay_numbers=(FIRST, SECOND), **more)
    phones.relay = api.app.state.relay
    return api


def settle(api, id, want, seconds=3):
    until = time.monotonic() + seconds
    while time.monotonic() < until:
        page = api.get(f"/v1/incidents/{id}").json()
        status = next((c["status"] for c in page["channels"] if c["channel"] == "caregiverCall"), None)
        if status == want:
            return page
        time.sleep(0.02)
    raise AssertionError(f"still {status}")


MITALI = {"name": "Mitali", "phone": FIRST}
RIA = {"name": "Ria", "phone": SECOND}


def test_the_first_who_presses_one_ends_it(make):
    phones = Phones(Mitali="1", Ria="1")
    api = start(make, phones)
    id, _ = create(api, calls=[person(**MITALI), person(**RIA)])
    page = settle(api, id, "delivered")
    assert phones.rung == ["Mitali"]
    assert page["timeline"][-1]["kind"] == "acknowledged" and page["timeline"][-1]["name"] == "Mitali"


@pytest.mark.parametrize("does", [None, "hang up", "2", "breaks"])
def test_no_answer_goes_to_the_next(make, does):
    phones = Phones(Mitali=does, Ria="1")
    api = start(make, phones)
    id, _ = create(api, calls=[person(**MITALI), person(**RIA)])
    settle(api, id, "delivered")
    assert phones.rung == ["Mitali", "Ria"]


def test_two_rounds_and_then_it_says_so(make):
    phones = Phones()
    api = start(make, phones)
    id, _ = create(api, calls=[person(**MITALI), person(**RIA)])
    settle(api, id, "failed")
    assert phones.rung == ["Mitali", "Ria"] * 2


def test_a_bug_in_the_line_is_shown_as_failed(make):
    api = start(make, Phones(Mitali="crashes"))
    id, _ = create(api, calls=[person(**MITALI)])
    settle(api, id, "failed")


def test_only_listed_numbers_are_rung(make):
    phones = Phones(Mitali="1", Ria="1")
    api = start(make, phones)
    id, _ = create(
        api, calls=[person(name="Stranger", phone="+919811111111"), person(name="112", phone="112"), person(**RIA)]
    )
    settle(api, id, "delivered")
    assert phones.rung == ["Ria"]


def test_calls_stop_when_the_incident_ends(make):
    phones = Phones()
    api = start(make, phones)
    api.app.state.relay.pause = 0.6
    id, _ = create(api, calls=[person(**MITALI)])
    settle(api, id, "retrying")
    events(api, id, {"type": "falseAlarm"})
    time.sleep(0.9)
    assert phones.rung == ["Mitali"]


def test_sending_again_does_not_ring_again(make):
    phones = Phones(Mitali="1")
    api = start(make, phones)
    calls = [person(**MITALI)]
    id, _ = create(api, calls=calls)
    settle(api, id, "delivered")
    create(api, id, calls=calls)
    time.sleep(0.1)
    assert phones.rung == ["Mitali"]


def test_a_restart_goes_on_ringing(make):
    before = make()  # no phone company: nothing rings
    id, _ = create(before, calls=[person(**MITALI)])
    phones = Phones(Mitali="1")
    build = start(make, phones)
    build.portal.call(lambda: build.app.state.relay.start(id))
    settle(build, id, "delivered")


def test_restarts_do_not_ring_everyone_again(make):
    phones = Phones()
    first = start(make, phones)
    id, _ = create(first, calls=[person(**MITALI)])
    settle(first, id, "failed")
    assert phones.rung == ["Mitali"] * 2
    again = Phones()
    start(make, again)
    time.sleep(0.3)
    assert again.rung == []


def test_pressing_one_after_the_end_promises_nothing(make):
    api = make(provider=Phones(), relay_pause=5, **LINE)
    who = person(language="en")
    id, _ = create(api, calls=[who])
    events(api, id, {"type": "falseAlarm"})
    assert "already over" in hook(api, f"{who['token']}/pressed", Digits="1").text
    assert "acknowledged" not in str(api.get(f"/v1/incidents/{id}").json()["timeline"])


@pytest.mark.parametrize("number", ["112", "+91112", "91112", "100", "108", "0112", "", "911", "+91 112", "00112", "+917233000100", "07570000100"])
def test_emergency_numbers_are_never_called_even_when_listed(number):
    assert not callable_number(number, (number,))


def test_a_listed_number_may_be_written_differently():
    assert callable_number("+91 98000-00001", (FIRST,))
    assert not callable_number("+91 98000-00002", (FIRST,))


def test_the_simulation_rings_nobody(make):
    api = make(relay="simulated")
    api.app.state.relay.provider.delay = 0.01
    api.app.state.relay.pause = 0.01
    id, _ = create(api, calls=[person(name="Mitali", phone="+91XXXXXXXXXX")])
    last = settle(api, id, "delivered")["timeline"][-1]
    assert (last["name"], last["pretend"]) == ("Mitali", True)


# --- Twilio, against a stand-in for its server --------------------------------------------------------------------

LINE = {
    "relay": "twilio",
    "relay_numbers": (FIRST,),
    "public_url": "https://awaz.invalid",
    "twilio_sid": "AC1",
    "twilio_token": "secret",
    "twilio_from": "+15005550006",
}


def signature(url, form):
    text = url + "".join(k + form[k] for k in sorted(form))
    return base64.b64encode(hmac.new(b"secret", text.encode(), hashlib.sha1).digest()).decode()


def hook(api, path, **form):
    url = f"/v1/relay/{path}"
    return api.post(url, data=form, headers={"X-Twilio-Signature": signature(LINE["public_url"] + url, form)})


def test_a_whole_call(make):
    asked = []

    def server(request: httpx.Request):
        asked.append((str(request.url), parse_qs(request.content.decode()), request.headers["authorization"]))
        return httpx.Response(201, json={"sid": "CA1"})

    provider = Twilio(Settings(**LINE), httpx.AsyncClient(transport=httpx.MockTransport(server)))
    api = make(provider=provider, relay_pause=0.05, **LINE)
    who = person(script="Arun <needs> help & more. Press 1.", language="hi")
    id, _ = create(api, calls=[who])
    settle(api, id, "sending")
    url, form, auth = asked[0]
    assert url == "https://api.twilio.com/2010-04-01/Accounts/AC1/Calls.json"
    assert form["To"] == [FIRST] and form["Url"] == [f"https://awaz.invalid/v1/relay/{who['token']}/script"]
    assert auth.startswith("Basic ")

    script = hook(api, f"{who['token']}/script", CallStatus="in-progress")
    tree = ET.fromstring(script.text)  # noqa: S314
    assert tree.find("Gather/Say").text == "Arun <needs> help & more. Press 1."
    assert tree.find("Gather/Say").get("language") == "hi-IN"
    assert tree.find("Gather").get("action").endswith(f"/{who['token']}/pressed")

    again = hook(api, f"{who['token']}/pressed", Digits="5")
    assert ET.fromstring(again.text).find("Gather") is not None  # noqa: S314
    thanks = hook(api, f"{who['token']}/pressed", Digits="1")
    assert ET.fromstring(thanks.text).find("Say") is not None  # noqa: S314
    hook(api, f"{who['token']}/ended", CallStatus="completed")
    settle(api, id, "delivered")


def test_webhooks_need_twilios_signature(make):
    api = make(provider=Phones(), relay_pause=0.05, **LINE)
    who = person()
    create(api, calls=[who])
    url = f"/v1/relay/{who['token']}/pressed"
    assert api.post(url, data={"Digits": "1"}).status_code == 403
    assert api.post(url, data={"Digits": "1"}, headers={"X-Twilio-Signature": "x"}).status_code == 403
    assert hook(api, f"{token()}/pressed", Digits="1").status_code == 404


def test_webhooks_are_closed_without_twilio(make):
    api = make(relay="simulated")
    who = person()
    create(api, calls=[who])
    assert api.post(f"/v1/relay/{who['token']}/pressed", data={"Digits": "1"}).status_code == 404


def test_twilio_needs_all_its_settings(tmp_path):
    from awaz_api.app import create_app

    with pytest.raises(RuntimeError):
        create_app(Settings(database=str(tmp_path / "x.db"), relay="twilio"))
