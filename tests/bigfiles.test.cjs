/* node tests/bigfiles.test.cjs */
const assert = require('node:assert/strict');
const B = require('../docs/bigfiles.js');

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok  ' + name); }

test('sizes are read the way du prints them', () => {
  assert.equal(B.parseSize('4K'), 4096);
  assert.equal(B.parseSize('1.5M'), 1572864);
  assert.equal(B.parseSize('2G'), 2147483648);
  assert.equal(B.parseSize('0'), 0);
  assert.equal(B.parseSize('512B'), 512);
  assert.equal(B.parseSize('999'), 999);
});

test('nonsense sizes count as zero instead of breaking the page', () => {
  assert.equal(B.parseSize('abc'), 0);
  assert.equal(B.parseSize(''), 0);
  assert.equal(B.parseSize('12X'), 0);
});

test('sizes are written back in a readable form', () => {
  assert.equal(B.human(0), '0 B');
  assert.equal(B.human(999), '999 B');
  assert.equal(B.human(1024), '1 KB');
  assert.equal(B.human(1536), '1.5 KB');
  assert.equal(B.human(5 * 1024 * 1024), '5 MB');
  assert.equal(B.human(1024 ** 3 * 2), '2 GB');
});

test('a tab separated du line is read', () => {
  const entry = B.parseLine('12K\t/home/majeda/notes.txt');
  assert.deepEqual(entry, { size: 12288, path: '/home/majeda/notes.txt' });
});

test('a space separated line is read and the path keeps its spaces', () => {
  const entry = B.parseLine('2.5M  /home/majeda/my big video.mp4');
  assert.equal(entry.size, 2621440);
  assert.equal(entry.path, '/home/majeda/my big video.mp4');
});

test('blank lines and junk are skipped and counted', () => {
  const parsed = B.parse('4K\ta.txt\n\nnot a line\n8K\tb.txt\n');
  assert.equal(parsed.entries.length, 2);
  assert.equal(parsed.skipped, 1);
});

test('windows line endings do not end up in the path', () => {
  const parsed = B.parse('4K\ta.txt\r\n8K\tb.txt\r\n');
  assert.deepEqual(parsed.entries.map(e => e.path), ['a.txt', 'b.txt']);
});

test('the biggest entry comes first', () => {
  const parsed = B.parse('4K\ta\n100M\tb\n2G\tc\n');
  const ranked = B.rank(parsed.entries, { top: 3 });
  assert.deepEqual(ranked.rows.map(r => r.path), ['c', 'b', 'a']);
});

test('equal sizes are ordered by path so the list does not jump about', () => {
  const parsed = B.parse('1K\tzebra\n1K\tapple\n1K\tmango\n');
  const ranked = B.rank(parsed.entries, { top: 3 });
  assert.deepEqual(ranked.rows.map(r => r.path), ['apple', 'mango', 'zebra']);
});

test('the top limit cuts the list but not the totals', () => {
  const parsed = B.parse('1K\ta\n2K\tb\n3K\tc\n4K\td\n');
  const ranked = B.rank(parsed.entries, { top: 2 });
  assert.equal(ranked.rows.length, 2);
  assert.equal(ranked.kept, 4);
  assert.equal(ranked.total, 1024 + 2048 + 3072 + 4096);
});

test('a minimum size hides the small entries', () => {
  const parsed = B.parse('4K\ta\n2M\tb\n');
  const ranked = B.rank(parsed.entries, { top: 10, minSize: B.parseSize('1M') });
  assert.deepEqual(ranked.rows.map(r => r.path), ['b']);
  assert.equal(ranked.kept, 1);
});

test('an empty paste ranks nothing', () => {
  const ranked = B.rank([], { top: 5 });
  assert.deepEqual(ranked.rows, []);
  assert.equal(ranked.total, 0);
  assert.match(B.summary(ranked), /Nothing to rank/);
});

test('the plain text summary reads as a list', () => {
  const parsed = B.parse('1M\ta\n2M\tb\n');
  const text = B.summary(B.rank(parsed.entries, { top: 5 }));
  assert.match(text, /2 MB\tb/);
  assert.match(text, /2 entries, 3 MB together/);
});

test('du folder totals and file sizes both survive the parse', () => {
  const parsed = B.parse('1.2G\t/home/majeda\n900M\t/home/majeda/videos\n40K\t/home/majeda/videos/a.mp4\n');
  const ranked = B.rank(parsed.entries, { top: 10 });
  assert.equal(ranked.rows[0].path, '/home/majeda');
  assert.equal(ranked.rows[1].path, '/home/majeda/videos');
  assert.equal(ranked.rows[2].size, 40960);
});

console.log('\n' + passed + ' tests passed');
