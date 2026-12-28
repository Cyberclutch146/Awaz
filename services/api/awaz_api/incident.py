"""What each kind of event does to an incident. No I/O here."""

CHANNELS = ("sms112", "caregiverCall", "caregiverSms", "incidentPage", "call112")
STATUSES = ("queued", "sending", "delivered", "retrying", "failed")


def is_open(body: dict) -> bool:
    return body["status"] == "active"


def log(body: dict, at: str, kind: str, **more) -> None:
    body["timeline"].append({"at": at, "kind": kind, **more})


def message(body: dict, at: str, sender: str, text: str) -> None:
    body["messages"].append({"from": sender, "text": text, "at": at})
    log(body, at, {"user": "reply", "app": "silent"}.get(sender, "question"))


def channel(body: dict, at: str, name: str, status: str, who: str | None = None, **more) -> None:
    before = next((c for c in body["channels"] if c["channel"] == name), None)
    more = {**({"name": who} if who else {}), **more}
    entry = {"channel": name, "status": status, **more}
    if before == entry:
        return
    body["channels"] = [c for c in body["channels"] if c["channel"] != name] + [entry]
    # Being queued or tried again is not news; getting through, or not, is.
    if status in ("delivered", "failed"):
        log(body, at, status, channel=name, **more)


def location(body: dict, at: str, lat: float, lon: float, accuracy_m: float | None) -> None:
    body["report"]["location"].update(lat=lat, lon=lon, accuracy_m=accuracy_m, source="gps")
    log(body, at, "moved")


def acknowledge(body: dict, at: str, name: str | None, **more) -> None:
    log(body, at, "acknowledged", **({"name": name} if name else {}), **more)


def close(body: dict, at: str, false_alarm: bool = False) -> None:
    body["status"] = "falseAlarm" if false_alarm else "closed"
    log(body, at, "falseAlarm" if false_alarm else "closed")
