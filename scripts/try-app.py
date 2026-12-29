"""Installs Awaz Test on the one emulator that is running, sets it up as a made-up person, sends one SOS, updates it.

python3 scripts/try-app.py awaz-test.apk next.apk pictures

Never run it with a real phone plugged in: the SMS and the call are real to whatever it runs on. It refuses to.

It taps what is on the screen by its words, as a person would, and stops at the first thing that is not there.
"""

import json
import re
import sqlite3
import struct
import subprocess
import sys
import time
import xml.etree.ElementTree as ET
from pathlib import Path

APP = "app.awaz.mobile"


def sheet(folder: Path) -> None:
    from PIL import Image

    files, w, h, across = sorted(folder.glob("*.png")), 270, 600, 7
    page = Image.new("RGB", (w * across, h * -(-len(files) // across)))
    for n, f in enumerate(files):
        page.paste(Image.open(f).convert("RGB").resize((w, h)), (n % across * w, n // across * h))
    page.save(folder / "sheet.jpg", quality=70)


if sys.argv[1] == "--sheet":
    sheet(Path(sys.argv[2]))
    raise SystemExit

apk, newer, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])
out.mkdir(exist_ok=True)
shots = 0


def adb(*args: str, check: bool = True) -> str:
    done = subprocess.run(["adb", *args], capture_output=True, text=True, timeout=300)
    if check and done.returncode:
        raise SystemExit(f"adb {' '.join(args)}: {done.stdout}{done.stderr}")
    return done.stdout


def shell(command: str) -> str:
    return adb("shell", command, check=False)


def picture(name: str) -> None:
    global shots
    shots += 1
    shell("screencap -p /sdcard/s.png")
    adb("pull", "/sdcard/s.png", str(out / f"{shots:02}-{name}.png"))


def nodes() -> list[dict]:
    for _ in range(8):
        shell("rm -f /sdcard/w.xml; uiautomator dump /sdcard/w.xml")
        text = shell("cat /sdcard/w.xml")
        if text.startswith("<?xml"):
            return [n.attrib for n in ET.fromstring(text).iter("node")]
        time.sleep(1)
    raise SystemExit("the screen could not be read")


def words(n: dict) -> str:
    return n.get("content-desc") or n.get("text") or ""


def find(want: str, seconds: float = 20, whole: bool = False) -> dict | None:
    end = time.time() + seconds
    while True:
        fits = [n for n in nodes() if (words(n) == want if whole else want.lower() in words(n).lower())]
        if fits:
            return next((n for n in fits if n["clickable"] == "true"), fits[0])
        if time.time() > end:
            return None


def middle(n: dict) -> tuple[int, int]:
    a, b, c, d = map(int, re.findall(r"\d+", n["bounds"]))
    return (a + c) // 2, (b + d) // 2


def see(want: str, seconds: float = 20) -> dict:
    n = find(want, seconds)
    if not n:
        picture("missing")
        there = [words(x) for x in nodes() if words(x)]
        raise SystemExit(f"not on the screen: {want!r}\nthere is: {there}\n{shell('logcat -d -s ReactNativeJS AndroidRuntime | tail -40')}")
    print("saw:", want, flush=True)
    return n


def tap(want: str, whole: bool = True, scroll: bool = False) -> None:
    n = find(want, 3 if scroll else 20, whole)
    for _ in range(6):
        if n or not scroll:
            break
        shell("input swipe 540 1500 540 900 400")
        n = find(want, 1, whole)
    x, y = middle(n or see(want, 0))
    shell(f"input tap {x} {y}")
    print("tapped:", want, flush=True)
    time.sleep(1.5)


def fill(at: int, text: str) -> None:
    """Types into the field with this number on the screen, counted from the top."""
    fields = [n for n in nodes() if n["class"].endswith("EditText")]
    x, y = middle(fields[at])
    shell(f"input tap {x} {y}")
    time.sleep(1)
    shell(f"input text '{text.replace(' ', '%s')}'")
    time.sleep(1)
    if "mInputShown=true" in shell("dumpsys input_method"):
        shell("input keyevent 4")
        time.sleep(1)


def ok(what: str, true: object, more: object = "") -> None:
    if not true:
        picture("wrong")
        raise SystemExit(f"WRONG: {what} {more}")
    print("ok:", what, flush=True)


def texts() -> list[tuple[str, str]]:
    """Every SMS that left, oldest first: to whom, and what."""
    rows = shell("content query --uri content://sms --projection address:body --sort '_id ASC'")
    return re.findall(r"Row: \d+ address=(\S*), body=(.*?)(?=\nRow: |\Z)", rows, re.S)


def calls() -> list[str]:
    """Every number that was dialled, those under way included."""
    done = re.findall(r"number=(\S+)", shell("content query --uri content://call_log/calls --projection number"))
    return done + re.findall(r"to\s+(\+?\d+)\s*:", adb("emu", "gsm", "list", check=False))


def in_front() -> bool:
    return APP in shell("dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'")


def open_app() -> None:
    shell(f"monkey -p {APP} -c android.intent.category.LAUNCHER 1")


FOLDER = f"/data/data/{APP}/files/SQLite"


def database() -> Path:
    """A copy of what the app remembers. The emulator allows this; a phone does not."""
    here = out.parent / "copy"
    here.mkdir(exist_ok=True)
    for f in here.iterdir():
        f.unlink()
    for end in ("", "-wal"):
        adb("pull", f"{FOLDER}/awaz.db{end}", str(here / f"awaz.db{end}"), check=not end)
    return here / "awaz.db"


def remembered() -> dict:
    with sqlite3.connect(database()) as db:
        return {
            "state": json.loads(db.execute("SELECT value FROM kv WHERE key = 'state'").fetchone()[0]),
            "phrases": db.execute("SELECT * FROM phrase ORDER BY id").fetchall(),
            "takes": db.execute("SELECT * FROM take ORDER BY n").fetchall(),
        }


ok("this is an emulator", shell("getprop ro.boot.qemu").strip() == "1" or "ranchu" in shell("getprop ro.hardware"))

# Without moving pictures the screen can be read at any time. It is also how some people set their phone.
for name in ("window_animation_scale", "transition_animation_scale", "animator_duration_scale"):
    shell(f"settings put global {name} 0")
adb("install", apk)
print(shell(f"dumpsys package {APP} | grep -E 'versionName|primaryCpuAbi'"))
adb("logcat", "-c")
shell(f"monkey -p {APP} -c android.intent.category.LAUNCHER 1")

see("Finish setup", 90)
picture("first-start")
tap("Finish setup", whole=False)
see("English")
picture("language")
tap("Next")
see("Awaz")
picture("welcome")
tap("Start")
see("What Awaz may use")
tap("Location", whole=False)
tap("Sending messages", whole=False)
tap("Health details", whole=False, scroll=True)
picture("consent")
tap("Next")
see("About you")
fill(0, "Test Person")
fill(1, "40")
fill(2, "1 Example Road")
picture("about-you")
tap("Next")
tap("Add", whole=False)
# Emergency numbers are not taken as contacts, however they are typed.
fill(0, "Mitali Example")
for number in ("112", "+91112", "100", "101", "102", "108", "7233000100", "+917570000100"):
    fill(1, number)
    tap("Save", scroll=True)
    ok(f"{number} is refused as a contact", find("Type a mobile number", 5))
    fields = [n for n in nodes() if n["class"].endswith("EditText")]
    x, y = middle(fields[1])
    shell(f"input tap {x} {y}; input keyevent 123; for i in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15; do input keyevent 67; done")
    if "mInputShown=true" in shell("dumpsys input_method"):
        shell("input keyevent 4")
        time.sleep(1)
picture("refused")
fill(1, "9800000001")
picture("contact")
tap("Save", scroll=True)
see("Mitali Example")
tap("Add", whole=False)
fill(0, "Ravi Example")
fill(1, "9800000002")
tap("Save", scroll=True)
see("Ravi Example")
tap("Next")
tap("Skip", whole=False)
see("What your phone will ask")
tap("Allow Location")
tap("While using the app")
tap("Allow SMS")
tap("Allow")
tap("Allow Phone calls", scroll=True)
tap("Allow")
picture("permissions")
tap("Next")
picture("home")
tap("SOS", whole=False)
see("Ambulance")
tap("Ambulance", whole=False)
tap("Chest pain", whole=False)
picture("picked")
tap("Done", whole=False)
see("Your contacts get a real SMS")
picture("check-the-message")
ok("nothing went before Send", not texts() and not calls())
tap("Send")

# From here on the screen counts seconds, and reading its words takes longer than that: so by picture and by place.
A, B = "+919800000001", "+919800000002"
LEFT, RIGHT = (308, 900), (770, 900)  # "Stop calling" or "Yes", and "Call now" or "No", on this emulator


def press(where: tuple[int, int], what: str) -> None:
    shell(f"input tap {where[0]} {where[1]}")
    print("pressed:", what, flush=True)
    time.sleep(0.7)


def on_the_line() -> str:
    return re.sub(r"\s+", " ", adb("emu", "gsm", "list", check=False).replace("OK", "")).strip()


def in_call() -> bool:
    """What Awaz itself goes by, asked of Android."""
    return bool(re.search(r"MODE_(IN_CALL|IN_COMMUNICATION|CALL)", shell("dumpsys audio | grep -m3 -iE 'mode *(\\(|:|=)|mMode'")))


start = time.time()
accepted = hung = over = 0.0
seen = ""
while time.time() < start + 120 and not over:
    line, busy, front = on_the_line(), in_call(), in_front()
    look = f"line: {line or '-'} | in a call: {busy} | Awaz in front: {front}"
    if look != seen:
        seen = look
        print(f"{time.time() - start:5.1f} s: {look}", flush=True)
        picture("call")
    if line and not accepted:
        print("answering:", adb("emu", "gsm", "accept", A, check=False).strip(), flush=True)
        accepted = time.time()
    if accepted and not hung and time.time() > accepted + 20:
        picture("talking")
        print("hanging up:", adb("emu", "gsm", "cancel", A, check=False).strip(), flush=True)
        hung = time.time()
    if (hung and time.time() > hung + 6) or (not line and A in calls()):
        over = time.time()
    time.sleep(0.3)
print(shell("dumpsys audio | grep -iE 'mode' | head -8"))
if not in_front():
    open_app()
    time.sleep(2)
time.sleep(2)
picture("did-they-answer")
press(RIGHT, "No")
picture("the-next")
press(LEFT, "Stop calling")
picture("stopped")
print("texts:", texts(), "calls:", calls())
ok("the first contact was rung", set(calls()) == {A}, calls())
ok("each contact got the SMS, and nobody else", sorted({to for to, _ in texts()}) == [A, B], texts())
ok("it says what is wrong", all("ambulance" in body.lower() and "chest pain" in body.lower() for _, body in texts()), texts())
ok("the 112 row says that nothing went", find("Simulated 112, Test only", 2) or find("Test only", 5))
ok("a real message is not called a test", not find("This was a test", 1))
time.sleep(14)
ok("a call that was stopped is not made", B not in calls(), calls())

before = (len(calls()), len(texts()))
tap("Call Simulated 112", scroll=True)
time.sleep(3)
ok("112 opens no dialer, calls nobody and texts nobody", in_front() and (len(calls()), len(texts())) == before)
see("can't reach the real number")
picture("112-is-simulated")

tap("This was a mistake")
tap("Yes, a mistake")
end = time.time() + 30
while sum("FALSE ALARM" in body for _, body in texts()) < 2 and time.time() < end:
    time.sleep(1)
ok("both are told that it was a mistake", {to for to, body in texts() if "FALSE ALARM" in body} == {A, B}, texts())
picture("mistake")
ok("nobody else was ever reached", {to for to, _ in texts()} | set(calls()) == {A, B}, (texts(), calls()))

# An update. The recordings are made-up figures in the app's own form, not anybody's voice: the emulator has no microphone.
adb("root")
adb("wait-for-device")
time.sleep(3)
shell(f"am force-stop {APP}")
copy = database()
with sqlite3.connect(copy) as db:
    for n, phrase in enumerate(("help", "ambulance", "chest_pain")):
        db.execute("INSERT INTO phrase VALUES (?, ?, 0)", (phrase, 1.0))
        for take in range(3):
            figures = [((i * (7 + n) + take) % 13) / 13 for i in range(26 * 50)]
            db.execute(
                "INSERT INTO take (phrase, sound, noise) VALUES (?, ?, ?)",
                (phrase, struct.pack(f"<{26 * 50}f", *figures), struct.pack("<26f", *([0.0] * 26))),
            )
db.close()
db = sqlite3.connect(copy)
db.execute("PRAGMA wal_checkpoint(TRUNCATE)")
db.close()
owner = shell(f"stat -c %U {FOLDER}/awaz.db").strip()
shell(f"rm -f {FOLDER}/awaz.db-wal {FOLDER}/awaz.db-shm")
adb("push", str(copy), f"{FOLDER}/awaz.db")
shell(f"chown {owner}:{owner} {FOLDER}/awaz.db; restorecon -R {FOLDER}")
open_app()
see("Tap, then speak", 40)
shell(f"am force-stop {APP}")
old, was = remembered(), shell(f"dumpsys package {APP} | grep versionCode")
adb("install", "-r", newer)
now = shell(f"dumpsys package {APP} | grep versionCode")
print(was.strip(), "->", now.strip())
ok("the newer file went over the older one", int(re.search(r"=(\d+)", now)[1]) == int(re.search(r"=(\d+)", was)[1]) + 1)
open_app()
see("Tap, then speak", 40)
ok("no setup is asked for", not find("Finish setup", 1))
picture("after-the-update")
new = remembered()
ok("the setup and the contacts are the same", new["state"] == old["state"] and len(new["state"]["contacts"]) == 2)
ok("the recordings are the same", new["takes"] == old["takes"] and len(new["takes"]) == 9 and new["phrases"] == old["phrases"])
allowed = shell(f"dumpsys package {APP} | grep -E 'permission.(SEND_SMS|CALL_PHONE): granted'")
ok("the permissions are still given", allowed.count("granted=true") == 2, allowed)

# Without the permissions to text and call, the screen says so and offers it, and the call then goes out.
shell(f"am force-stop {APP}; pm revoke {APP} android.permission.CALL_PHONE; pm revoke {APP} android.permission.SEND_SMS")
open_app()
tap("Use pictures", scroll=True)
tap("Ambulance", whole=False)
tap("Chest pain", whole=False)
tap("Done", whole=False)
see("Awaz is not allowed to use it")
picture("told-before-send")
already, written = len(calls()), len(texts())
tap("Send")
see("Awaz is not allowed to make phone calls", 30)
picture("not-allowed-to-call")
ok("no call and no SMS without the permissions", len(calls()) == already and len(texts()) == written)
ok("the screen does not call it a test", not find("This was a test", 1))
tap("Fix this", scroll=True)
tap("Allow")
end = time.time() + 40
while len(texts()) < written + 2 and time.time() < end:
    time.sleep(1)
ok("after allowing it the SMS go out by themselves", sorted(to for to, _ in texts()[written:]) == [A, B], texts()[written:])
tap("Allow Phone calls", scroll=True)
tap("Allow")
picture("allowed-now")
tap("Call them again", scroll=True)
end = time.time() + 40
while len(calls()) == already and time.time() < end:
    time.sleep(0.5)
ok("after allowing it the call goes out", len(calls()) > already and set(calls()) <= {A, B}, calls())
time.sleep(3)
picture("called-after-allowing")
crash = shell("logcat -d -b crash")
ok("it never crashed", APP not in crash, crash)
print("done")
