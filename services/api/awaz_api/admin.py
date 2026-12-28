"""For whoever keeps the server running.

uv run python -m awaz_api.admin new-key                a key for AWAZ_DATA_KEY
uv run python -m awaz_api.admin add-dispatcher NAME    asks for a password; also changes one
uv run python -m awaz_api.admin remove-dispatcher NAME
uv run python -m awaz_api.admin dispatchers
uv run python -m awaz_api.admin record                 who did what, for the last 90 days
uv run python -m awaz_api.admin check                  whether the settings are complete
"""

import argparse
import getpass
import sys

from .app import open_store
from .config import Settings
from .people import SHORTEST, hashed
from .seal import new_key


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument(
        "what", choices=["new-key", "add-dispatcher", "remove-dispatcher", "dispatchers", "record", "check"]
    )
    parser.add_argument("name", nargs="?", default="")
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
