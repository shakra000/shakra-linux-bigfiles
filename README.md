# bigfiles — the biggest files on a Linux disk

Rank the biggest files and folders on a disk, biggest first, and find the big files nobody opened for months.

Live page: **https://shakra000.github.io/shakra-linux-bigfiles/**

> **بالعربية:** أداة تقرأ قرصك وترتّب الأكبر أولاً: أكبر الملفات والمجلدات، والملفات الكبيرة اللي ما حدا فتحها من شهور — ومعها صفحة تلصق فيها نتيجة `du` وتشوف الترتيب بلا تثبيت.

**Try it:** https://shakra000.github.io/shakra-linux-bigfiles/

Your disk fills up and you do not know with what. `df -h` tells you the disk is full, `du` prints thousands of lines, and you scroll through them hoping to spot the culprit. This ranks them for you: the biggest files, the biggest folders, and the big files nobody has opened in months.

## The command line tool

```bash
curl -fsSL https://raw.githubusercontent.com/shakra000/shakra-linux-bigfiles/main/bigfiles.py -o bigfiles.py
python3 bigfiles.py ~
python3 bigfiles.py /var --top 20 --min-size 100M --old-days 365
python3 bigfiles.py ~/projects --json > report.json
```

It prints three lists:

1. **Biggest files**, with the full path.
2. **Biggest folders**, where every file counts towards every folder above it, so a folder is never under-reported.
3. **Large files untouched for months**, which is where the forgotten videos and old archives live. `--min-size` and `--old-days` set what counts.

`--json` gives the same numbers to a script. Symlinks are skipped so a loop cannot trap it, and folders it cannot read are counted and reported at the end instead of stopping the run.

## The page

Same ranking in the browser, for when you only have the text:

```bash
du -a ~ | sort -n | tail -n 60
```

Paste that into the page and it ranks what you pasted, biggest first, with a bar for each row. There is a "Try it with a sample" button so you can see it work before you run anything. Nothing is uploaded: the parsing happens in the tab.

## How the numbers are read

- `du` sizes like `4K`, `1.5M`, `2G` are converted to bytes, `1K` meaning 1024 bytes.
- A line is a size then a path, separated by a tab or spaces. Paths with spaces in them survive.
- A line whose size is not a number is skipped and counted, not guessed at.
- Equal sizes are ordered by path, so the list does not jump around between runs.

One honest note, printed on the page too: `du -a` lists every folder with the total of everything inside it and every file with its own size, so the same bytes appear more than once. The ranking finds the culprits; `df -h` measures the disk.

## Files

```
bigfiles.py            the command line tool, standard library only
docs/index.html        the page
docs/logo.png          the Shakra logo used in the header
docs/styles.css        the dark circuit look, plus the print rules
docs/bigfiles.js       parsing and ranking, no dependencies
docs/app.js            wiring the page to it
tests/                 python tests for the tool, node tests for the page
```

## Tests

```bash
python3 tests/test_bigfiles.py    # 12 checks
node tests/bigfiles.test.cjs      # 14 checks
```

The Python side builds a real temporary tree with known sizes and ages and checks the scan, the folder totals, the ranking, the old-file filter, the text report, the JSON output, and the refusal of a folder that does not exist. The Node side checks the size parsing, the line parsing with spaces and Windows line endings, the ranking and its tie-break, the minimum size filter, the row limit, and the empty paste.

## Ideas or something missing?

Open an issue here, or find me at https://shakrama.blogspot.com/.

## License

MIT. See [LICENSE](LICENSE).
