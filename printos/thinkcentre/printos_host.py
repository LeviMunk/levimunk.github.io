#!/usr/bin/env python3
"""PrintOS Linux helper. No dependencies beyond Python 3.9+. No printer connection."""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import stat
import subprocess
import sys
import tempfile
import time

ROOT = Path.home() / "PrintOS"
PORT = 18123
RESERVE = 5 * 1024**3
FORMATS = {".stl", ".3mf"}
BLOCK = 1024 * 1024


def now():
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0)


def docker_version(*args):
    if not shutil.which("docker"):
        return None
    try:
        # Query the local Linux socket only. Ignore remote Docker contexts.
        cmd = ["docker", "--host", "unix:///var/run/docker.sock", *args]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=5,
                                env={"PATH": os.environ["PATH"], "HOME": str(Path.home())})
        version = re.fullmatch(r"v?(\d+\.\d+(?:\.\d+)?)(?:[-+][\w.~-]+)?", result.stdout.strip())
        if version and result.returncode == 0:
            return version[1]
    except (OSError, subprocess.SubprocessError):
        pass
    return None


def local_port_busy():
    # Local kernel tables, no probes or network requests.
    try:
        for path in [Path("/proc/net/tcp"), Path("/proc/net/tcp6")]:
            if path.name == "tcp6" and not path.exists():
                continue
            for line in path.read_text().splitlines()[1:]:
                fields = line.split()
                if fields[3] == "0A" and int(fields[1].split(":")[-1], 16) == PORT:
                    return True
    except (IndexError, OSError, ValueError):
        return None
    return False


def check():
    mem = {}
    try:
        for line in Path("/proc/meminfo").read_text().splitlines():
            key, values = line.split(":", 1)
            if key in ("MemTotal", "MemAvailable"):
                mem[key] = round(int(values.split()[0]) / 1024**2, 2)
    except (OSError, ValueError, IndexError):
        pass
    target = ROOT if ROOT.is_dir() and not ROOT.is_symlink() else Path.home()
    return dict(schema="printos.host.v1", measured=now().isoformat(),
                linux=platform.system() == "Linux",
                arch=platform.machine() if platform.machine() in ("x86_64", "aarch64") else "other",
                cpus=os.cpu_count(), ramGiB=mem.get("MemTotal"), availableGiB=mem.get("MemAvailable"),
                freeGiB=round(shutil.disk_usage(target).free / 1024**3, 2),
                engine=docker_version("version", "--format", "{{.Server.Version}}"),
                compose=docker_version("compose", "version", "--short"),
                portBusy=local_port_busy())


def ensure_private(path):
    path.mkdir(mode=0o700, exist_ok=True)
    attrs = path.lstat()
    if not stat.S_ISDIR(attrs.st_mode) or attrs.st_uid != os.getuid() or attrs.st_mode & 0o022:
        raise ValueError(f"Use a real directory you own without shared write access at {path}.")


def digest(path, output=None):
    h = hashlib.sha256()
    with os.fdopen(os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb") as f:
        before = os.fstat(f.fileno())
        if not stat.S_ISREG(before.st_mode) or not before.st_size:
            raise ValueError("Expected a nonempty regular file")
        while chunk := f.read(BLOCK):
            h.update(chunk)
            if output:
                output.write(chunk)
        after = os.fstat(f.fileno())
        if (before.st_size, before.st_mtime_ns) != (after.st_size, after.st_mtime_ns):
            raise ValueError("File changed during read. Retry after saving.")
    return h.hexdigest()


def archive(apply=False, verify=False):
    inbox, dest = ROOT / "Inbox", ROOT / "Archive"
    for folder in (ROOT, dest) if verify else (ROOT, inbox, dest):
        if apply:
            ensure_private(folder)
        elif folder.is_symlink() or not folder.is_dir():
            raise ValueError("Run 'python3 printos_host.py init' to create local folders first.")
    errors = 0
    seen = {}
    for p in sorted(dest.iterdir()):
        if p.suffix.lower() not in FORMATS:
            continue
        match = re.fullmatch(r"(.+)--([0-9a-f]{64})", p.stem)
        if not match or p.is_symlink() or not p.is_file():
            print("Unmanaged archive entry, skipped", repr(p.name))
            errors += 1
            continue
        checksum = match[2]
        seen[checksum] = p
        if verify:
            try:
                if digest(p) != checksum:
                    raise ValueError("Content differs from the archive checksum")
                print("Verified", repr(p.name))
            except (ValueError, OSError) as error:
                print("Check failed", repr(p.name), str(error))
                errors += 1
    if verify:
        print(len(seen), "unique archived files found")
        return errors
    for p in sorted(inbox.iterdir()):
        if p.name.startswith(".") or p.suffix.lower() not in FORMATS or p.is_symlink() or not p.is_file():
            continue
        try:
            info = p.stat()
            if time.time() - info.st_mtime < 30:
                print("Recently modified, retry later", repr(p.name))
                continue
            checksum = digest(p)
            if checksum in seen:
                if digest(seen[checksum]) != checksum:
                    raise ValueError("Stored copy changed. Keep original and inspect archive.")
                print("Already accounted for", repr(p.name))
                continue
            stem = re.sub(r'[^A-Za-z0-9._-]+', '_', p.stem)[:100] or 'model'
            target = dest / (stem + "--" + checksum + p.suffix.lower())
            if not apply:
                print("Would copy", repr(p.name))
                seen[checksum] = p
                continue
            if shutil.disk_usage(dest).free < info.st_size + RESERVE:
                raise ValueError("Copy would leave less than 5 GiB free")
            with tempfile.NamedTemporaryFile(dir=dest, prefix=".copy-") as temp:
                if digest(p, temp) != checksum:
                    raise ValueError("Source changed. Copy skipped.")
                temp.flush()
                os.fsync(temp.fileno())
                if digest(Path(temp.name)) != checksum:
                    raise ValueError("Copy verification failed")
                # Atomic creation without replacing an existing target.
                os.link(temp.name, target)
            seen[checksum] = target
            print("Copied and verified", repr(p.name))
        except (ValueError, OSError) as error:
            print("Skipped", repr(p.name), str(error))
            errors += 1
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("check", "init", "archive", "verify"), nargs="?", default="check")
    parser.add_argument("--apply", action="store_true", help="Copy files during archive. Default is preview.")
    parser.add_argument("--report", action="store_true", help="Write check results to a NEW local JSON file.")
    args = parser.parse_args()
    if args.apply and args.command != "archive" or args.report and args.command != "check":
        parser.error("Use --apply with archive or --report with check.")
    os.umask(0o077)
    if args.command == "check":
        body = json.dumps(check(), indent=2) + "\n"
        print(body, end="")
        if args.report:
            path = Path(now().strftime("printos-check-%Y%m%d-%H%M%S.json"))
            with path.open("x") as report:
                report.write(body)
            print("Report saved to", path.name, file=sys.stderr)
    elif args.command == "init":
        for path in (ROOT, ROOT/"Inbox", ROOT/"Archive"):
            ensure_private(path)
        print("Ready. Drop completed .stl and .3mf files into ~/PrintOS/Inbox.")
    else:
        return int(bool(archive(args.apply, args.command == "verify")))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError) as exc:
        sys.exit(str(exc))
