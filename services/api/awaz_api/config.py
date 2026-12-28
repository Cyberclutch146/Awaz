"""Settings from the environment. Nothing is sent to a real phone unless every line for it is set."""

import os
from dataclasses import dataclass, field
from pathlib import Path

SCHEMA = Path(__file__).resolve().parents[3] / "packages/shared/schema/report.v1.json"


def _list(name: str) -> tuple[str, ...]:
    return tuple(x.strip() for x in os.environ.get(name, "").split(",") if x.strip())


@dataclass(frozen=True)
class Settings:
    database: str = "awaz.db"
    schema: Path = SCHEMA
    # Without a key the dispatcher console is closed, not open.
    dispatch_key: str = ""
    web_origins: tuple[str, ...] = ("http://localhost:3000",)
    # "off", "simulated" or "twilio"
    relay: str = "off"
    # Only these numbers are ever called. Everyone else is skipped, whatever the phone asks.
    relay_numbers: tuple[str, ...] = ()
    public_url: str = ""
    twilio_sid: str = ""
    twilio_token: str = field(default="", repr=False)
    twilio_from: str = ""
    keep_closed_hours: float = 24
    keep_open_hours: float = 72

    @staticmethod
    def from_env() -> "Settings":
        e = os.environ.get
        return Settings(
            database=e("AWAZ_DB", "awaz.db"),
            schema=Path(e("AWAZ_SCHEMA", str(SCHEMA))),
            dispatch_key=e("AWAZ_DISPATCH_KEY", ""),
            web_origins=_list("AWAZ_WEB_ORIGINS") or ("http://localhost:3000",),
            relay=e("AWAZ_RELAY", "off"),
            relay_numbers=_list("AWAZ_RELAY_NUMBERS"),
            public_url=e("AWAZ_PUBLIC_URL", "").rstrip("/"),
            twilio_sid=e("TWILIO_ACCOUNT_SID", ""),
            twilio_token=e("TWILIO_AUTH_TOKEN", ""),
            twilio_from=e("TWILIO_FROM", ""),
        )
