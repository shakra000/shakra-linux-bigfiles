#!/usr/bin/env python3
"""bigfiles - what is really eating your disk.

Walks a directory, ranks the biggest files and the biggest folders, and lists the
large files nobody has touched in a while. Pure standard library, no dependencies.

    python3 bigfiles.py ~/Downloads
    python3 bigfiles.py / --top 15 --min-size 100M --old-days 180
    python3 bigfiles.py ~/ --json > big.json
"""
import argparse
import json
import os
import sys
import time

SIZE_UNITS = {"": 1, "B": 1, "K": 1024, "M": 1024 ** 2, "G": 1024 ** 3, "T": 1024 ** 4}


def parse_size(text):
    """'12K' -> 12288, '1.5G' -> 1610612736, '4096' -> 4096. Bad input -> 0."""
    raw = str(text).strip().upper().replace("IB", "").rstrip("B")
    if not raw:
        return 0
    unit = ""
    if raw[-1].isalpha():
        unit = raw[-1]
        raw = raw[:-1]
    try:
        value = float(raw)
    except ValueError:
        return 0
    if unit and unit not in SIZE_UNITS:
        return 0
    return int(value * SIZE_UNITS.get(unit, 1))


def human(size):
    """1536 -> '1.5 KB'."""
    size = float(size)
    for unit in ("B", "KB", "MB", "GB", "TB"):
        if size < 1024 or unit == "TB":
            if unit == "B":
                return "%d B" % size
            return ("%.1f %s" % (size, unit)).replace(".0 ", " ")
        size /= 1024.0
    return "%.1f TB" % size


def scan(root, now=None):
    """Every regular file under root: path, size, mtime. Symlinks are skipped."""
    now = time.time() if now is None else now
    files = []
    errors = []
    for base, dirs, names in os.walk(root, onerror=lambda e: errors.append(str(e))):
        dirs[:] = [d for d in dirs if not os.path.islink(os.path.join(base, d))]
        for name in names:
            path = os.path.join(base, name)
            try:
                info = os.lstat(path)
            except OSError as error:
                errors.append(str(error))
                continue
            if not os.path.isfile(path) or os.path.islink(path):
                continue
            files.append({"path": path, "size": info.st_size, "age_days": int((now - info.st_mtime) // 86400)})
    return files, errors


def folder_totals(files, root):
    """Bytes per folder, every parent included."""
    totals = {}
    for item in files:
        folder = os.path.dirname(item["path"]) or "."
        while True:
            totals[folder] = totals.get(folder, 0) + item["size"]
            if folder == root or os.path.dirname(folder) in ("", folder):
                break
            folder = os.path.dirname(folder)
    return totals


def report(files, root, top=10, min_size=0, old_days=180):
    total = sum(item["size"] for item in files)
    biggest = sorted(files, key=lambda i: i["size"], reverse=True)[:top]
    folders = folder_totals(files, root)
    biggest_folders = sorted(folders.items(), key=lambda kv: kv[1], reverse=True)[:top]
    stale = [i for i in files if i["size"] >= min_size and i["age_days"] >= old_days]
    stale.sort(key=lambda i: i["size"], reverse=True)
    return {
        "root": root,
        "file_count": len(files),
        "total_size": total,
        "biggest_files": biggest,
        "biggest_folders": [{"path": p, "size": s} for p, s in biggest_folders],
        "old_large_files": stale[:top],
        "old_days": old_days,
        "min_size": min_size,
    }


def render(result):
    lines = []
    lines.append("bigfiles: %s" % result["root"])
    lines.append("%d files, %s in total" % (result["file_count"], human(result["total_size"])))
    lines.append("")
    lines.append("Biggest files")
    if not result["biggest_files"]:
        lines.append("  (no files found)")
    for item in result["biggest_files"]:
        lines.append("  %10s  %s" % (human(item["size"]), item["path"]))
    lines.append("")
    lines.append("Biggest folders")
    for folder in result["biggest_folders"]:
        lines.append("  %10s  %s" % (human(folder["size"]), folder["path"]))
    lines.append("")
    lines.append("Large files untouched for %d+ days (at least %s)" % (result["old_days"], human(result["min_size"])))
    if not result["old_large_files"]:
        lines.append("  (none)")
    for item in result["old_large_files"]:
        lines.append("  %10s  %4d days  %s" % (human(item["size"]), item["age_days"], item["path"]))
    return "\n".join(lines)


def main(argv=None):
    parser = argparse.ArgumentParser(description="Find what is really eating your disk.")
    parser.add_argument("path", nargs="?", default=".", help="folder to scan (default: here)")
    parser.add_argument("--top", type=int, default=10, help="how many rows per list (default 10)")
    parser.add_argument("--min-size", default="10M", help="smallest size for the old-files list, e.g. 10M (default 10M)")
    parser.add_argument("--old-days", type=int, default=180, help="how many days counts as untouched (default 180)")
    parser.add_argument("--json", action="store_true", help="print JSON instead of text")
    args = parser.parse_args(argv)

    root = os.path.abspath(args.path)
    if not os.path.isdir(root):
        print("bigfiles: %s is not a folder" % args.path, file=sys.stderr)
        return 2

    files, errors = scan(root)
    result = report(files, root, top=max(1, args.top), min_size=parse_size(args.min_size), old_days=args.old_days)
    if args.json:
        result["errors"] = errors[:20]
        print(json.dumps(result, indent=2))
    else:
        print(render(result))
        if errors:
            print("\n%d folders could not be read (permissions)." % len(errors), file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
