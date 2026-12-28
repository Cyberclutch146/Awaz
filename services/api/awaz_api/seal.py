"""What is personal is written to disk only sealed, and links only as a hash that needs the same key."""

import base64
import hashlib
import hmac
import json
import os
import secrets
from pathlib import Path

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM


class WrongKey(Exception):
    pass


def new_key() -> str:
    return base64.urlsafe_b64encode(secrets.token_bytes(32)).decode()


class Seal:
    def __init__(self, key: str):
        try:
            raw = base64.urlsafe_b64decode(key.strip())
        except ValueError:
            raw = b""
        if len(raw) != 32:
            raise WrongKey("AWAZ_DATA_KEY must be 32 bytes in base64: uv run python -m awaz_api.admin new-key")
        # One key for each purpose, so that neither tells anything about the other.
        self._box = AESGCM(hmac.digest(raw, b"awaz seal", "sha256"))
        self._names = hmac.digest(raw, b"awaz names", "sha256")

    def name(self, text: str) -> str:
        """The same text always gives the same name, and without the key nobody can check a guess."""
        return hmac.new(self._names, text.encode(), hashlib.sha256).hexdigest()

    def close(self, value: object, where: str) -> bytes:
        """`where` ties it to its row: put in another one, it does not open."""
        nonce = os.urandom(12)
        return nonce + self._box.encrypt(nonce, json.dumps(value).encode(), where.encode())

    def open(self, sealed: bytes, where: str):
        try:
            return json.loads(self._box.decrypt(sealed[:12], sealed[12:], where.encode()))
        except InvalidTag:
            raise WrongKey("the data was sealed with another key") from None


def key_beside(database: str) -> str:
    """For a computer at home. It keeps a copied database closed, not one copied together with its folder."""
    if database == ":memory:":
        return new_key()
    path = Path(f"{database}.key")
    try:
        with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w") as file:
            file.write(new_key())
    except FileExistsError:
        pass
    return path.read_text()
