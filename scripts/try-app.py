"""Installs Awaz Test on the one emulator that is running, sets it up as a made-up person and sends one SOS.

python3 scripts/try-app.py awaz-test.apk pictures

It taps what is on the screen by its words, as a person would, and stops at the first thing that is not there.
"""

import re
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

apk, out = sys.argv[1], Path(sys.argv[2])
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
fill(0, "Example Friend")
fill(1, "9800000001")
picture("contact")
tap("Save", scroll=True)
see("Example Friend")
tap("Next")
tap("Skip", whole=False)
see("What your phone will ask")
picture("permissions")
asked = [words(n) for n in nodes()]
if any("SMS" in w or "Phone calls" in w for w in asked):
    raise SystemExit(f"it asks for SMS or calls: {asked}")
tap("Allow Location")
tap("While using the app")
tap("Next")
picture("home")
tap("SOS", whole=False)
see("Ambulance")
picture("pictures")
tap("Ambulance", whole=False)
tap("Chest pain", whole=False)
picture("picked")
tap("Done", whole=False)
see("Send")
picture("check-the-message")
tap("Send")
time.sleep(8)
see("Test only")
picture("sending")
time.sleep(20)
picture("later")

# Nothing may have left, and no other app may have been opened.
front = shell("dumpsys activity activities | grep -m1 -E 'topResumedActivity|mResumedActivity'")
print(front)
sent = shell("content query --uri content://sms --projection address")
calls = shell("content query --uri content://call_log/calls --projection number")
print("messages on the phone:", sent, "calls on the phone:", calls)
if APP not in front or "Row:" in sent or "Row:" in calls:
    raise SystemExit("something left the app")

# Closed and opened again, it still knows the person and the report that is going on.
shell(f"am force-stop {APP}")
shell(f"monkey -p {APP} -c android.intent.category.LAUNCHER 1")
time.sleep(6)
if find("Finish setup", 1):
    raise SystemExit("it forgot the setup")
picture("opened-again")
crash = shell("logcat -d -b crash")
print("crashes:", crash or "none")
if APP in crash:
    raise SystemExit("it crashed")
print("done")
