"""Sign a 5-minute atelier JWT for recette and manual plane calls."""

from __future__ import annotations

import argparse
import os
import time
import uuid
from pathlib import Path

import jwt

PEM_KEYS = (
    "CONTROL_PLANE_JWT_PRIVATE_KEY",
    "PLANE_EVENTS_PRIVATE_KEY",
    "PLANE_EVENTS_PUBLIC_KEY",
)


def _normalize(value: str) -> str:
    return value.strip().strip('"').replace("\\n", "\n")


def load_env() -> None:
    env_path = Path(__file__).resolve().parents[2] / "deploy" / "atelier" / "atelier.env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key, _normalize(value))
    for pem_key in PEM_KEYS:
        raw = os.environ.get(pem_key)
        if raw:
            os.environ[pem_key] = _normalize(raw)


def main() -> None:
    load_env()
    parser = argparse.ArgumentParser()
    parser.add_argument("--tenant", required=True)
    parser.add_argument("--role", default="admin", choices=["admin", "editor", "reader"])
    parser.add_argument("--sub", default="recette-user")
    args = parser.parse_args()
    now = int(time.time())
    token = jwt.encode(
        {
            "iss": os.environ["CONTROL_PLANE_JWT_ISSUER"],
            "aud": "data-plane",
            "sub": args.sub,
            "tenant": args.tenant,
            "role": args.role,
            "iat": now,
            "exp": now + 300,
            "jti": str(uuid.uuid4()),
        },
        os.environ["CONTROL_PLANE_JWT_PRIVATE_KEY"],
        algorithm="EdDSA",
        headers={"kid": os.environ.get("CONTROL_PLANE_JWT_KID", "atelier"), "typ": "JWT"},
    )
    print(token)


if __name__ == "__main__":
    main()
