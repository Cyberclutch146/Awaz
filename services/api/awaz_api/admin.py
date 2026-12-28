"""For whoever keeps the server running.

uv run python -m awaz_api.admin new-key                a key for AWAZ_DATA_KEY
uv run python -m awaz_api.admin add-dispatcher NAME    asks for a password; also changes one
uv run python -m awaz_api.admin remove-dispatcher NAME
uv run python -m awaz_api.admin dispatchers
uv run python -m awaz_api.admin add-code NAME          a code that lets one phone make live reports, shown once
         [--days N]    how long it works; for ever if left out
         [--per-day N] how many reports in 24 hours, 10 if left out
uv run python -m awaz_api.admin remove-code NAME       withdraws it at once
uv run python -m awaz_api.admin codes                  name, end, reports in the last 24 hours, limit
uv run python -m awaz_api.admin record                 who did what, for the last 90 days
uv run python -m awaz_api.admin check                  whether the settings are complete
"""

import argparse
import getpass
import sys
from datetime import datetime, timedelta

from .app import open_store
from .config import Settings
from .people import SHORTEST, hashed
from .seal import new_key
from .store import new_code


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument(
        "what",
        choices=["new-key", "add-dispatcher", "remove-dispatcher", "dispatchers", "add-code", "remove-code", "codes"]
        + ["record", "check"],
    )
    parser.add_argument("name", nargs="?", default="")
    parser.add_argument("--days", type=int)
    parser.add_argument("--per-day", type=int, default=10)
    args = parser.parse_args(argv)
    name = args.name.strip()

    if args.what == "new-key":
        print(new_key())
        return 0
    settings = Settings.from_env()
    if args.what == "check":
        for problem in settings.problems():
            print(problem)
        return 1 if settings.problems() else 0
    store = open_store(settings)
    if args.what == "dispatchers":
        print("\n".join(store.dispatchers()))
    elif args.what == "codes":
        for c in store.codes():
            print(c["name"], c["until"] or "no end", c["today"], c["per_day"], sep="\t")
    elif args.what == "record":
        for r in store.record():
            print(r["at"], r["who"], r["did"], r["incident"] or "", sep="\t")
    elif not 0 < len(name) <= 60:
        print("Which name?", file=sys.stderr)
        return 2
    elif args.what == "remove-dispatcher":
        if not store.set_dispatcher(name, None):
            print("Nobody has that name.", file=sys.stderr)
            return 1
        store.note("admin", f"removed {name}")
    elif args.what == "remove-code":
        if not store.remove_code(name):
            print("No code has that name.", file=sys.stderr)
            return 1
        store.note("admin", f"withdrew the code {name}")
    elif args.what == "add-code":
        if args.per_day < 1 or (args.days is not None and args.days < 1):
            print("At least 1.", file=sys.stderr)
            return 2
        code = new_code()
        until = args.days and datetime.fromisoformat(store.clock()) + timedelta(days=args.days)
        store.add_code(name, code, until.isoformat(timespec="milliseconds") if until else None, args.per_day)
        store.note("admin", f"made the code {name}")
        print(code)
    else:
        # Not as an argument: those stay in the shell's history.
        password = getpass.getpass("Password: ") if sys.stdin.isatty() else sys.stdin.readline().rstrip("\n")
        if len(password) < SHORTEST:
            print(f"At least {SHORTEST} characters.", file=sys.stderr)
            return 1
        store.set_dispatcher(name, hashed(password))
        store.note("admin", f"added {name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
