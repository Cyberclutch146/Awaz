"""Incidents in SQLite, sealed, and a bell that rings when one changes."""

import asyncio
import hashlib
import hmac
import json
import secrets
import sqlite3
import threading
from collections import Counter
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta

from . import incident as inc
from .seal import Seal

VERSION = 3
# How long "expired" can be told from "never existed".
KEEP_EMPTY = timedelta(days=30)
KEEP_RECORD = timedelta(days=90)

# Outside a transaction, and on every connection.
PRAGMAS = "PRAGMA journal_mode = WAL; PRAGMA secure_delete = ON; PRAGMA busy_timeout = 5000;"
TABLES = """
CREATE TABLE incident (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  changed_at TEXT NOT NULL,
  closed_at TEXT,
  phone_at TEXT NOT NULL,
  body BLOB
);
CREATE TABLE seen (incident TEXT NOT NULL, ref TEXT NOT NULL, PRIMARY KEY (incident, ref));
CREATE TABLE call (
  token TEXT PRIMARY KEY,
  incident TEXT NOT NULL,
  position INTEGER NOT NULL,
  sealed BLOB NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  attempts INTEGER NOT NULL DEFAULT 0,
  sid TEXT,
  texted TEXT NOT NULL DEFAULT 'no'
);
CREATE INDEX call_incident ON call (incident);
CREATE TABLE used (at TEXT NOT NULL, kind TEXT NOT NULL, number TEXT NOT NULL);
CREATE TABLE dispatcher (name TEXT PRIMARY KEY, password TEXT NOT NULL);
CREATE TABLE session (token TEXT PRIMARY KEY, dispatcher TEXT NOT NULL, until TEXT NOT NULL);
CREATE TABLE record (at TEXT NOT NULL, who TEXT NOT NULL, did TEXT NOT NULL, incident TEXT);
CREATE TABLE code (name TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, until TEXT, per_day INTEGER NOT NULL);
CREATE TABLE meta (name TEXT PRIMARY KEY, value);
"""


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="milliseconds")


def digest(secret: str) -> str:
    return hashlib.sha256(secret.encode()).hexdigest()


# Without I, L, O and U, which are taken for 1, 1, 0 and V.
LETTERS = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"


def new_code() -> str:
    """60 random bits, short enough to be read out on the telephone."""
    text = "".join(secrets.choice(LETTERS) for _ in range(12))
    return "-".join(text[i : i + 4] for i in (0, 4, 8))


def tidy_code(typed: str) -> str:
    """However it was typed: small letters, spaces, the letter O for a zero."""
    letters = "".join(c for c in typed.upper() if c.isalnum())
    return letters.translate(str.maketrans("OIL", "011"))


class Missing(Exception):
    pass


class Expired(Exception):
    pass


class Refused(Exception):
    """No code, or not one that works."""


