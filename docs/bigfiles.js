/* bigfiles.js - the ranking behind the page.
   Parses the text `du -a` prints and ranks it. No DOM, no dependencies,
   so the same file runs in the browser and under Node for the tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Bigfiles = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var UNITS = { '': 1, B: 1, K: 1024, M: 1024 * 1024, G: 1024 * 1024 * 1024, T: 1024 * 1024 * 1024 * 1024 };

  function parseSize(text) {
    var raw = String(text == null ? '' : text).trim().toUpperCase().replace(/IB$/, '').replace(/B$/, '');
    if (!raw) return 0;
    var unit = '';
    if (/[A-Z]$/.test(raw)) { unit = raw.slice(-1); raw = raw.slice(0, -1); }
    var value = parseFloat(raw);
    if (!isFinite(value)) return 0;
    if (unit && !(unit in UNITS)) return 0;
    return Math.round(value * UNITS[unit || '']);
  }

  function human(size) {
    var value = Number(size) || 0;
    var units = ['B', 'KB', 'MB', 'GB', 'TB'];
    var index = 0;
    while (value >= 1024 && index < units.length - 1) { value /= 1024; index += 1; }
    if (index === 0) return Math.round(value) + ' B';
    var rounded = Math.round(value * 10) / 10;
    return (rounded % 1 === 0 ? String(rounded) : rounded.toFixed(1)) + ' ' + units[index];
  }

  function isSizeToken(token) {
    return /^\d+(?:\.\d+)?(?:B|K|M|G|T|KB|MB|GB|TB|KIB|MIB|GIB|TIB)?$/i.test(String(token).trim());
  }

  /* One du line: "12K\tpath" or "12K path". The path keeps its own spaces. */
  function parseLine(line) {
    var text = String(line == null ? '' : line).replace(/\r$/, '');
    if (!text.trim()) return null;
    var match = /^\s*(\S+)(?:\t|\s+)(.+?)\s*$/.exec(text);
    if (!match) return null;
    if (!isSizeToken(match[1])) return null;
    var size = parseSize(match[1]);
    var path = match[2];
    if (!path) return null;
    return { size: size, path: path };
  }

  function parse(text) {
    var entries = [];
    var skipped = 0;
    String(text == null ? '' : text).split('\n').forEach(function (line) {
      if (!line.trim()) return;
      var entry = parseLine(line);
      if (entry) entries.push(entry);
      else skipped += 1;
    });
    return { entries: entries, skipped: skipped };
  }

  function rank(entries, options) {
    var opts = options || {};
    var top = opts.top == null ? 15 : opts.top;
    var minSize = opts.minSize == null ? 0 : opts.minSize;
    var list = (entries || []).filter(function (entry) { return entry.size >= minSize; });
    var sorted = list.slice().sort(function (a, b) {
      if (b.size !== a.size) return b.size - a.size;
      return a.path < b.path ? -1 : a.path > b.path ? 1 : 0;
    });
    var total = 0;
    for (var i = 0; i < list.length; i += 1) total += list[i].size;
    return {
      rows: sorted.slice(0, top),
      kept: list.length,
      total: total,
      biggest: sorted.length ? sorted[0].size : 0
    };
  }

  function summary(result) {
    if (!result || !result.rows.length) return 'Nothing to rank yet. Paste the output of du -a.';
    var lines = result.rows.map(function (row) {
      return human(row.size) + '\t' + row.path;
    });
    lines.push('—');
    lines.push(result.kept + ' entries, ' + human(result.total) + ' together');
    return lines.join('\n');
  }

  return {
    parseSize: parseSize,
    human: human,
    parseLine: parseLine,
    parse: parse,
    rank: rank,
    summary: summary
  };
});
