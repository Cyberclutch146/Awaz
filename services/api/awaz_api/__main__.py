"""uv run python -m awaz_api  [--host 0.0.0.0] [--port 8000]"""

import argparse
import logging
import sys

import uvicorn

from .app import HideLinks, create_app
from .config import Settings
from .seal import WrongKey

parser = argparse.ArgumentParser()
parser.add_argument("--host", default="127.0.0.1", help="0.0.0.0 lets a phone on the same Wi-Fi reach it")
parser.add_argument("--port", type=int, default=8000)
args = parser.parse_args()

logging.basicConfig(level=logging.INFO)
# The client library writes whole addresses, with the account in them.
logging.getLogger("httpx").setLevel(logging.WARNING)
for handler in logging.getLogger().handlers:
    handler.addFilter(HideLinks())

settings = Settings.from_env()
if settings.problems():
    sys.exit("Not started:\n- " + "\n- ".join(settings.problems()))
try:
    app = create_app(settings)
except WrongKey as error:
    sys.exit(f"Not started: {error}")
# No access log: the link is the only key to an incident, and it is in the address.
uvicorn.run(
    app,
    host=args.host,
    port=args.port,
    access_log=False,
    log_config=None,
    timeout_graceful_shutdown=3,
    server_header=False,
    proxy_headers=True,
    forwarded_allow_ips=settings.trusted_proxies,
)
