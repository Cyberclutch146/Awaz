import base64
import hashlib
import hmac
import time
import xml.etree.ElementTree as ET  # noqa: S405, reads our own answer
from urllib.parse import parse_qs

import httpx
import pytest
from conftest import KEY, create, events, person, token

from awaz_api.config import Settings
from awaz_api.relay import Twilio, callable_number

FIRST, SECOND = "+919800000001", "+919800000002"


class Phones:
    """Records who was rung. `answers[phone]` is what each does: a digit, "hang up", or None to let it ring."""

    def __init__(self, **answers):
        self.rung = []
        self.stopped = []
        self.texts = []
        self.no_texts = False
        self.answers = answers
        self.relay = None

    async def stop(self, call):
        self.stopped.append((call["name"], call["status"], call["sid"]))

    async def text(self, phone, words):
        if self.no_texts:
            raise httpx.ConnectError("no line")
        self.texts.append((phone, words))

    async def ring(self, call):
        self.rung.append(call["name"])
        does = self.answers.get(call["name"])
        if does in ("rings on", "listens"):
            if does == "listens":
                await self.relay.answered(call["token"])
            return "CA1"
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


@pytest.mark.parametrize(
    "number",
    ["112", "+91112", "91112", "100", "108", "0112", "", "911", "+91 112", "00112", "+917233000100", "07570000100"],
)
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


def wait_for(ready, seconds=3):
    until = time.monotonic() + seconds
    while not ready():
        assert time.monotonic() < until, "it never happened"
        time.sleep(0.02)


@pytest.mark.parametrize(("does", "status"), [("rings on", "ringing"), ("listens", "talking")])
def test_a_mistake_stops_the_call_that_is_going_on(make, does, status):
    phones = Phones(Mitali=does, Ria="1")
    api = start(make, phones)
    id, _ = create(api, calls=[person(**MITALI), person(**RIA)])
    wait_for(lambda: phones.rung)
    time.sleep(0.1)
    events(api, id, {"type": "falseAlarm"})
    wait_for(lambda: phones.stopped)
    assert phones.stopped == [("Mitali", status, "CA1")] and phones.rung == ["Mitali"]


def test_whoever_answers_after_the_end_hears_that_it_is_over(make):
    api = make(provider=Phones(Mitali="rings on"), relay_pause=5, **LINE)
    who = person(language="en", script="Arun has chest pain.")
    id, _ = create(api, calls=[who])
    assert "chest pain" in hook(api, f"{who['token']}/script").text
    events(api, id, {"type": "falseAlarm"})
    heard = hook(api, f"{who['token']}/script").text
    assert "already over" in heard and "chest pain" not in heard
    assert "already over" in hook(api, f"{who['token']}/pressed", Digits="2").text


def test_one_number_is_not_rung_without_end(make):
    phones = Phones()
    api = start(make, phones, per_number=3)
    for _ in range(3):
        id, _ = create(api, calls=[person(**MITALI)])
        settle(api, id, "failed")
    assert phones.rung == ["Mitali"] * 3


def test_twilio_can_stop_and_write():
    sent = []

    def answer(request):
        sent.append((request.url.path, {k: v[0] for k, v in parse_qs(request.content.decode()).items()}))
        return httpx.Response(201, json={"sid": "CA9"})

    import asyncio

    async def go():
        line = Twilio(
            Settings(twilio_sid="AC1", twilio_token="t", twilio_from="+15550100", public_url="https://x"),
            httpx.AsyncClient(transport=httpx.MockTransport(answer)),
        )
        call = {"token": token(), "phone": FIRST, "language": "en", "status": "ringing", "sid": "CA9"}
        assert await line.ring(call) == "CA9"
        await line.stop(call)
        await line.stop({**call, "status": "talking"})
        await line.stop({**call, "sid": None})
        await line.text(FIRST, "Hello")

    asyncio.run(go())
    base = "/2010-04-01/Accounts/AC1"
    assert [p for p, _ in sent] == [
        f"{base}/Calls.json",
        f"{base}/Calls/CA9.json",
        f"{base}/Calls/CA9.json",
        f"{base}/Messages.json",
    ]
    assert sent[1][1] == {"Status": "completed"} and "already over" in sent[2][1]["Twiml"]
    assert sent[3][1] == {"To": FIRST, "From": "+15550100", "Body": "Hello"}


