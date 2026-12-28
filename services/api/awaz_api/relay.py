"""Rings the caregivers one after another, reads the report out, and waits for someone to press 1.
Writes to them as well when their phone cannot."""

import asyncio
import base64
import hashlib
import hmac
import logging
import re
import time
from contextlib import suppress
from datetime import timedelta
from typing import Protocol
from xml.sax.saxutils import escape

import httpx

from . import incident as inc
from .config import Settings
from .store import Expired, Missing, Store

log = logging.getLogger("awaz.relay")

RINGS_SECONDS = 25
# From the first ring to the last word of the report, heard twice.
ANSWER_SECONDS = 120
ROUNDS = 2
PAUSE_SECONDS = 20
VOICES = {
    "en": ("en-IN", "Polly.Kajal-Neural"),
    "hi": ("hi-IN", "Polly.Kajal-Neural"),
    "bn": ("bn-IN", "Google.bn-IN-Standard-A"),
}
THANKS = {
    "en": "Thank you. The person has been told that you are going.",
    "bn": "ধন্যবাদ। আপনি যাচ্ছেন, তাঁকে জানানো হয়েছে।",
    "hi": "धन्यवाद। उन्हें बता दिया गया है कि आप जा रहे हैं।",
}
OVER = {
    "en": "Thank you. This emergency is already over. Nobody needs to go.",
    "bn": "ধন্যবাদ। এই জরুরি অবস্থা শেষ হয়ে গেছে। কাউকে যেতে হবে না।",
    "hi": "धन्यवाद। यह आपात स्थिति खत्म हो चुकी है। किसी को जाने की ज़रूरत नहीं है।",
}
# Never called, whatever the settings say: this service speaks to caregivers, not to the emergency services.
EMERGENCY = {"100", "101", "102", "103", "104", "108", "112", "911", "999", "1090", "1091", "1098"}
# UP-112's own numbers for SMS and WhatsApp look like ordinary mobile numbers. See docs/regions.md.
LONG_EMERGENCY = ("7233000100", "7570000100")


def callable_number(phone: str, allowed: tuple[str, ...], anyone: bool = False) -> bool:
    """`anyone` lets Indian mobile numbers through that are not on the list, and nothing else."""
    digits = "".join(c for c in phone if c.isdigit())
    if digits.endswith(LONG_EMERGENCY):
        return False
    if len(digits) < 8 or digits in EMERGENCY or any(digits.endswith(e) and len(digits) <= 5 for e in EMERGENCY):
        return False
    if anyone and re.fullmatch(r"\+91[6-9]\d{9}", phone):
        return True
    return any(digits == "".join(c for c in a if c.isdigit()) for a in allowed)


class Provider(Protocol):
    async def ring(self, call: dict) -> str | None:
        """Starts one call and gives its name at the phone company. What happens next arrives as a webhook."""

    async def stop(self, call: dict) -> None:
        """The emergency is over. Stops the ringing, or tells whoever is listening."""

    async def text(self, phone: str, words: str) -> None:
        """Sends one SMS."""


class Simulated:
    """No phone rings. The first contact does not answer, the second presses 1; one alone answers the second time."""

    def __init__(self, relay: "Relay", delay: float = 3):
        self.relay = relay
        self.delay = delay

    async def ring(self, call: dict) -> None:
        await asyncio.sleep(self.delay)
        if call["position"] > 0 or call["attempts"] > 1:
            await self.relay.pressed(call["token"], "1")
        else:
            await self.relay.ended(call["token"], answered=False)

    async def stop(self, call: dict) -> None:
        pass

    async def text(self, phone: str, words: str) -> None:
        pass


class Twilio:
    def __init__(self, settings: Settings, client: httpx.AsyncClient | None = None):
        self.settings = settings
        self.client = client or httpx.AsyncClient(timeout=10)

    async def _post(self, path: str, data: dict) -> dict:
        s = self.settings
        answer = await self.client.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{s.twilio_sid}/{path}.json",
            auth=(s.twilio_sid, s.twilio_token),
            data=data,
        )
        answer.raise_for_status()
        return answer.json()

    async def ring(self, call: dict) -> str | None:
        s = self.settings
        hook = f"{s.public_url}/v1/relay/{call['token']}"
        made = await self._post(
            "Calls",
            {
                "To": call["phone"],
                "From": s.twilio_from,
                "Url": f"{hook}/script",
                "StatusCallback": f"{hook}/ended",
                "Timeout": RINGS_SECONDS,
            },
        )
        return made.get("sid")

    async def stop(self, call: dict) -> None:
        if call["sid"]:
            talking = call["status"] == "talking"
            await self._post(
                f"Calls/{call['sid']}", {"Twiml": goodbye_xml(call, False)} if talking else {"Status": "completed"}
            )

    async def text(self, phone: str, words: str) -> None:
        await self._post("Messages", {"To": phone, "From": self.settings.twilio_from, "Body": words})


