"""The signing key of Awaz Test, worked out afresh each time from one long password (D77).

AWAZ_TEST_KEY=... python3 scripts/test-key.py FOLDER     writes key.pk8 and cert.pem there

The same password always gives the same key and the same certificate, byte for byte, which is what Android compares
before it lets an update in. Whoever has the password can make updates for Awaz Test, so it must be long and random.
Not for a store release.
"""

import datetime as dt
import hashlib
import os
import sys
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import NameOID

ORDER = 0xFFFFFFFF00000000FFFFFFFFFFFFFFFFBCE6FAADA7179E84F3B9CAC2FC632551

password = os.environ.get("AWAZ_TEST_KEY", "").strip()
if len(password) < 20 or len(set(password)) < 8:
    sys.exit("AWAZ_TEST_KEY must be at least 20 characters, made up by a password manager.")
# Slow on purpose: the certificate is public, and nobody should be able to try passwords against it.
seed = hashlib.scrypt(password.encode(), salt=b"awaz-test-key-1", n=2**17, r=8, p=1, maxmem=2**28, dklen=48)
key = ec.derive_private_key(int.from_bytes(seed) % (ORDER - 1) + 1, ec.SECP256R1())
name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "awaz-test")])
cert = (
    x509.CertificateBuilder()
    .subject_name(name)
    .issuer_name(name)
    .public_key(key.public_key())
    .serial_number(1)
    .not_valid_before(dt.datetime(2026, 1, 1))
    .not_valid_after(dt.datetime(2056, 1, 1))
    .sign(key, hashes.SHA256(), ecdsa_deterministic=True)
)
folder = Path(sys.argv[1])
folder.mkdir(parents=True, exist_ok=True, mode=0o700)
pk8 = key.private_bytes(serialization.Encoding.DER, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
(folder / "key.pk8").write_bytes(pk8)
(folder / "cert.pem").write_bytes(cert.public_bytes(serialization.Encoding.PEM))
