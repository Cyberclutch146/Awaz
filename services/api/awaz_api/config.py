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
    # In production nothing starts half set up. See `problems`.
    production: bool = False
    # Seals the data on disk. Without it a key file is made beside the database, which is enough only at home.
    data_key: str = field(default="", repr=False)
    schema: Path = SCHEMA
    # Without a key the dispatcher console is closed, not open.
    # Outside production it stands in for signing in; in production there are only names and passwords.
    dispatch_key: str = field(default="", repr=False)
    metrics_key: str = field(default="", repr=False)
    web_origins: tuple[str, ...] = ("http://localhost:3000",)
    # "off", "simulated" or "twilio"
    relay: str = "off"
    # Only these numbers are ever called. Everyone else is skipped, whatever the phone asks.
    relay_numbers: tuple[str, ...] = ()
    # On purpose only: every contact with an Indian mobile number may be called and written to. The limits stay.
    relay_anyone: bool = False
    # Whether making a report takes a code from the operator. In production it always does.
    codes: bool = False
    public_url: str = ""
    # How often one number may be called, and texted, in an hour, and all of them together in a day.
    per_number: int = 6
    per_day: int = 200
    # The phone writes to the contacts itself. After this long without its word the server does.
    text_after_seconds: float = 45
    quiet_after_seconds: float = 75
    # Proxies whose word is taken for who is asking.
    trusted_proxies: str = "127.0.0.1"
    twilio_sid: str = ""
    twilio_token: str = field(default="", repr=False)
    twilio_from: str = ""
    keep_closed_hours: float = 24
    keep_open_hours: float = 72

    @property
    def needs_code(self) -> bool:
        return self.codes or self.production

    def problems(self) -> list[str]:
        """What stands in the way of starting. Empty when all is well."""
        found = []
        if self.relay not in ("off", "simulated", "twilio"):
            found.append("AWAZ_RELAY must be off, simulated or twilio")
        if self.relay == "twilio" and not (
            self.twilio_sid and self.twilio_token and self.twilio_from and self.public_url
        ):
            found.append("Twilio needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM and AWAZ_PUBLIC_URL")
        if self.relay_anyone and not self.production:
            found.append("AWAZ_RELAY_ANYONE is only for AWAZ_MODE=production")
        if self.production:
            if not self.data_key:
                found.append("AWAZ_DATA_KEY is missing")
            if self.dispatch_key:
                found.append("AWAZ_DISPATCH_KEY is a shared key: add dispatchers by name instead")
            if self.relay == "simulated":
                found.append("AWAZ_RELAY=simulated only pretends to call")
            if not self.public_url.startswith("https://"):
                found.append("AWAZ_PUBLIC_URL must be https")
            if not all(o.startswith("https://") for o in self.web_origins):
                found.append("AWAZ_WEB_ORIGINS must all be https")
        return found

    @staticmethod
    def from_env() -> "Settings":
        e = os.environ.get
        return Settings(
            database=e("AWAZ_DB", "awaz.db"),
            production=e("AWAZ_MODE", "test") == "production",
            data_key=e("AWAZ_DATA_KEY", ""),
            metrics_key=e("AWAZ_METRICS_KEY", ""),
            per_number=int(e("AWAZ_PER_NUMBER", "6")),
            per_day=int(e("AWAZ_PER_DAY", "200")),
            trusted_proxies=e("AWAZ_TRUSTED_PROXIES", "127.0.0.1"),
            schema=Path(e("AWAZ_SCHEMA", str(SCHEMA))),
            dispatch_key=e("AWAZ_DISPATCH_KEY", ""),
            web_origins=_list("AWAZ_WEB_ORIGINS") or ("http://localhost:3000",),
            relay=e("AWAZ_RELAY", "off"),
            relay_numbers=_list("AWAZ_RELAY_NUMBERS"),
            relay_anyone=e("AWAZ_RELAY_ANYONE", "") == "yes",
            codes=e("AWAZ_CODES", "") == "yes",
            public_url=e("AWAZ_PUBLIC_URL", "").rstrip("/"),
            twilio_sid=e("TWILIO_ACCOUNT_SID", ""),
            twilio_token=e("TWILIO_AUTH_TOKEN", ""),
            twilio_from=e("TWILIO_FROM", ""),
        )
