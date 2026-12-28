"""The HTTP side. See docs/api.md."""

import asyncio
import hashlib
import hmac
import json
import logging
import re
import sqlite3
from contextlib import asynccontextmanager, suppress
from datetime import datetime, timedelta
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Path, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field

from . import incident as inc
from .config import Settings
from .people import Bucket, Desk, TooOften
from .relay import ROUNDS, Provider, Relay, goodbye_xml, script_xml, signed_by_twilio
from .seal import Seal, key_beside
from .store import Expired, Missing, Refused, Store

log = logging.getLogger("awaz")

MAX_BODY = 64 * 1024
LONGEST_WAIT = 25
# Per link, or per address for whoever has none, and minute. Two dispatchers on one link stay far below.
PER_MINUTE = 240
# Each is read aloud to someone in an emergency.
QUESTIONS_PER_MINUTE = 12
MOST_HELPERS = 20
WATCH_SECONDS = 5
IN_PATH = re.compile(r"^/v1/(?:incidents|dispatch|relay)/([A-Za-z0-9_-]{22})(?:/|$)")
# 128 bits in URL-safe letters. The phone makes it, so the link can be in the SMS before the server has answered.
Token = Annotated[str, Path(pattern=r"^[A-Za-z0-9_-]{22}$")]
Id = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{22}$")]
Ref = Annotated[str, Field(min_length=8, max_length=64)]
Text = Annotated[str, Field(min_length=1, max_length=500)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Texts(Strict):
    """What the server writes to a contact whom the phone cannot reach."""

    first: Annotated[str, Field(min_length=1, max_length=1600)]
    ok: Annotated[str, Field(min_length=1, max_length=500)]
    falseAlarm: Annotated[str, Field(min_length=1, max_length=500)]


class Contact(Strict):
    token: Id
    name: Annotated[str, Field(max_length=120)]
    phone: Annotated[str, Field(max_length=24)]
    language: Literal["en", "bn", "hi"]
    script: Annotated[str, Field(max_length=2000)]
    texts: Texts | None = None


class NewIncident(Strict):
    id: Id
    key: Annotated[str, Field(min_length=22, max_length=64)]
    report: dict
    calls: Annotated[list[Contact], Field(max_length=5)] = []
    # Sent by a build that is not a release.
    test: bool = False


class ReplyEvent(Strict):
    type: Literal["reply"]
    ref: Ref
    text: Text


class SilentEvent(Strict):
    type: Literal["silent"]
    ref: Ref
    text: Text


class ChannelEvent(Strict):
    type: Literal["channel"]
    ref: Ref
    channel: Literal["sms112", "caregiverSms", "call112"]
    status: Literal["queued", "sending", "delivered", "retrying", "failed"]
    name: Annotated[str | None, Field(max_length=200)] = None


class LocationEvent(Strict):
    type: Literal["location"]
    ref: Ref
    lat: Annotated[float, Field(ge=-90, le=90)]
    lon: Annotated[float, Field(ge=-180, le=180)]
    accuracy_m: Annotated[float | None, Field(ge=0)] = None


class EndEvent(Strict):
    type: Literal["close", "falseAlarm"]
    ref: Ref


PhoneEvent = Annotated[ReplyEvent | SilentEvent | ChannelEvent | LocationEvent | EndEvent, Field(discriminator="type")]


class PhoneEvents(Strict):
    events: Annotated[list[PhoneEvent], Field(min_length=1, max_length=50)]


class Going(Strict):
    name: Annotated[str, Field(max_length=60)] = ""
    ref: Ref | None = None


class End(Strict):
    falseAlarm: bool = False


class SignIn(Strict):
    name: Annotated[str, Field(min_length=1, max_length=60)]
    password: Annotated[str, Field(min_length=1, max_length=200)]


class Question(Strict):
    text: Text
    ref: Ref


def open_store(s: Settings) -> Store:
    seal = Seal(s.data_key or key_beside(s.database))
    return Store(s.database, timedelta(hours=s.keep_closed_hours), timedelta(hours=s.keep_open_hours), seal)


def create_app(
    settings: Settings | None = None, provider: Provider | None = None, relay_pause: float | None = None
) -> FastAPI:
    s = settings or Settings.from_env()
    schema = json.loads(s.schema.read_text(encoding="utf-8"))
    valid = Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER)
    if provider is None and s.problems():
        raise RuntimeError("; ".join(s.problems()))
    store = open_store(s)
    desk = Desk(store)
    relay = Relay(store, s, provider, **({} if relay_pause is None else {"pause": relay_pause}))
    bucket = Bucket(PER_MINUTE)
    asked = Bucket(QUESTIONS_PER_MINUTE)

    async def tidy() -> None:
        while True:
            store.purge()
            await asyncio.sleep(600)

    async def watch() -> None:
        while True:
            try:
                store.find_quiet(timedelta(seconds=s.quiet_after_seconds))
                await relay.write()
            except Exception:
                # One bad row must not leave everyone else unwatched. The words of the error could be personal.
                log.error("the watch stumbled")
            await asyncio.sleep(WATCH_SECONDS)

    @asynccontextmanager
    async def life(_: FastAPI):
        for id in store.unfinished(ROUNDS):
            relay.start(id)
        always = [asyncio.create_task(tidy()), asyncio.create_task(watch())]
        yield
        for task in [*always, *relay.tasks.values()]:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task

    # No public documentation pages: there is nothing here for a visitor.
    app = FastAPI(title="Awaz", lifespan=life, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.store = store
    app.state.relay = relay
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(s.web_origins),
        allow_methods=["GET", "POST"],
        allow_headers=["Authorization", "Content-Type"],
        max_age=600,
    )

    @app.middleware("http")
    async def guard(request: Request, call_next):
        length = request.headers.get("content-length", "")
        if request.method == "POST" and not length.isdigit():
            # Without a length there is no telling how much will come.
            return Response(status_code=411)
        if length.isdigit() and int(length) > MAX_BODY:
            return Response(status_code=413)
        if (path := request.url.path) not in ("/healthz", "/readyz"):
            # Many phones share one address on Indian mobile networks. So whoever has a link that exists is counted by
            # that link, and only the rest, which is guesses and new incidents, by address.
            link = IN_PATH.match(path)
            known = link and store.version(link[1]) > 0
            who = f"link {store.seal.name(link[1])}" if known else request.client.host if request.client else "?"
            if not bucket.allow(who):
                return Response(status_code=429, headers={"Retry-After": "30"})
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Robots-Tag"] = "noindex"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response

    @app.exception_handler(Missing)
    async def missing(*_):
        return Response(status_code=404)

    @app.exception_handler(Expired)
    async def expired(*_):
        return Response(status_code=410)

    # A validation error would send the medical details back, and into whatever logs the answer.
    from fastapi.exceptions import RequestValidationError

    @app.exception_handler(RequestValidationError)
    async def invalid(_, error: RequestValidationError):
        where = [".".join(str(p) for p in e["loc"]) for e in error.errors()][:5]
        return Response(json.dumps({"detail": "invalid", "where": where}), 422, media_type="application/json")

    def bearer(authorization: Annotated[str, Header()] = "") -> str:
        scheme, _, secret = authorization.partition(" ")
        return secret if scheme.lower() == "bearer" else ""

    Bearer = Annotated[str, Depends(bearer)]

    def owner(id: Token, secret: Bearer) -> str:
        if not secret or not store.owns(id, secret):
            raise HTTPException(403)
        return id

    def dispatcher(secret: Bearer) -> str:
        """The name of whoever is signed in."""
        name = store.session(secret) if secret else None
        if name:
            return name
        if s.dispatch_key and hmac.compare_digest(secret.encode(), s.dispatch_key.encode()):
            return "console"
        if not s.dispatch_key and not store.dispatchers():
            raise HTTPException(404)
        raise HTTPException(401)

    Owner = Annotated[str, Depends(owner)]
    Dispatcher = Annotated[str, Depends(dispatcher)]

    @app.get("/healthz")
    async def health():
        return {"ok": True, "relay": s.relay}

    @app.get("/readyz")
    async def ready():
        """Whether it can do its work, not only answer."""
        return Response(status_code=200 if store.works() else 503)

    @app.get("/metrics")
    async def metrics(secret: Bearer):
        if not s.metrics_key or not hmac.compare_digest(secret.encode(), s.metrics_key.encode()):
            raise HTTPException(404)
        lines = [f"awaz_{name} {value}" for name, value in store.numbers().items()]
        return Response("\n".join(lines) + "\n", media_type="text/plain")

    # --- the phone ------------------------------------------------------------------------------------------------

    @app.get("/v1/code", status_code=204)
    async def code(secret: Bearer):
        """Whether a report made with this code would be taken. The phone asks before it is needed."""
        if s.needs_code and not store.code_works(secret):
            raise HTTPException(403)

    @app.post("/v1/incidents", status_code=201)
    async def create(new: NewIncident, response: Response, secret: Bearer):
        errors = [".".join(str(p) for p in e.absolute_path) or "report" for e in valid.iter_errors(new.report)]
        try:
            datetime.fromisoformat(new.report["created_at"]).timestamp()
        except (KeyError, TypeError, ValueError, OverflowError):
            errors.append("created_at")
        if len({c.token for c in new.calls}) < len(new.calls):
            errors.append("calls")
        if errors:
            raise HTTPException(422, {"where": errors[:5]})
        try:
            calls = [c.model_dump() for c in new.calls]
            fresh = store.create(new.id, new.key, new.report, calls, new.test, secret if s.needs_code else None)
        except Refused:
            # Not 429: trying again would not help, and the phone has its own ways.
            raise HTTPException(403) from None
        except (PermissionError, sqlite3.IntegrityError):
            raise HTTPException(409) from None
        if not fresh:
            response.status_code = 200
        relay.start(new.id)
        return {"version": store.version(new.id), "relay": relay.provider is not None}

    def apply(event) -> "callable":
        def edit(body: dict, at: str) -> None:
            if isinstance(event, LocationEvent):
                if inc.is_open(body):
                    inc.location(body, at, event.lat, event.lon, event.accuracy_m)
            elif isinstance(event, ChannelEvent):
                inc.channel(body, at, event.channel, event.status, event.name)
            elif not inc.is_open(body):
                return
            elif isinstance(event, EndEvent):
                inc.close(body, at, false_alarm=event.type == "falseAlarm")
            else:
                inc.message(body, at, "app" if isinstance(event, SilentEvent) else "user", event.text)

        return edit

    @app.post("/v1/incidents/{id}/events")
    async def events(id: Owner, batch: PhoneEvents):
        store.heard(id)
        for event in batch.events:
            body = store.change(id, apply(event), ref=event.ref)
            if isinstance(event, ChannelEvent) and event.channel == "caregiverSms":
                if event.status in ("delivered", "failed"):
                    store.phone_texted(id, (event.name or "").split(", "), event.status == "failed")
        return {"version": body["version"], "status": body["status"]}

    @app.post("/v1/incidents/{id}/erase", status_code=204)
    async def erase(id: Owner):
        """At the person's own wish: everything about it, at once."""
        store.erase(id)

    # --- anyone with the link -------------------------------------------------------------------------------------

    @app.get("/v1/incidents/{id}")
    async def read(id: Token, secret: Bearer, after: int = 0, wait: Annotated[float, Field(ge=0, le=LONGEST_WAIT)] = 0):
        """The incident, or 204 when `wait` seconds pass and it is still at version `after`.

        The phone asks with its key. That tells the others that it is there, and has read up to `after`.
        """
        if secret and store.owns(id, secret):
            store.heard(id, after)
        body = store.get(id)
        if body["version"] <= after:
            if not wait or not await store.wait_until(lambda: store.version(id) > after, wait, id):
                return Response(status_code=204)
            body = store.get(id)
        return body

    def open_only(body: dict) -> None:
        if not inc.is_open(body):
            raise HTTPException(409)

    @app.post("/v1/incidents/{id}/questions")
    async def ask(id: Token, question: Question):
        if not asked.allow(id):
            raise HTTPException(429)

        def edit(body: dict, at: str) -> None:
            open_only(body)
            inc.message(body, at, "caregiver", question.text)

        return {"version": store.change(id, edit, ref=question.ref)["version"]}

    @app.post("/v1/incidents/{id}/going")
    async def going(id: Token, who: Going | None = None):
        """`ref` stays with one browser: pressing twice there is one person going, two browsers are two."""
        who = who or Going()
        # Shown to everyone with the link, so it is not the ref itself.
        helper = hashlib.sha256((who.ref or "").encode()).hexdigest()[:12]

        def edit(body: dict, at: str) -> None:
            open_only(body)
            known = [e.get("helper") for e in body["timeline"] if e["kind"] == "acknowledged"]
            if helper not in known and len(known) < MOST_HELPERS:
                inc.acknowledge(body, at, who.name or None, helper=helper)

        return {"version": store.change(id, edit)["version"], "helper": helper}

    @app.post("/v1/incidents/{id}/close")
    async def close(id: Token):
        def edit(body: dict, at: str) -> None:
            if inc.is_open(body):
                inc.close(body, at)

        return {"version": store.change(id, edit)["version"]}

    # --- the dispatcher -------------------------------------------------------------------------------------------

    @app.post("/v1/dispatch/session")
    async def sign_in(who: SignIn, request: Request):
        if not store.dispatchers():
            raise HTTPException(404)
        try:
            session = await desk.sign_in(who.name, who.password, request.client.host if request.client else "?")
        except TooOften:
            raise HTTPException(429) from None
        if not session:
            raise HTTPException(401)
        return {"token": session[0], "until": session[1], "name": who.name}

    @app.post("/v1/dispatch/session/end", status_code=204)
    async def sign_out(who: Dispatcher, secret: Bearer):
        store.end_session(secret)
        store.note(who, "signed out")

    @app.get("/v1/dispatch")
    async def queue(_: Dispatcher, after: int = -1, wait: Annotated[float, Field(ge=0, le=LONGEST_WAIT)] = 0):
        if store.total() <= after:
            if not wait or not await store.wait_until(lambda: store.total() > after, wait):
                return Response(status_code=204)
        return {"version": store.total(), "incidents": store.all()}

    @app.post("/v1/dispatch/{id}/take")
    async def take(id: Token, who: Dispatcher):
        """This dispatcher has it. The person is told that somebody does."""

        def edit(body: dict, at: str) -> None:
            open_only(body)
            if body.get("takenBy") != who:
                body["takenBy"] = who
                inc.log(body, at, "taken", name=who)

        version = store.change(id, edit)["version"]
        store.note(who, "took", id)
        return {"version": version}

    @app.post("/v1/dispatch/{id}/close")
    async def dispatcher_close(id: Token, who: Dispatcher, end: End):
        def edit(body: dict, at: str) -> None:
            if inc.is_open(body):
                inc.close(body, at, false_alarm=end.falseAlarm)

        version = store.change(id, edit)["version"]
        store.note(who, "marked as a false alarm" if end.falseAlarm else "closed", id)
        return {"version": version}

    @app.post("/v1/dispatch/{id}/questions")
    async def dispatcher_ask(id: Token, who: Dispatcher, question: Question):
        def edit(body: dict, at: str) -> None:
            open_only(body)
            inc.message(body, at, "dispatcher", question.text)

        version = store.change(id, edit, ref=question.ref)["version"]
        store.note(who, "asked", id)
        return {"version": version}

    # --- the phone company ---------------------------------------------------------------------------------------

    async def from_twilio(token: Token, request: Request) -> tuple[dict, dict[str, str]]:
        if s.relay != "twilio":
            raise HTTPException(404)
        form = {k: str(v) for k, v in (await parse_form(request)).items()}
        url = f"{s.public_url}{request.url.path}"
        if not signed_by_twilio(s.twilio_token, url, form, request.headers.get("x-twilio-signature", "")):
            raise HTTPException(403)
        call = store.call(token)
        if not call:
            raise HTTPException(404)
        return call, form

    Webhook = Annotated[tuple, Depends(from_twilio)]
    xml = "application/xml"

    @app.post("/v1/relay/{token}/script")
    async def script(hook: Webhook):
        # The person may have said "a mistake" while it was still ringing.
        if relay.over(hook[0]):
            return Response(goodbye_xml(hook[0], False), media_type=xml)
        await relay.answered(hook[0]["token"])
        return Response(script_xml(hook[0], f"{s.public_url}/v1/relay"), media_type=xml)

    @app.post("/v1/relay/{token}/pressed")
    async def pressed(hook: Webhook):
        call, form = hook
        if form.get("Digits") == "1":
            going = await relay.pressed(call["token"], "1")
            return Response(goodbye_xml(call, going), media_type=xml)
        if relay.over(call):
            return Response(goodbye_xml(call, False), media_type=xml)
        return Response(script_xml(call, f"{s.public_url}/v1/relay"), media_type=xml)

    @app.post("/v1/relay/{token}/ended")
    async def ended(hook: Webhook):
        call, form = hook
        await relay.ended(call["token"], answered=form.get("CallStatus") == "completed")
        return Response(status_code=204)

    return app


async def parse_form(request: Request) -> dict[str, str]:
    from urllib.parse import parse_qsl

    return dict(parse_qsl((await request.body()).decode(), keep_blank_values=True))


# One place where a link could end up in a log.
class HideLinks(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.msg = re.sub(r"[A-Za-z0-9_-]{22}", "***", record.getMessage())
        record.args = ()
        return True
