/* app.js - wiring the textarea to the ranking. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };

  var sample = [
    '12G\t/home/majeda/Videos',
    '9.4G\t/home/majeda/Videos/raw-footage',
    '6.1G\t/home/majeda/Downloads',
    '4.8G\t/home/majeda/Videos/raw-footage/shorts-2026-11.mp4',
    '3.2G\t/home/majeda/.local/share/containers',
    '2.6G\t/home/majeda/Downloads/ubuntu-24.04.iso',
    '1.9G\t/home/majeda/Pictures',
    '1.4G\t/home/majeda/Videos/raw-footage/lesson-recording.mov',
    '860M\t/home/majeda/.cache',
    '740M\t/home/majeda/.cache/pip',
    '512M\t/home/majeda/projects/shakra-linux-bigfiles',
    '380M\t/home/majeda/Downloads/photos-backup.zip',
    '220M\t/home/majeda/.local/share/containers/storage',
    '96M\t/home/majeda/Documents',
    '44M\t/home/majeda/Documents/cv-final.pdf',
    '12M\t/home/majeda/notes.txt'
  ].join('\n');

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function minSize() {
    var raw = $('minSize').value.trim();
    if (!raw) return 0;
    var parsed = Bigfiles.parseSize(raw);
    return parsed;
  }

  function render() {
    var parsed = Bigfiles.parse($('input').value);
    var top = Number($('top').value) || 15;
    var floor = minSize();
    var ranked = Bigfiles.rank(parsed.entries, { top: top, minSize: floor });

    var summary = $('summary');
    var status = $('status');
    var rows = $('rows');

    if (!parsed.entries.length) {
      summary.textContent = 'Nothing ranked yet.';
      rows.innerHTML = '<p class="empty">Paste the output of <code>du -a</code> on the left, or press "Try it with a sample".</p>';
      status.textContent = parsed.skipped ? parsed.skipped + ' line(s) could not be read.' : '';
      status.className = 'status';
      return;
    }

    summary.textContent = ranked.kept + ' entries, ' + Bigfiles.human(ranked.total) + ' together, biggest first.';

    if (!ranked.rows.length) {
      rows.innerHTML = '<p class="empty">Every entry is under ' + esc($('minSize').value) + '. Lower the filter to see them.</p>';
    } else {
      var biggest = ranked.biggest || 1;
      rows.innerHTML = ranked.rows.map(function (row, index) {
        var share = Math.max(2, Math.round((row.size / biggest) * 100));
        return '' +
          '<div class="row">' +
            '<span class="rank">' + (index + 1) + '</span>' +
            '<span class="path" title="' + esc(row.path) + '">' + esc(row.path) + '</span>' +
            '<span class="size">' + Bigfiles.human(row.size) + '</span>' +
            '<span class="bar"><span style="width:' + share + '%"></span></span>' +
          '</div>';
      }).join('');
    }

    var parts = [];
    if (parsed.skipped) parts.push(parsed.skipped + ' line(s) could not be read');
    if ($('minSize').value.trim() && !floor) parts.push('"' + $('minSize').value.trim() + '" is not a size, so nothing is hidden');
    status.textContent = parts.join(' · ');
    status.className = 'status';
  }

  $('input').addEventListener('input', render);
  $('top').addEventListener('change', render);
  $('minSize').addEventListener('input', render);

  $('sample').addEventListener('click', function () {
    $('input').value = sample;
    $('minSize').value = '';
    render();
    $('input').focus();
  });

  $('clear').addEventListener('click', function () {
    $('input').value = '';
    $('minSize').value = '';
    render();
    $('input').focus();
  });

  render();
})();
