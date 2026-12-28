"""The HTTP side. See docs/api.md."""

import asyncio
import hmac
import json
import logging
import re
import sqlite3
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager, suppress
from datetime import datetime, timedelta
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException, Path, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field

from . import incident as inc
from .config import Settings
from .relay import ROUNDS, Provider, Relay, goodbye_xml, script_xml, signed_by_twilio
from .store import Expired, Missing, Store

log = logging.getLogger("awaz")

MAX_BODY = 64 * 1024
LONGEST_WAIT = 25
# Per address and minute. A family on one connection stays far below; guessing links does not.
PER_MINUTE = 240
# 128 bits in URL-safe letters. The phone makes it, so the link can be in the SMS before the server has answered.
Token = Annotated[str, Path(pattern=r"^[A-Za-z0-9_-]{22}$")]
Id = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{22}$")]
Ref = Annotated[str, Field(min_length=8, max_length=64)]
Text = Annotated[str, Field(min_length=1, max_length=500)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Contact(Strict):
    token: Id
    name: Annotated[str, Field(max_length=120)]
    phone: Annotated[str, Field(max_length=24)]
    language: Literal["en", "bn", "hi"]
    script: Annotated[str, Field(max_length=2000)]


class NewIncident(Strict):
    id: Id
    key: Annotated[str, Field(min_length=22, max_length=64)]
    report: dict
    calls: Annotated[list[Contact], Field(max_length=5)] = []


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


class Question(Strict):
    text: Text
    ref: Ref


class Bucket:
    def __init__(self, per_minute: int):
        self.per_minute = per_minute
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def allow(self, who: str) -> bool:
        at = time.monotonic()
        hits = self.hits[who]
        while hits and at - hits[0] > 60:
            hits.popleft()
        if len(hits) >= self.per_minute:
            return False
        hits.append(at)
        if len(self.hits) > 10_000:
            self.hits = defaultdict(deque, {k: v for k, v in self.hits.items() if v and at - v[-1] < 60})
        return True


def create_app(
    settings: Settings | None = None, provider: Provider | None = None, relay_pause: float | None = None
) -> FastAPI:
    s = settings or Settings.from_env()
    schema = json.loads(s.schema.read_text(encoding="utf-8"))
    valid = Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER)
    store = Store(s.database, timedelta(hours=s.keep_closed_hours), timedelta(hours=s.keep_open_hours))
    relay = Relay(store, s, provider, **({} if relay_pause is None else {"pause": relay_pause}))
    bucket = Bucket(PER_MINUTE)

    async def tidy() -> None:
        while True:
            store.purge()
            await asyncio.sleep(600)

    @asynccontextmanager
    async def life(_: FastAPI):
        for id in store.unfinished(ROUNDS):
            relay.start(id)
        cleaner = asyncio.create_task(tidy())
        yield
        for task in [cleaner, *relay.tasks.values()]:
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
        if request.url.path != "/healthz" and not bucket.allow(request.client.host if request.client else "?"):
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

    def dispatcher(secret: Bearer) -> None:
        if not s.dispatch_key:
            raise HTTPException(404)
        if not hmac.compare_digest(secret.encode(), s.dispatch_key.encode()):
            raise HTTPException(401)

    Owner = Annotated[str, Depends(owner)]
    Dispatcher = Depends(dispatcher)

    @app.get("/healthz")
    async def health():
        return {"ok": True, "relay": s.relay}

    # --- the phone ------------------------------------------------------------------------------------------------

    @app.post("/v1/incidents", status_code=201)
    async def create(new: NewIncident, response: Response):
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
            fresh = store.create(new.id, new.key, new.report, [c.model_dump() for c in new.calls])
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
        for event in batch.events:
            body = store.change(id, apply(event), ref=event.ref)
        return {"version": body["version"], "status": body["status"]}

    # --- anyone with the link -------------------------------------------------------------------------------------

    @app.get("/v1/incidents/{id}")
    async def read(id: Token, after: int = 0, wait: Annotated[float, Field(ge=0, le=LONGEST_WAIT)] = 0):
        """The incident, or 204 when `wait` seconds pass and it is still at version `after`."""
        body = store.get(id)
        if body["version"] <= after:
            if not wait or not await store.wait_until(lambda: store.version(id) > after, wait):
                return Response(status_code=204)
            body = store.get(id)
        return body

    def open_only(body: dict) -> None:
        if not inc.is_open(body):
            raise HTTPException(409)

    @app.post("/v1/incidents/{id}/questions")
    async def ask(id: Token, question: Question):
        def edit(body: dict, at: str) -> None:
            open_only(body)
            inc.message(body, at, "caregiver", question.text)

        return {"version": store.change(id, edit, ref=question.ref)["version"]}

    @app.post("/v1/incidents/{id}/going")
    async def going(id: Token):
        def edit(body: dict, at: str) -> None:
            open_only(body)
            # Pressing twice is one person going, not two.
            if not any(e["kind"] == "acknowledged" and "name" not in e for e in body["timeline"]):
                inc.acknowledge(body, at, None)

        return {"version": store.change(id, edit)["version"]}

    @app.post("/v1/incidents/{id}/close")
    async def close(id: Token):
        def edit(body: dict, at: str) -> None:
            if inc.is_open(body):
                inc.close(body, at)

        return {"version": store.change(id, edit)["version"]}

    # --- the dispatcher -------------------------------------------------------------------------------------------

    @app.get("/v1/dispatch", dependencies=[Dispatcher])
    async def queue(after: int = -1, wait: Annotated[float, Field(ge=0, le=LONGEST_WAIT)] = 0):
        if store.total() <= after:
            if not wait or not await store.wait_until(lambda: store.total() > after, wait):
                return Response(status_code=204)
        return {"version": store.total(), "incidents": store.all()}

    @app.post("/v1/dispatch/{id}/questions", dependencies=[Dispatcher])
    async def dispatcher_ask(id: Token, question: Question):
        def edit(body: dict, at: str) -> None:
            open_only(body)
            inc.message(body, at, "dispatcher", question.text)

        return {"version": store.change(id, edit, ref=question.ref)["version"]}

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
        await relay.answered(hook[0]["token"])
        return Response(script_xml(hook[0], f"{s.public_url}/v1/relay"), media_type=xml)

    @app.post("/v1/relay/{token}/pressed")
    async def pressed(hook: Webhook):
        call, form = hook
        if form.get("Digits") == "1":
            going = await relay.pressed(call["token"], "1")
            return Response(goodbye_xml(call, going), media_type=xml)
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
