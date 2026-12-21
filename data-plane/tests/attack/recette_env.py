from __future__ import annotations

import os
from pathlib import Path


def load() -> None:
    env_path = Path(__file__).resolve().parents[3] / "deploy" / "atelier" / "atelier.env"
    if not env_path.exists():
        return
    for line in env_path.read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key, value.strip().strip('"').replace("\\n", "\n"))
