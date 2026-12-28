"""Signing in for dispatchers: names, passwords, and how often one may try."""

import asyncio
import base64
import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta

from .store import Store

SHIFT = timedelta(hours=12)
SHORTEST = 12


class Bucket:
    """So many hits for each `who` in so many seconds."""

    def __init__(self, most: int, seconds: float = 60):
        self.most = most
        self.seconds = seconds
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def _recent(self, who: str) -> deque[float]:
        at = time.monotonic()
        hits = self.hits[who]
        while hits and at - hits[0] > self.seconds:
            hits.popleft()
        return hits

    def full(self, who: str) -> bool:
        return len(self._recent(who)) >= self.most

    def allow(self, who: str) -> bool:
        if self.full(who):
            return False
        self.hits[who].append(time.monotonic())
        if len(self.hits) > 10_000:
            at = time.monotonic()
            self.hits = defaultdict(deque, {k: v for k, v in self.hits.items() if v and at - v[-1] < self.seconds})
        return True


def _scrypt(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=1, maxmem=2**26)


def hashed(password: str) -> str:
    salt = secrets.token_bytes(16)
    return ".".join(base64.b64encode(x).decode() for x in (salt, _scrypt(password, salt)))


def matches(password: str, kept: str) -> bool:
    salt, right = (base64.b64decode(x) for x in kept.split("."))
    return hmac.compare_digest(_scrypt(password, salt), right)


NOBODY = hashed(secrets.token_urlsafe())


class TooOften(Exception):
    pass


class Desk:
    def __init__(self, store: Store):
        self.store = store
        # By address first. The limit by name is high, or anyone could lock a dispatcher out by typing nonsense.
        self.failed = {"name": Bucket(100, 15 * 60), "from": Bucket(10, 15 * 60)}

    async def sign_in(self, name: str, password: str, where: str) -> tuple[str, str] | None:
        """A session and when it ends, or None. A name that does not exist takes as long as a wrong password."""
        tries = ((self.failed["name"], name), (self.failed["from"], where))
        if any(bucket.full(who) for bucket, who in tries):
            raise TooOften
        kept = self.store.dispatchers().get(name)
        # Counted before the slow part, so that many tries at once are not many free tries.
        for bucket, who in tries:
            bucket.allow(who)
        # Slow on purpose, so it must not hold up anyone's emergency.
        right = await asyncio.to_thread(matches, password, kept or NOBODY)
        if not right or not kept or self.store.dispatchers().get(name) != kept:
            self.store.note(name if kept else "?", "sign-in failed")
            return None
        for bucket, who in tries:
            if bucket.hits[who]:
                bucket.hits[who].pop()
        token = secrets.token_urlsafe(32)
        until = (datetime.fromisoformat(self.store.clock()) + SHIFT).isoformat(timespec="milliseconds")
        self.store.add_session(token, name, until)
        self.store.note(name, "signed in")
        return token, until