# --- the server writes when the phone cannot --------------------------------------------------------------------------

TEXTS = {"first": "Arun needs help", "ok": "Arun is OK", "falseAlarm": "It was a mistake"}


def with_texts(**who):
    return {**person(**who), "texts": TEXTS}


def write(api):
    api.portal.call(api.app.state.relay.write)


def told(status, name=None):
    return {"type": "channel", "channel": "caregiverSms", "status": status, "name": name}


def test_the_server_writes_when_the_phone_says_nothing(make):
    phones = Phones()
    api = start(make, phones, text_after_seconds=0.1)
    id, _ = create(api, calls=[with_texts(**MITALI), with_texts(**RIA), person(name="Old", phone=FIRST)])
    events(api, id, told("delivered", "Ria"))
    time.sleep(0.15)
    write(api)
    write(api)
    assert phones.texts == [(FIRST, "Arun needs help")]
    sent = [e for e in api.get(f"/v1/incidents/{id}").json()["timeline"] if e.get("server")]
    assert [e["name"] for e in sent] == ["Mitali"]
    events(api, id, {"type": "falseAlarm"})
    write(api)
    write(api)
    # Ria hears the end from the phone, as she heard the beginning.
    assert phones.texts[1:] == [(FIRST, "It was a mistake")]


def test_the_server_writes_at_once_when_the_phone_says_that_it_cannot(make):
    phones = Phones()
    api = start(make, phones, text_after_seconds=1000)
    id, _ = create(api, calls=[with_texts(**MITALI)])
    write(api)
    assert phones.texts == []
    events(api, id, told("failed"))
    phones.no_texts = True
    write(api)
    phones.no_texts = False
    write(api)  # not yet: it waits a little after a failure
    assert phones.texts == []
    api.app.state.relay.again.clear()
    write(api)
    assert len(phones.texts) == 1


def test_two_contacts_with_one_first_name_are_two(make):
    phones = Phones()
    api = start(make, phones, text_after_seconds=0)
    id, _ = create(api, calls=[with_texts(**MITALI), with_texts(name="Mitali", phone=SECOND)])
    events(api, id, told("delivered", "Mitali"))
    time.sleep(0.01)
    write(api)
    assert [p for p, _ in phones.texts] == [SECOND]


def test_the_server_writes_only_to_listed_numbers_and_never_to_112(make):
    phones = Phones()
    api = start(make, phones, text_after_seconds=0)
    create(
        api,
        calls=[
            with_texts(name="x", phone="+919811111111"),
            with_texts(name="y", phone="112"),
            with_texts(name="z", phone="+917233000100"),
        ],
    )
    time.sleep(0.01)
    write(api)
    assert phones.texts == []


def test_nothing_is_written_after_the_end_to_someone_who_heard_nothing(make):
    phones = Phones()
    api = start(make, phones, text_after_seconds=0.2)
    id, _ = create(api, calls=[with_texts(**MITALI)])
    events(api, id, {"type": "close"})
    time.sleep(0.25)
    write(api)
    assert phones.texts == []


def test_erasing_stops_the_call_that_is_going_on(make):
    phones = Phones(Mitali="rings on")
    api = start(make, phones)
    id, _ = create(api, calls=[person(**MITALI), person(**RIA)])
    wait_for(lambda: phones.rung)
    time.sleep(0.1)
    api.post(f"/v1/incidents/{id}/erase", headers={"Authorization": f"Bearer {KEY}"})
    wait_for(lambda: phones.stopped)
    assert phones.stopped == [("Mitali", "ringing", "CA1")] and phones.rung == ["Mitali"]
