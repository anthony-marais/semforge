"""plane-admin."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import psycopg

from data_plane.core import assert_boot, connect, settings, storage


def migrate() -> None:
    url = os.environ.get("PLANE_OWNER_DATABASE_URL") or settings.owner_database_url
    bootstrap = os.environ.get("PLANE_BOOTSTRAP_DATABASE_URL", url)
    migrations = Path(__file__).resolve().parents[2] / "migrations"
    with psycopg.connect(bootstrap) as conn:
        conn.execute("CREATE TABLE IF NOT EXISTS public._boot (id int)")
        for path in sorted(migrations.glob("*.sql")):
            conn.execute(path.read_text(encoding="utf-8"))
        conn.commit()
    print("migrated")


def check() -> None:
    assert_boot()
    with connect() as conn:
        conn.execute("SELECT 1")
    print("ok")


def backup() -> None:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    dest = Path(os.environ.get("PLANE_BACKUP_DIR", ".run/backups")) / stamp
    dest.mkdir(parents=True, exist_ok=True)
    dump = dest / "plane.dump"
    env = os.environ.copy()
    url = os.environ.get("PLANE_BOOTSTRAP_DATABASE_URL") or settings.owner_database_url
    subprocess.check_call(["pg_dump", "--format=custom", f"--file={dump}", url], env=env)
    manifest = {"stamp": stamp, "dump": str(dump), "bytes": dump.stat().st_size}
    (dest / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(stamp)


def restore(stamp: str) -> None:
    dest = Path(os.environ.get("PLANE_BACKUP_DIR", ".run/backups")) / stamp
    dump = dest / "plane.dump"
    url = os.environ.get("PLANE_BOOTSTRAP_DATABASE_URL") or settings.owner_database_url
    subprocess.check_call(["pg_restore", "--clean", "--if-exists", f"--dbname={url}", str(dump)])
    print("restored", stamp)


def purge() -> None:
    with connect() as conn:
        rows = conn.execute("SELECT tenant_id FROM plane.tenants WHERE status='erased'").fetchall()
    for row in rows:
        storage.delete_prefix(row["tenant_id"])
        tmp = Path(settings.tmp_dir) / row["tenant_id"]
        if tmp.exists():
            shutil.rmtree(tmp)
    print("purge ok", len(rows))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["migrate", "check", "purge", "backup", "restore"])
    parser.add_argument("--stamp")
    args = parser.parse_args()
    if args.command == "migrate":
        migrate()
    elif args.command == "check":
        check()
    elif args.command == "purge":
        purge()
    elif args.command == "backup":
        backup()
    elif args.command == "restore":
        if not args.stamp:
            raise SystemExit("--stamp required")
        restore(args.stamp)


if __name__ == "__main__":
    main()
