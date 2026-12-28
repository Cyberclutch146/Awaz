"""Rings the caregivers one after another, reads the report out, and waits for someone to press 1."""

import asyncio
import base64
import hashlib
import hmac
import logging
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


def callable_number(phone: str, allowed: tuple[str, ...]) -> bool:
    digits = "".join(c for c in phone if c.isdigit())
    if digits.endswith(LONG_EMERGENCY):
        return False
    if len(digits) < 8 or digits in EMERGENCY or any(digits.endswith(e) and len(digits) <= 5 for e in EMERGENCY):
        return False
    return any(digits == "".join(c for c in a if c.isdigit()) for a in allowed)


class Provider(Protocol):
    async def ring(self, call: dict) -> None:
        """Starts one call. What happens next arrives as a webhook, or is made up by the simulation."""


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


class Twilio:
    def __init__(self, settings: Settings, client: httpx.AsyncClient | None = None):
        self.settings = settings
        self.client = client or httpx.AsyncClient(timeout=10)

    async def ring(self, call: dict) -> None:
        s = self.settings
        hook = f"{s.public_url}/v1/relay/{call['token']}"
        answer = await self.client.post(
            f"https://api.twilio.com/2010-04-01/Accounts/{s.twilio_sid}/Calls.json",
            auth=(s.twilio_sid, s.twilio_token),
            data={
                "To": call["phone"],
                "From": s.twilio_from,
                "Url": f"{hook}/script",
                "StatusCallback": f"{hook}/ended",
                "Timeout": RINGS_SECONDS,
            },
        )
        answer.raise_for_status()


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
        # What a simulation says must never be taken for a real person on their way.
        self.mark = {"pretend": True} if settings.relay == "simulated" else {}
        self.provider = provider
        if provider is None and settings.relay == "simulated":
            self.provider = Simulated(self)
        elif provider is None and settings.relay == "twilio":
            if not (settings.twilio_sid and settings.twilio_token and settings.twilio_from and settings.public_url):
                raise RuntimeError(
                    "Twilio needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM and AWAZ_PUBLIC_URL"
                )
            self.provider = Twilio(settings)

    def start(self, incident: str) -> None:
        if self.provider is None or incident in self.tasks or not self.store.calls(incident):
            return
        task = asyncio.create_task(self._run(incident))
        self.tasks[incident] = task
        task.add_done_callback(lambda _: self.tasks.pop(incident, None))

    def _allowed(self, call: dict) -> bool:
        return self.settings.relay == "simulated" or callable_number(call["phone"], self.settings.relay_numbers)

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
            self._show(incident, "failed")

    async def _one(self, incident: str, token: str) -> None:
        self.store.set_call(token, "ringing", attempted=True)
        call = self.store.call(token)
        self._show(incident, "sending", call["name"])
        try:
            await self.provider.ring(call)
        except httpx.HTTPError:
            self.store.set_call(token, "missed")
            return
        done = await self.store.wait_until(
            lambda: self._over(incident) or (self.store.call(token) or {}).get("status") not in ("ringing", "talking"),
            ANSWER_SECONDS,
        )
        if not done:
            self.store.set_call(token, "missed")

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
