"""How the server does with many people at once. It starts one of its own, with made-up incidents, and rings nobody.

uv run python tools/load.py [--incidents 200] [--readers 5] [--minutes 1]
Each incident is a phone and some open pages, all waiting for news as the real ones do. Somebody asks a question about
every incident every 20 seconds, and the time until each waiting page has it is measured. One address may make at most
240 reports a minute, so more than that needs more than one machine.
"""

import argparse
import asyncio
import json
import os
import secrets
import socket
import ssl
import subprocess
import sys
import tempfile
import time
from collections import Counter
from pathlib import Path

import httpx

HERE = Path(__file__).parents[1]
REPORT = json.loads((HERE / "tests/report.json").read_text())


def token():
    return secrets.token_urlsafe(16)


def spread(times):
    times = sorted(times) or [0]
    at = lambda share: times[min(len(times) - 1, int(len(times) * share))] * 1000  # noqa: E731
    return f"half under {at(0.5):.0f} ms, 95 % under {at(0.95):.0f} ms, slowest {times[-1] * 1000:.0f} ms"


async def run(base: str, incidents: int, readers: int, seconds: float) -> bool:
    answers, made, news, asked = Counter(), [], [], {}
    end = time.monotonic() + seconds
    trust = ssl.create_default_context()
    # One for each page, as in life. One client for all of them spends the whole time searching its own connections.
    open_page = lambda: httpx.AsyncClient(base_url=base, timeout=40, verify=trust, trust_env=False)  # noqa: E731
    async with open_page() as http:

        async def call(method, path, by=http, **more):
            try:
                answer = await by.request(method, path, **more)
            except httpx.HTTPError as error:
                answers[type(error).__name__] += 1
                return None
            answers[answer.status_code] += 1
            return answer

        async def create(id, key):
            started = time.monotonic()
            await call("POST", "/v1/incidents", json={"id": id, "key": key, "report": REPORT})
            made.append(time.monotonic() - started)

        async def wait(id, headers):
            version, seen = -1, set()
            async with open_page() as page:
                while time.monotonic() < end:
                    answer = await call("GET", f"/v1/incidents/{id}?after={version}&wait=25", page, headers=headers)
                    if answer is None:
                        await asyncio.sleep(1)
                    elif answer.status_code == 200:
                        body = answer.json()
                        version = body["version"]
                        for text in {m["text"] for m in body["messages"]} - seen:
                            seen.add(text)
                            news.append(time.monotonic() - asked[text])

        async def ask(id):
            await asyncio.sleep(secrets.randbelow(20_000) / 1000)
            while time.monotonic() < end - 5:
                text = token()
                asked[text] = time.monotonic()
                await call("POST", f"/v1/incidents/{id}/questions", json={"text": text, "ref": token()})
                await asyncio.sleep(20)

        people = [(token(), token() + token()) for _ in range(incidents)]
        await asyncio.gather(*(create(*p) for p in people))
        waiting = [wait(id, {"Authorization": f"Bearer {key}"}) for id, key in people]
        waiting += [wait(id, {}) for id, _ in people for _ in range(readers)]
        await asyncio.gather(*waiting, *(ask(id) for id, _ in people))
    print(f"{incidents} incidents, {len(waiting)} open pages and phones, {seconds:.0f} s")
    print("answers:", dict(answers))
    print("a report is taken, all sent at the same moment:", spread(made))
    print(f"news reaches a waiting page ({len(news)} times):", spread(news))
    expected = len(asked) * (readers + 1)
    print(f"news that never came: {expected - len(news)}")
    return set(answers) <= {200, 201, 204} and len(news) == expected


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--incidents", type=int, default=200)
    parser.add_argument("--readers", type=int, default=5)
    parser.add_argument("--minutes", type=float, default=1)
    args = parser.parse_args()
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as folder:
        env = {**os.environ, "AWAZ_DB": f"{folder}/load.db", "AWAZ_RELAY": "off", "AWAZ_MODE": "", "AWAZ_CODES": ""}
        command = [sys.executable, "-m", "awaz_api", "--port", str(port)]
        server = subprocess.Popen(command, cwd=HERE, env=env, stderr=subprocess.DEVNULL)  # noqa: S603
        try:
            for _ in range(100):
                try:
                    if httpx.get(f"{base}/readyz").status_code == 200:
                        break
                except httpx.HTTPError:
                    pass
                time.sleep(0.1)
            return 0 if asyncio.run(run(base, args.incidents, args.readers, args.minutes * 60)) else 1
        finally:
            server.terminate()
            server.wait()


if __name__ == "__main__":
    sys.exit(main())
