"""Incidents in SQLite, and a bell that rings when one changes."""

import asyncio
import hashlib
import hmac
import json
import sqlite3
import threading
from collections.abc import Callable, Iterator
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta

OPEN = ("sending", "active")

TABLES = """
PRAGMA journal_mode = WAL;
PRAGMA secure_delete = ON;
CREATE TABLE IF NOT EXISTS incident (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL,
  version INTEGER NOT NULL,
  changed_at TEXT NOT NULL,
  closed_at TEXT,
  body TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS seen (incident TEXT NOT NULL, ref TEXT NOT NULL, PRIMARY KEY (incident, ref));
CREATE TABLE IF NOT EXISTS call (
  token TEXT PRIMARY KEY,
  incident TEXT NOT NULL,
  position INTEGER NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  language TEXT NOT NULL,
  script TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  attempts INTEGER NOT NULL DEFAULT 0
);
"""


def now() -> str:
    return datetime.now(UTC).isoformat(timespec="milliseconds")


def digest(secret: str) -> str:
    return hashlib.sha256(secret.encode()).hexdigest()


class Missing(Exception):
    pass


class Expired(Exception):
    pass


class Store:
    def __init__(self, path: str, keep_closed: timedelta, keep_open: timedelta):
        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.executescript(TABLES)
        self.lock = threading.RLock()
        self.keep_closed = keep_closed
        self.keep_open = keep_open
        self.clock: Callable[[], str] = now
        self._bells: set[asyncio.Event] = set()

    # --- the bell -------------------------------------------------------------------------------------------------

    def _ring(self) -> None:
        for bell in list(self._bells):
            bell.set()

    async def wait_until(self, ready: Callable[[], bool], seconds: float) -> bool:
        """True as soon as `ready`, False when the time is up. Costs nothing while nobody writes."""
        bell = asyncio.Event()
        self._bells.add(bell)
        try:
            async with asyncio.timeout(seconds):
                while not ready():
                    await bell.wait()
                    bell.clear()
            return True
        except TimeoutError:
            return False
        finally:
            self._bells.discard(bell)

    @contextmanager
    def _writing(self) -> Iterator[None]:
        """All or nothing. A write that fails must not leave the database locked for everyone else."""
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
        except BaseException:
            self.db.execute("ROLLBACK")
            raise
        self.db.execute("COMMIT")

    # --- incidents ------------------------------------------------------------------------------------------------

    def create(self, id: str, key: str, report: dict, calls: list[dict]) -> bool:
        """False when the phone is only trying again. Raises PermissionError when the id is someone else's."""
        with self.lock:
            row = self.db.execute("SELECT owner FROM incident WHERE id = ?", (id,)).fetchone()
            if row:
                if not hmac.compare_digest(row["owner"], digest(key)):
                    raise PermissionError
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
            with self._writing():
                self.db.execute(
                    "INSERT INTO incident VALUES (?, ?, 1, ?, NULL, ?)", (id, digest(key), at, json.dumps(body))
                )
                self.db.executemany(
                    "INSERT INTO call (token, incident, position, name, phone, language, script) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)",
                    [
                        (c["token"], id, i, c["name"], c["phone"], c["language"], c["script"])
                        for i, c in enumerate(calls)
                    ],
                )
        self._ring()
        return True

    def _row(self, id: str) -> sqlite3.Row:
        row = self.db.execute("SELECT * FROM incident WHERE id = ?", (id,)).fetchone()
        if not row:
            raise Missing
        if self._too_old(row):
            self.purge()
            raise Expired
        return row

    def _too_old(self, row: sqlite3.Row) -> bool:
        at = datetime.fromisoformat(self.clock())
        if row["closed_at"]:
            return at - datetime.fromisoformat(row["closed_at"]) > self.keep_closed
        return at - datetime.fromisoformat(row["changed_at"]) > self.keep_open

    def get(self, id: str) -> dict:
        with self.lock:
            row = self._row(id)
            return {**json.loads(row["body"]), "version": row["version"]}

    def version(self, id: str) -> int:
        row = self.db.execute("SELECT version FROM incident WHERE id = ?", (id,)).fetchone()
        return row["version"] if row else -1

    def owns(self, id: str, key: str) -> bool:
        with self.lock:
            return hmac.compare_digest(self._row(id)["owner"], digest(key))

    def all(self) -> list[dict]:
        with self.lock:
            rows = self.db.execute("SELECT * FROM incident WHERE body != '{}'").fetchall()
            kept = [{**json.loads(r["body"]), "version": r["version"]} for r in rows if not self._too_old(r)]
        return sorted(kept, key=lambda i: datetime.fromisoformat(i["report"]["created_at"]), reverse=True)

    def total(self) -> int:
        """Grows with every change anywhere, so the console can wait for it."""
        return self.db.execute("SELECT COALESCE(SUM(version), 0) FROM incident").fetchone()[0]

    def change(self, id: str, edit: Callable[[dict, str], None], ref: str | None = None) -> dict:
        """Applies one edit. The same `ref` twice counts once, so a phone on a bad line can safely repeat itself."""
        with self.lock:
            row = self._row(id)
            body = json.loads(row["body"])
            if ref and self.db.execute("SELECT 1 FROM seen WHERE incident = ? AND ref = ?", (id, ref)).fetchone():
                return {**body, "version": row["version"]}
            before = json.dumps(body)
            at = self.clock()
            edit(body, at)
            after = json.dumps(body)
            with self._writing():
                if ref:
                    self.db.execute("INSERT INTO seen VALUES (?, ?)", (id, ref))
                version = row["version"]
                if after != before:
                    version += 1
                    closed = row["closed_at"] or (None if body["status"] in OPEN else at)
                    self.db.execute(
                        "UPDATE incident SET version = ?, changed_at = ?, closed_at = ?, body = ? WHERE id = ?",
                        (version, at, closed, after, id),
                    )
        if after != before:
            self._ring()
        return {**body, "version": version}

    def purge(self) -> int:
        """Forgets incidents whose time is up: the report, the conversation, the phone numbers."""
        with self.lock:
            rows = self.db.execute("SELECT * FROM incident WHERE body != '{}'").fetchall()
            old = [r["id"] for r in rows if self._too_old(r)]
            if not old:
                return 0
            with self._writing():
                for id in old:
                    # The row stays, empty, so an old link says "expired" and not "never existed".
                    self.db.execute("DELETE FROM seen WHERE incident = ?", (id,))
                    self.db.execute("DELETE FROM call WHERE incident = ?", (id,))
                    self.db.execute(
                        "UPDATE incident SET body = ?, closed_at = COALESCE(closed_at, changed_at) "
                        "WHERE id = ? AND body != ?",
                        ("{}", id, "{}"),
                    )
            # The log beside the database still holds what was just deleted, until it is emptied.
            self.db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        return len(old)

    # --- calls ----------------------------------------------------------------------------------------------------

    def calls(self, incident: str) -> list[dict]:
        rows = self.db.execute("SELECT * FROM call WHERE incident = ? ORDER BY position", (incident,)).fetchall()
        return [dict(r) for r in rows]

    def call(self, token: str) -> dict | None:
        row = self.db.execute("SELECT * FROM call WHERE token = ?", (token,)).fetchone()
        return dict(row) if row else None

    def set_call(self, token: str, status: str, attempted: bool = False) -> None:
        with self.lock:
            self.db.execute(
                "UPDATE call SET status = ?, attempts = attempts + ? WHERE token = ?", (status, int(attempted), token)
            )
        self._ring()

    def unfinished(self, rounds: int) -> list[str]:
        """Incidents whose calls were cut off by a restart."""
        rows = self.db.execute(
            "SELECT DISTINCT c.incident FROM call c JOIN incident i ON i.id = c.incident "
            "WHERE i.closed_at IS NULL AND c.status NOT IN ('going', 'skipped') AND c.attempts < ?",
            (rounds,),
        ).fetchall()
        return [r["incident"] for r in rows]