class Store:
    def __init__(self, path: str, keep_closed: timedelta, keep_open: timedelta, seal: Seal):
        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(PRAGMAS)
        self.lock = threading.RLock()
        self.seal = seal
        self.keep_closed = keep_closed
        self.keep_open = keep_open
        self.clock: Callable[[], str] = now
        # Under the name of an incident for those who wait for that one, under "" for those who wait for anything.
        self._bells: dict[str, set[asyncio.Event]] = {}
        self._prepare()
        # While the server was off no phone could reach it, so none is called quiet for that.
        self.began = self.clock()

    def _prepare(self) -> None:
        version = self.db.execute("PRAGMA user_version").fetchone()[0]
        if version > VERSION:
            raise RuntimeError("the database was made by a newer version of this server")
        if version == VERSION:
            row = self.db.execute("SELECT value FROM meta WHERE name = 'check'").fetchone()
            self.seal.open(row["value"], "check")
            return
        if version == 2:
            with self._writing():
                self.db.execute(next(t for t in TABLES.split(";") if "TABLE code " in t))
                self.db.execute(f"PRAGMA user_version = {VERSION}")
            return self._prepare()
        with self._writing():
            first = self.db.execute("SELECT 1 FROM sqlite_master WHERE name = 'incident'").fetchone()
            old, calls, seen = [], [], []
            if first:
                old = self.db.execute("SELECT * FROM incident").fetchall()
                calls = self.db.execute("SELECT * FROM call").fetchall()
                seen = self.db.execute("SELECT * FROM seen").fetchall()
                for table in ("incident", "call", "seen"):
                    self.db.execute(f"DROP TABLE {table}")
            for statement in TABLES.split(";"):
                if statement.strip():
                    self.db.execute(statement)
            self.db.execute("INSERT INTO meta VALUES ('check', ?)", (self.seal.close("ok", "check"),))
            self.db.execute("INSERT INTO meta VALUES ('total', ?)", (sum(r["version"] for r in old),))
            for r in old:
                key = self.seal.name(r["id"])
                body = json.loads(r["body"])
                self.db.execute(
                    "INSERT INTO incident VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (key, r["owner"], r["version"], r["changed_at"], r["changed_at"], r["closed_at"], r["changed_at"],
                     self.seal.close(body, key) if body else None),
                )  # fmt: skip
            for r in calls:
                self._add_call(r["incident"], r["position"], dict(r) | {"texts": None}, r["status"], r["attempts"])
            self.db.executemany(
                "INSERT INTO seen VALUES (?, ?)", [(self.seal.name(r["incident"]), r["ref"]) for r in seen]
            )
            self.db.execute(f"PRAGMA user_version = {VERSION}")
        if first:
            # What was readable must not stay behind in the file.
            self.db.execute("VACUUM")
            self.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")

    # --- the bell -------------------------------------------------------------------------------------------------

    def _ring(self, *names: str) -> None:
        for name in ("", *names):
            for bell in self._bells.get(name, ()):
                bell.set()

    async def wait_until(self, ready: Callable[[], bool], seconds: float, incident: str | None = None) -> bool:
        """True as soon as `ready`, False when the time is up. Costs nothing while nobody writes."""
        bell = asyncio.Event()
        name = self.seal.name(incident) if incident else ""
        self._bells.setdefault(name, set()).add(bell)
        try:
            async with asyncio.timeout(seconds):
                while not ready():
                    await bell.wait()
                    bell.clear()
            return True
        except TimeoutError:
            return False
        finally:
            self._bells[name].discard(bell)
            if not self._bells[name]:
                del self._bells[name]

    @contextmanager
    def _writing(self) -> Iterator[None]:
        """All or nothing. A write that fails must not leave the database locked for everyone else."""
        with self.lock:
            self.db.execute("BEGIN IMMEDIATE")
            try:
                yield
            except BaseException:
                self.db.execute("ROLLBACK")
                raise
            self.db.execute("COMMIT")

    def _count(self) -> None:
        self.db.execute("UPDATE meta SET value = value + 1 WHERE name = 'total'")

    # --- incidents ------------------------------------------------------------------------------------------------

    def create(
        self, id: str, key: str, report: dict, calls: list[dict], test: bool = False, code: str | None = None
    ) -> bool:
        """False when the phone is only trying again. Raises PermissionError when the id is someone else's.

        With `code` given, even an empty one, a new report counts against it. A repeat does not, and needs none.
        """
        name = self.seal.name(id)
        with self.lock:
            row = self.db.execute("SELECT owner FROM incident WHERE id = ?", (name,)).fetchone()
            if row:
                if not hmac.compare_digest(row["owner"], digest(key)):
                    raise PermissionError
                self._row(id)
                return False
            at = self.clock()
            body = {
                "id": id,
                "status": "active",
                "report": report,
                "channels": [{"channel": "incidentPage", "status": "delivered"}],
                "messages": [],
                "timeline": [{"at": report["created_at"], "kind": "created"}],
            }
            if test:
                body["test"] = True
            with self._writing():
                if code is not None:
                    self._use_code(code)
                self.db.execute(
                    "INSERT INTO incident VALUES (?, ?, 1, ?, ?, NULL, ?, ?)",
                    (name, digest(key), at, at, at, self.seal.close(body, name)),
                )
                for i, c in enumerate(calls):
                    self._add_call(id, i, c)
                self._count()
        self._ring()
        return True

    def _row(self, id: str) -> sqlite3.Row:
        row = self.db.execute("SELECT * FROM incident WHERE id = ?", (self.seal.name(id),)).fetchone()
        if not row:
            raise Missing
        if row["body"] is None:
            raise Expired
        if self._too_old(row):
            self.purge()
            raise Expired
        return row

    def _body(self, row: sqlite3.Row) -> dict:
        return {**self.seal.open(row["body"], row["id"]), "version": row["version"]}

    def _too_old(self, row: sqlite3.Row) -> bool:
        at = datetime.fromisoformat(self.clock())
        if row["closed_at"]:
            return at - datetime.fromisoformat(row["closed_at"]) > self.keep_closed
        return at - datetime.fromisoformat(row["changed_at"]) > self.keep_open

    def get(self, id: str) -> dict:
        with self.lock:
            return self._body(self._row(id))

    def version(self, id: str) -> int:
        row = self.db.execute("SELECT version FROM incident WHERE id = ?", (self.seal.name(id),)).fetchone()
        return row["version"] if row else -1

    def owns(self, id: str, key: str) -> bool:
        with self.lock:
            return hmac.compare_digest(self._row(id)["owner"], digest(key))

    def _full(self) -> list[sqlite3.Row]:
        rows = self.db.execute("SELECT * FROM incident WHERE body IS NOT NULL").fetchall()
        return [r for r in rows if not self._too_old(r)]

    def all(self) -> list[dict]:
        with self.lock:
            kept = [self._body(r) for r in self._full()]
        return sorted(kept, key=lambda i: datetime.fromisoformat(i["report"]["created_at"]), reverse=True)

    def total(self) -> int:
        """Grows with every change anywhere, so the console can wait for it."""
        return self.db.execute("SELECT value FROM meta WHERE name = 'total'").fetchone()[0]

    def change(self, id: str, edit: Callable[[dict, str], None], ref: str | None = None, alive: bool = True) -> dict:
        """Applies one edit. The same `ref` twice counts once, so a phone on a bad line can safely repeat itself.

        While it is edited, `version` in the body is the one that the change will get. With `alive` off the change does
        not count as a sign of life, so the incident is not kept for longer.
        """
        with self.lock:
            row = self._row(id)
            name = row["id"]
            body = self._body(row)
            if ref and self.db.execute("SELECT 1 FROM seen WHERE incident = ? AND ref = ?", (name, ref)).fetchone():
                return body
            body["version"] += 1
            before = json.dumps(body)
            at = self.clock()
            edit(body, at)
            changed = json.dumps(body) != before
            with self._writing():
                if ref:
                    self.db.execute("INSERT INTO seen VALUES (?, ?)", (name, ref))
                if changed:
                    closed = row["closed_at"] or (None if inc.is_open(body) else at)
                    kept = {k: v for k, v in body.items() if k != "version"}
                    self.db.execute(
                        "UPDATE incident SET version = ?, changed_at = ?, closed_at = ?, body = ? WHERE id = ?",
                        (
                            body["version"],
                            at if alive else row["changed_at"],
                            closed,
                            self.seal.close(kept, name),
                            name,
                        ),
                    )
                    self._count()
        if changed:
            self._ring(name)
        else:
            body["version"] = row["version"]
        return body

    def _empty(self, names: list[str]) -> None:
        """Forgets the report, the conversation and the phone numbers. The empty row says "expired"."""
        if not names:
            return
        with self._writing():
            for name in names:
                self.db.execute("DELETE FROM seen WHERE incident = ?", (name,))
                self.db.execute("DELETE FROM call WHERE incident = ?", (name,))
                self.db.execute(
                    "UPDATE incident SET body = NULL, version = version + 1, closed_at = COALESCE(closed_at, ?) "
                    "WHERE id = ?",
                    (self.clock(), name),
                )
                self._count()
        # The log beside the database still holds what was just deleted, until it is emptied.
        self.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        self._ring(*names)

    def purge(self) -> int:
        """Forgets whatever has had its time."""
        with self.lock:
            rows = self.db.execute("SELECT * FROM incident WHERE body IS NOT NULL").fetchall()
            old = [r["id"] for r in rows if self._too_old(r)]
            self._empty(old)
            at = datetime.fromisoformat(self.clock())
            before = lambda ago: (at - ago).isoformat(timespec="milliseconds")  # noqa: E731
            with self._writing():
                self.db.execute("DELETE FROM incident WHERE body IS NULL AND closed_at < ?", (before(KEEP_EMPTY),))
                self.db.execute("DELETE FROM used WHERE at < ?", (before(timedelta(days=1)),))
                self.db.execute("DELETE FROM record WHERE at < ?", (before(KEEP_RECORD),))
                self.db.execute("DELETE FROM session WHERE until < ?", (self.clock(),))
        return len(old)

    def erase(self, id: str) -> None:
        """At the person's own wish, at once."""
        with self.lock:
            self._empty([self._row(id)["id"]])

    # --- the phone at the other end -------------------------------------------------------------------------------

    def heard(self, id: str, after: int = -1) -> None:
        """The phone was in touch, and has everything up to version `after`."""
        with self.lock:
            row = self._row(id)
            self.db.execute("UPDATE incident SET phone_at = ? WHERE id = ?", (self.clock(), row["id"]))
            body = self._body(row)
            fresh = any(m.get("v", 0) <= after and "received" not in m for m in body["messages"] if inc.is_question(m))
            if inc.is_open(body) and (fresh or "phoneQuietSince" in body):
                self.change(id, lambda b, at: inc.phone_heard(b, at, after), alive=False)

    def find_quiet(self, longer_than: timedelta) -> int:
        """Marks the open incidents whose phone has not been in touch."""
        with self.lock:
            limit = (datetime.fromisoformat(self.clock()) - longer_than).isoformat(timespec="milliseconds")
            if self.began > limit:
                return 0
            rows = self.db.execute(
                "SELECT * FROM incident WHERE body IS NOT NULL AND closed_at IS NULL AND phone_at < ?", (limit,)
            ).fetchall()
            found = 0
            for row in rows:
                body = self._body(row)
                if "phoneQuietSince" not in body and not self._too_old(row):
                    since = row["phone_at"]
                    self.change(body["id"], lambda b, _, since=since: b.update(phoneQuietSince=since), alive=False)
                    found += 1
        return found

    # --- calls and texts to the contacts --------------------------------------------------------------------------

    def _add_call(self, incident: str, position: int, c: dict, status: str = "waiting", attempts: int = 0) -> None:
        name = self.seal.name(c["token"])
        kept = {k: c.get(k) for k in ("token", "name", "phone", "language", "script", "texts")}
        self.db.execute(
            "INSERT INTO call (token, incident, position, sealed, status, attempts) VALUES (?, ?, ?, ?, ?, ?)",
            (name, self.seal.name(incident), position, self.seal.close({**kept, "incident": incident}, name),
             status, attempts),
        )  # fmt: skip

    def _call(self, row: sqlite3.Row) -> dict:
        return {**dict(row), **self.seal.open(row["sealed"], row["token"])}

    def calls(self, incident: str) -> list[dict]:
        with self.lock:
            rows = self.db.execute(
                "SELECT * FROM call WHERE incident = ? ORDER BY position", (self.seal.name(incident),)
            ).fetchall()
        return [self._call(r) for r in rows]

    def call(self, token: str) -> dict | None:
        row = self.db.execute("SELECT * FROM call WHERE token = ?", (self.seal.name(token),)).fetchone()
        return self._call(row) if row else None

    def set_call(self, token: str, status: str, attempted: bool = False) -> None:
        with self.lock:
            self.db.execute(
                "UPDATE call SET status = ?, attempts = attempts + ? WHERE token = ?",
                (status, int(attempted), self.seal.name(token)),
            )
        self._ring()

    def set_sid(self, token: str, sid: str | None) -> None:
        with self.lock:
            self.db.execute("UPDATE call SET sid = ? WHERE token = ?", (sid, self.seal.name(token)))

    def set_texted(self, token: str, texted: str) -> None:
        """no, phone, failed (the phone could not), server, ended (the end was sent as well) or skipped."""
        with self.lock:
            self.db.execute("UPDATE call SET texted = ? WHERE token = ?", (texted, self.seal.name(token)))

    def phone_texted(self, incident: str, names: list[str], failed: bool) -> None:
        """What the phone says of its own messages. Two contacts can share a first name, so names are counted."""
        left = Counter(names)
        for c in self.calls(incident):
            if failed and c["texted"] == "no":
                self.set_texted(c["token"], "failed")
            elif not failed and left[c["name"]] > 0:
                left[c["name"]] -= 1
                if c["texted"] in ("no", "failed"):
                    self.set_texted(c["token"], "phone")

    def unfinished(self, rounds: int) -> list[str]:
        """Incidents whose calls were cut off by a restart."""
        with self.lock:
            rows = self.db.execute(
                "SELECT DISTINCT i.* FROM call c JOIN incident i ON i.id = c.incident "
                "WHERE i.closed_at IS NULL AND i.body IS NOT NULL "
                "AND c.status NOT IN ('going', 'skipped') AND c.attempts < ?",
                (rounds,),
            ).fetchall()
            return [self._body(r)["id"] for r in rows if not self._too_old(r)]

    def to_text(self, older_than: timedelta) -> list[dict]:
        """Contacts who need the server's own message: the phone's failed, or nothing was heard of it in time."""
        with self.lock:
            limit = (datetime.fromisoformat(self.clock()) - older_than).isoformat(timespec="milliseconds")
            rows = self.db.execute(
                "SELECT c.* FROM call c JOIN incident i ON i.id = c.incident WHERE i.body IS NOT NULL "
                "AND ((i.closed_at IS NULL AND (c.texted = 'failed' OR (c.texted = 'no' AND i.created_at < ?))) "
                "OR (i.closed_at IS NOT NULL AND c.texted = 'server'))",
                (limit,),
            ).fetchall()
            return [self._call(r) for r in rows]

    def use(self, kind: str, phone: str, per_hour: int, per_day: int) -> bool:
        """Counts one call or text. False when this number, or the whole server, has had enough."""
        number = self.seal.name("".join(c for c in phone if c.isdigit()))
        at = datetime.fromisoformat(self.clock())
        hour, day = ((at - timedelta(hours=h)).isoformat(timespec="milliseconds") for h in (1, 24))
        with self._writing():
            one = self.db.execute(
                "SELECT COUNT(*) FROM used WHERE kind = ? AND number = ? AND at > ?", (kind, number, hour)
            ).fetchone()[0]
            every = self.db.execute("SELECT COUNT(*) FROM used WHERE kind = ? AND at > ?", (kind, day)).fetchone()[0]
            if one >= per_hour or every >= per_day:
                return False
            self.db.execute("INSERT INTO used VALUES (?, ?, ?)", (self.clock(), kind, number))
        return True

    # --- codes for making reports ---------------------------------------------------------------------------------

    def add_code(self, name: str, code: str, until: str | None, per_day: int) -> None:
        """Under a name that exists it takes the place of the old one, which stops working."""
        with self._writing():
            self.db.execute("INSERT OR REPLACE INTO code VALUES (?, ?, ?, ?)", (name, self._code(code), until, per_day))

    def remove_code(self, name: str) -> bool:
        with self._writing():
            return self.db.execute("DELETE FROM code WHERE name = ?", (name,)).rowcount > 0

    def codes(self) -> list[dict]:
        day = self._ago(hours=24)
        rows = self.db.execute(
            "SELECT name, until, per_day, (SELECT COUNT(*) FROM used "
            "WHERE kind = 'report' AND number = code AND at > ?) AS today FROM code ORDER BY name",
            (day,),
        ).fetchall()
        return [dict(r) for r in rows]

    def _code(self, code: str) -> str:
        return self.seal.name(f"code {tidy_code(code)}")

    def _ago(self, **time: float) -> str:
        return (datetime.fromisoformat(self.clock()) - timedelta(**time)).isoformat(timespec="milliseconds")

    def code_works(self, code: str) -> bool:
        return self._find_code(code) is not None

    def _find_code(self, code: str) -> sqlite3.Row | None:
        return self.db.execute(
            "SELECT * FROM code WHERE code = ? AND (until IS NULL OR until > ?)", (self._code(code), self.clock())
        ).fetchone()

    def _use_code(self, code: str) -> None:
        row = self._find_code(code)
        if not row:
            raise Refused
        used = self.db.execute(
            "SELECT COUNT(*) FROM used WHERE kind = 'report' AND number = ? AND at > ?",
            (row["code"], self._ago(hours=24)),
        ).fetchone()[0]
        if used >= row["per_day"]:
            raise Refused
        self.db.execute("INSERT INTO used VALUES (?, 'report', ?)", (self.clock(), row["code"]))

    # --- dispatchers ----------------------------------------------------------------------------------------------

    def set_dispatcher(self, name: str, password: str | None) -> bool:
        """`password` is already hashed. None takes the person out. Either way they are signed out everywhere."""
        with self._writing():
            self.db.execute("DELETE FROM session WHERE dispatcher = ?", (name,))
            if password is None:
                return self.db.execute("DELETE FROM dispatcher WHERE name = ?", (name,)).rowcount > 0
            self.db.execute("INSERT OR REPLACE INTO dispatcher VALUES (?, ?)", (name, password))
        return True

    def dispatchers(self) -> dict[str, str]:
        return {r["name"]: r["password"] for r in self.db.execute("SELECT * FROM dispatcher ORDER BY name")}

    def add_session(self, token: str, name: str, until: str) -> None:
        with self.lock:
            self.db.execute("INSERT INTO session VALUES (?, ?, ?)", (self.seal.name(token), name, until))

    def session(self, token: str) -> str | None:
        row = self.db.execute(
            "SELECT dispatcher FROM session WHERE token = ? AND until > ?", (self.seal.name(token), self.clock())
        ).fetchone()
        return row["dispatcher"] if row else None

    def end_session(self, token: str) -> None:
        with self.lock:
            self.db.execute("DELETE FROM session WHERE token = ?", (self.seal.name(token),))

    def note(self, who: str, did: str, incident: str | None = None) -> None:
        """Who did what and when. Never what was said."""
        with self.lock:
            short = self.seal.name(incident)[:12] if incident else None
            self.db.execute("INSERT INTO record VALUES (?, ?, ?, ?)", (self.clock(), who, did, short))

    def record(self) -> list[dict]:
        return [dict(r) for r in self.db.execute("SELECT * FROM record ORDER BY at")]

    # --- for whoever keeps the server running ---------------------------------------------------------------------

    def works(self) -> bool:
        try:
            with self._writing():
                self.db.execute("UPDATE meta SET value = value WHERE name = 'total'")
            return True
        except sqlite3.Error:
            return False

    def numbers(self) -> dict[str, int]:
        one = lambda sql: self.db.execute(sql).fetchone()[0]  # noqa: E731
        with self.lock:
            return {
                "incidents_open": one("SELECT COUNT(*) FROM incident WHERE body IS NOT NULL AND closed_at IS NULL"),
                "incidents_kept": one("SELECT COUNT(*) FROM incident WHERE body IS NOT NULL"),
                "calls_last_day": one("SELECT COUNT(*) FROM used WHERE kind = 'call'"),
                "texts_last_day": one("SELECT COUNT(*) FROM used WHERE kind = 'text'"),
                "dispatchers_signed_in": one("SELECT COUNT(*) FROM session"),
            }
