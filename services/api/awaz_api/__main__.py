"""uv run python -m awaz_api  [--host 0.0.0.0] [--port 8000]"""

import argparse
import logging

import uvicorn

from .app import HideLinks, create_app

parser = argparse.ArgumentParser()
parser.add_argument("--host", default="127.0.0.1", help="0.0.0.0 lets a phone on the same Wi-Fi reach it")
parser.add_argument("--port", type=int, default=8000)
args = parser.parse_args()

logging.basicConfig(level=logging.INFO)
for handler in logging.getLogger().handlers:
    handler.addFilter(HideLinks())
# No access log: the link is the only key to an incident, and it is in the address.
uvicorn.run(
    create_app(), host=args.host, port=args.port, access_log=False, log_config=None, timeout_graceful_shutdown=3
)
