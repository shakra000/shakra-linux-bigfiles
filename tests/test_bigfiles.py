"""python3 tests/test_bigfiles.py"""
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

import bigfiles  # noqa: E402


def make_tree(base):
    """A small tree with known sizes and ages."""
    os.makedirs(os.path.join(base, "videos", "raw"), exist_ok=True)
    os.makedirs(os.path.join(base, "docs"), exist_ok=True)
    big = os.path.join(base, "videos", "raw", "take1.mp4")
    with open(big, "wb") as handle:
        handle.write(b"x" * 5000)
    with open(os.path.join(base, "docs", "notes.txt"), "wb") as handle:
        handle.write(b"y" * 100)
    old = os.path.join(base, "videos", "old-archive.tar")
    with open(old, "wb") as handle:
        handle.write(b"z" * 3000)
    old_time = time.time() - 400 * 86400
    os.utime(old, (old_time, old_time))
    return big, old


class Sizes(unittest.TestCase):
    def test_du_style_sizes(self):
        self.assertEqual(bigfiles.parse_size("4K"), 4096)
        self.assertEqual(bigfiles.parse_size("1.5M"), 1572864)
        self.assertEqual(bigfiles.parse_size("2G"), 2 * 1024 ** 3)
        self.assertEqual(bigfiles.parse_size("999"), 999)
        self.assertEqual(bigfiles.parse_size("512B"), 512)

    def test_nonsense_is_zero(self):
        self.assertEqual(bigfiles.parse_size("abc"), 0)
        self.assertEqual(bigfiles.parse_size(""), 0)
        self.assertEqual(bigfiles.parse_size("12X"), 0)

    def test_human(self):
        self.assertEqual(bigfiles.human(0), "0 B")
        self.assertEqual(bigfiles.human(999), "999 B")
        self.assertEqual(bigfiles.human(1024), "1 KB")
        self.assertEqual(bigfiles.human(1536), "1.5 KB")
        self.assertEqual(bigfiles.human(5 * 1024 ** 2), "5 MB")


class Scanning(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.big, self.old = make_tree(self.tmp)

    def test_scan_finds_files_and_sizes(self):
        files, errors = bigfiles.scan(self.tmp)
        self.assertEqual(len(files), 3)
        self.assertEqual(errors, [])
        sizes = sorted(item["size"] for item in files)
        self.assertEqual(sizes, [100, 3000, 5000])

    def test_scan_skips_symlinks(self):
        link = os.path.join(self.tmp, "docs", "link.txt")
        os.symlink(os.path.join(self.tmp, "docs", "notes.txt"), link)
        files, _ = bigfiles.scan(self.tmp)
        self.assertEqual(len(files), 3)

    def test_folders_add_up_their_children(self):
        files, _ = bigfiles.scan(self.tmp)
        totals = bigfiles.folder_totals(files, self.tmp)
        self.assertEqual(totals[os.path.join(self.tmp, "videos")], 8000)
        self.assertEqual(totals[self.tmp], 8100)

    def test_report_ranks_the_biggest_first(self):
        files, _ = bigfiles.scan(self.tmp)
        result = bigfiles.report(files, self.tmp, top=2, min_size=1024, old_days=180)
        self.assertEqual(result["biggest_files"][0]["size"], 5000)
        self.assertEqual(len(result["biggest_files"]), 2)
        self.assertEqual(result["total_size"], 8100)

    def test_old_large_files_are_found(self):
        files, _ = bigfiles.scan(self.tmp)
        result = bigfiles.report(files, self.tmp, top=10, min_size=1024, old_days=180)
        paths = [item["path"] for item in result["old_large_files"]]
        self.assertIn(self.old, paths)
        self.assertNotIn(self.big, paths)

    def test_text_report_lists_the_rows(self):
        files, _ = bigfiles.scan(self.tmp)
        text = bigfiles.render(bigfiles.report(files, self.tmp, top=5, min_size=1024))
        self.assertIn("Biggest files", text)
        self.assertIn("take1.mp4", text)
        self.assertIn("3 files, 7.9 KB in total", text)


class CommandLine(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        make_tree(self.tmp)

    def run_cli(self, *args):
        return subprocess.run(
            [sys.executable, os.path.join(ROOT, "bigfiles.py")] + list(args),
            capture_output=True, text=True, check=False
        )

    def test_json_output_parses(self):
        result = self.run_cli(self.tmp, "--json", "--top", "2")
        self.assertEqual(result.returncode, 0, result.stderr)
        data = json.loads(result.stdout)
        self.assertEqual(data["file_count"], 3)
        self.assertEqual(len(data["biggest_files"]), 2)
        self.assertIn("errors", data)

    def test_plain_output_has_the_lists(self):
        result = self.run_cli(self.tmp, "--min-size", "1K")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("Biggest folders", result.stdout)
        self.assertIn("untouched for 180+ days", result.stdout)

    def test_a_missing_folder_is_refused(self):
        result = self.run_cli(os.path.join(self.tmp, "nope"))
        self.assertEqual(result.returncode, 2)
        self.assertIn("is not a folder", result.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