def signed_by_twilio(token: str, url: str, form: dict[str, str], signature: str) -> bool:
    text = url + "".join(k + form[k] for k in sorted(form))
    expected = base64.b64encode(hmac.new(token.encode(), text.encode(), hashlib.sha1).digest()).decode()
    return hmac.compare_digest(expected, signature)


def script_xml(call: dict, base: str) -> str:
    language, voice = VOICES.get(call["language"], VOICES["en"])
    say = f'<Say language="{language}" voice="{voice}">{escape(call["script"])}</Say>'
    return (
        '<?xml version="1.0" encoding="UTF-8"?><Response>'
        f'<Gather numDigits="1" timeout="8" action="{escape(base)}/{call["token"]}/pressed">{say}</Gather>'
        f"{say}</Response>"
    )


def goodbye_xml(call: dict, going: bool) -> str:
    language, voice = VOICES.get(call["language"], VOICES["en"])
    texts = THANKS if going else OVER
    text = texts.get(call["language"], texts["en"])
    say = f'<Say language="{language}" voice="{voice}">{text}</Say>'
    return f'<?xml version="1.0" encoding="UTF-8"?><Response>{say}</Response>'


class Relay:
    def __init__(self, store: Store, settings: Settings, provider: Provider | None = None, pause: float | None = None):
        self.store = store
        self.settings = settings
        self.pause = pause if pause is not None else 3 if settings.relay == "simulated" else PAUSE_SECONDS
        self.tasks: dict[str, asyncio.Task] = {}
        # When to try a text again, and how long to wait after that.
        self.again: dict[str, tuple[float, float]] = {}
        # What a simulation says must never be taken for a real person on their way.
        self.mark = {"pretend": True} if settings.relay == "simulated" else {}
        self.provider = provider
        if provider is None and settings.relay == "simulated":
            self.provider = Simulated(self)
        elif provider is None and settings.relay == "twilio":
            self.provider = Twilio(settings)

    def start(self, incident: str) -> None:
        if self.provider is None or incident in self.tasks or not self.store.calls(incident):
            return
        task = asyncio.create_task(self._run(incident))
        self.tasks[incident] = task
        task.add_done_callback(lambda _: self.tasks.pop(incident, None))

    def _allowed(self, call: dict) -> bool:
        s = self.settings
        if s.relay == "simulated":
            return True
        try:
            # A test build may hold anybody's number, so it reaches only those who agreed.
            anyone = s.relay_anyone and not self.store.get(call["incident"]).get("test")
        except (Missing, Expired):
            return False
        return callable_number(call["phone"], s.relay_numbers, anyone)

    def _within_limits(self, kind: str, call: dict) -> bool:
        s = self.settings
        return s.relay == "simulated" or self.store.use(kind, call["phone"], s.per_number, s.per_day)

    def _over(self, incident: str) -> bool:
        """Someone is going, or the incident has ended."""
        try:
            body = self.store.get(incident)
        except (Missing, Expired):
            return True
        return not inc.is_open(body) or any(c["status"] == "going" for c in self.store.calls(incident))

    def _show(self, incident: str, status: str, who: str | None = None) -> None:
        self.store.change(
            incident,
            lambda b, at: inc.channel(b, at, "caregiverCall", status, who, **self.mark) if inc.is_open(b) else None,
        )

    async def _run(self, incident: str) -> None:
        try:
            people = [c for c in self.store.calls(incident) if self._allowed(c)]
            for c in self.store.calls(incident):
                if c not in people:
                    self.store.set_call(c["token"], "skipped")
            for turn in range(ROUNDS):
                for person in people:
                    if self._over(incident):
                        return
                    # After a restart only what was still missing is rung.
                    if self.store.call(person["token"])["attempts"] > turn:
                        continue
                    await self._one(incident, person["token"])
                if self._over(incident):
                    return
                if people and turn < ROUNDS - 1:
                    self._show(incident, "retrying")
                    await self.store.wait_until(lambda: self._over(incident), self.pause)
            if not self._over(incident):
                self._show(incident, "failed")
        except (Missing, Expired):
            return
        except Exception:
            # No names, numbers or words from the report in the log.
            log.exception("relay stopped")
            if not self._over(incident):
                self._show(incident, "failed")

    async def _one(self, incident: str, token: str) -> None:
        if not self._within_limits("call", self.store.call(token)):
            log.warning("too many calls: one was not made")
            self.store.set_call(token, "missed", attempted=True)
            return
        self.store.set_call(token, "ringing", attempted=True)
        call = self.store.call(token)
        self._show(incident, "sending", call["name"])
        try:
            sid = await self.provider.ring(call)
            self.store.set_sid(token, sid)
        except httpx.HTTPError:
            self.store.set_call(token, "missed")
            return
        done = await self.store.wait_until(
            lambda: self._over(incident) or (self.store.call(token) or {}).get("status") not in ("ringing", "talking"),
            ANSWER_SECONDS,
        )
        # Erased while it was ringing: the row is gone, the call is not.
        call = self.store.call(token) or {**call, "sid": sid}
        if call["status"] not in ("ringing", "talking"):
            return
        if not done:
            self.store.set_call(token, "missed")
            return
        self.store.set_call(token, "stopped")
        try:
            await self.provider.stop(call)
        except httpx.HTTPError:
            log.warning("a call could not be stopped")

    async def write(self) -> None:
        """The texts that are the server's to send: see `Store.to_text`. Called again and again."""
        if self.provider is None:
            return
        for c in self.store.to_text(timedelta(seconds=self.settings.text_after_seconds)):
            token = c["token"]
            at, wait = self.again.get(token, (0, 5))
            if time.monotonic() < at:
                continue
            first = c["texted"] != "server"
            if not c["texts"] or not self._allowed(c):
                self.store.set_texted(token, "skipped")
                continue
            try:
                body = self.store.get(c["incident"])
            except (Missing, Expired):
                continue
            kind = "first" if first else "falseAlarm" if body["status"] == "falseAlarm" else "ok"
            # The end is always sent: whoever was alarmed has to hear that it is over.
            if first and not self._within_limits("text", c):
                log.warning("too many texts: one was not sent")
                self.store.set_texted(token, "skipped")
                continue
            try:
                await self.provider.text(c["phone"], c["texts"][kind])
            except httpx.HTTPError:
                self.again[token] = (time.monotonic() + wait, min(300, wait * 2))
                continue
            self.again.pop(token, None)
            self.store.set_texted(token, "server" if first else "ended")
            if first:
                self._written(c["incident"])

    def _written(self, incident: str) -> None:
        names = ", ".join(c["name"] for c in self.store.calls(incident) if c["texted"] == "server")

        def edit(body: dict, at: str) -> None:
            if inc.is_open(body):
                inc.channel(body, at, "caregiverSms", "delivered", names, server=True, **self.mark)

        # It may have been erased while the message was on its way.
        with suppress(Missing, Expired):
            self.store.change(incident, edit)

    def over(self, call: dict) -> bool:
        """There is nothing left to read out."""
        try:
            return not inc.is_open(self.store.get(call["incident"]))
        except (Missing, Expired):
            return True

    async def answered(self, token: str) -> None:
        call = self.store.call(token)
        if call and call["status"] == "ringing":
            self.store.set_call(token, "talking")

    async def pressed(self, token: str, digit: str) -> bool:
        """True when the person in need is told that this one is going."""
        call = self.store.call(token)
        if not call or digit != "1":
            return False
        try:
            if not inc.is_open(self.store.get(call["incident"])):
                return False
        except (Missing, Expired):
            return False
        if call["status"] != "going":
            self.store.set_call(token, "going")

            def edit(body: dict, at: str) -> None:
                if inc.is_open(body):
                    inc.channel(body, at, "caregiverCall", "delivered", call["name"], **self.mark)
                    inc.acknowledge(body, at, call["name"], **self.mark)

            self.store.change(call["incident"], edit)
        return True

    async def ended(self, token: str, answered: bool) -> None:
        call = self.store.call(token)
        if call and call["status"] in ("ringing", "talking"):
            self.store.set_call(token, "heard" if answered or call["status"] == "talking" else "missed")
