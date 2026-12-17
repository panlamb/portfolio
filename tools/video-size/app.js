/* Video size calculator: form + results. Maths in calc.js. */
(function () {
  'use strict';
  var C = window.VideoSizeCalc;
  var $ = function (id) { return document.getElementById(id); };
  var form = $('vs-form');
  var out = $('vs-out');
  var counted = false;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fmtFps(f) { return String(+f); }

  // Fill selects from the data so page and maths never disagree.
  (function () {
    var sel = $('vs-platform');
    Object.keys(C.PLATFORMS).forEach(function (k) {
      var p = C.PLATFORMS[k], o = document.createElement('option');
      o.value = k;
      o.textContent = p.name + (p.limitMB ? ' · ' + (p.limitMB >= 1000 ? p.limitMB / 1000 + ' GB' : p.limitMB + ' MB') : '');
      sel.appendChild(o);
    });
    sel.value = 'gmail';
    var cs = $('vs-content');
    Object.keys(C.CONTENT).forEach(function (k) {
      var o = document.createElement('option'); o.value = k; o.textContent = C.CONTENT[k].name; cs.appendChild(o);
    });
    cs.value = 'mixed';
  })();

  function read() {
    return {
      duration: $('vs-duration').value,
      platform: $('vs-platform').value,
      targetMB: parseFloat(String($('vs-target').value).replace(',', '.')),
      width: parseInt($('vs-width').value, 10),
      height: parseInt($('vs-height').value, 10),
      fps: parseFloat($('vs-fps').value),
      audio: form.querySelector('input[name="audio"]:checked').value,
      content: $('vs-content').value,
      codec: form.querySelector('input[name="codec"]:checked').value
    };
  }

  var tab = 'ame';

  function stepsHtml(list) {
    return '<ol class="steps">' + list.map(function (r) {
      return '<li><span class="n">' + esc(r[0]) + (r[2] ? '<em>' + esc(r[2]) + '</em>' : '') + '</span><span class="v">' + esc(r[1]) + '</span></li>';
    }).join('') + '</ol>';
  }

  function ameSteps(r, o) {
    var p = r.ame, hevc = r.codec === 'hevc', L = [];
    L.push(['Format', hevc ? 'HEVC (H.265)' : 'H.264', 'Export Settings, top']);
    L.push(['Performance', 'Software Encoding', hevc ? 'Video tab' : 'Video tab · needed for 2 Pass']);
    L.push(['Bitrate Encoding', p.passes]);
    L.push(['Target Bitrate [Mbps]', p.videoMbps.toFixed(2)]);
    L.push(['Maximum Bitrate [Mbps]', p.maxMbps.toFixed(2)]);
    L.push(['Profile · Level', (hevc ? 'Main' : 'High') + ' · ' + (p.level || '—')]);
    L.push(['Key Frame Distance', String(r.keyframe), 'tick the box']);
    L.push(o.audio === 'none' ? ['Export Audio', 'Off', 'untick at the top'] : ['Audio Bitrate [kbps]', String(p.audioKbps), 'Audio tab · AAC · ' + (o.audio === 'mono' ? 'Mono' : 'Stereo')]);
    return stepsHtml(L) + '<p class="rest">Leave everything else as it is. Ignore Media Encoder\'s "Estimated File Size": it leaves out audio.</p>';
  }

  function aeSteps(r, o) {
    if (!r.ae) return '<p class="rest">After Effects has no HEVC encoder. Use Composition › Add to Adobe Media Encoder Queue, then the Media Encoder settings.</p>';
    var p = r.ae, L = [];
    L.push(['Format', 'H.264', 'Render Queue › Output Module']);
    L.push(['Bitrate Encoding', 'VBR, 1 Pass', 'Format Options…']);
    L.push(['Target Bitrate [Mbps]', p.videoMbps.toFixed(2)]);
    L.push(['Maximum Bitrate [Mbps]', p.maxMbps.toFixed(2)]);
    L.push(['Profile · Level', 'High · ' + (p.level || '—')]);
    L.push(['Key Frame Distance', String(r.keyframe)]);
    L.push(o.audio === 'none' ? ['Audio Output', 'Off'] : ['Audio Output', 'On · ' + (o.audio === 'mono' ? 'Mono' : 'Stereo') + ' · ' + p.audioKbps + ' kbps']);
    return stepsHtml(L) + '<p class="rest">After Effects encodes in one pass, so it aims 10% under the limit. For a hard limit, Media Encoder lands closer.</p>';
  }

  function plainText(r, o) {
    var p = r.ame, L = [];
    L.push('Video size calculator · panlamb.github.io/portfolio/tools/video-size/');
    L.push(r.platform + (r.limitMB ? ' · limit ' + r.limitMB + ' MB' : '') + ' · ' + C.fmtDur(r.duration) + ' · ' + r.width + 'x' + r.height + ' @ ' + fmtFps(r.fps) + ' fps');
    L.push('MEDIA ENCODER: ' + (r.codec === 'hevc' ? 'HEVC' : 'H.264') + ' · ' + p.passes + ' · Target ' + p.videoMbps.toFixed(2) + ' · Max ' + p.maxMbps.toFixed(2) + ' Mbps · ' +
           (r.codec === 'hevc' ? 'Main' : 'High') + ' ' + p.level + ' · Key Frame Distance ' + r.keyframe + (o.audio === 'none' ? ' · no audio' : ' · AAC ' + p.audioKbps + ' kbps') + ' · ≈ ' + p.estMB + ' MB');
    if (r.ae) L.push('AFTER EFFECTS: H.264 · VBR, 1 Pass · Target ' + r.ae.videoMbps.toFixed(2) + ' · Max ' + r.ae.maxMbps.toFixed(2) + ' Mbps · High ' + r.ae.level +
           ' · Key Frame Distance ' + r.keyframe + (o.audio === 'none' ? '' : ' · AAC ' + r.ae.audioKbps + ' kbps') + ' · ≈ ' + r.ae.estMB + ' MB');
    return L.join('\n');
  }

  function render() {
    var o = read();
    $('vs-custom-size').hidden = $('vs-size-preset').value !== '';
    var r = C.calculate(o);
    if (!r.ok) {
      out.innerHTML = '<div class="msg err">' + r.errors.map(esc).join('<br>') + '</div>';
      return;
    }
    var p = tab === 'ae' && r.ae ? r.ae : r.ame;
    var bad = p.grade.key === 'poor' || p.grade.key === 'bad';
    var html = '<div class="result">';
    html += '<div class="k">Target bitrate</div>';
    html += '<div class="main">' + p.videoMbps.toFixed(2) + '<small>Mbps</small></div>';
    html += '<p class="line">File ≈ <b>' + p.estMB + ' MB</b>' + (r.limitMB ? ' of ' + r.limitMB : '') +
            ' · Audio <b>' + (p.audioKbps ? p.audioKbps + ' kbps' : 'none') + '</b>' +
            ' · Quality <b class="' + (bad ? 'g-bad' : '') + '">' + esc(p.grade.label) + '</b></p>';

    // At most two short messages: a warning first, then the best tip.
    var msgs = [];
    r.warnings.forEach(function (w) { msgs.push('<div class="msg warn">' + esc(w) + '</div>'); });
    var sug = (r.suggestions || []).filter(function (s) { return s.kind === 'resize'; })[0] || (r.suggestions || [])[0];
    if (sug) {
      var label = sug.kind === 'resize' ? 'Apply' : sug.kind === 'hevc' ? 'Use HEVC' : 'Use mono';
      msgs.push('<div class="msg">' + esc(sug.text) + ' <button type="button" class="apply">' + label + '</button></div>');
    } else if (r.notes.length) {
      msgs.push('<div class="msg">' + esc(r.notes[0]) + '</div>');
    }
    html += msgs.slice(0, 2).join('') + '</div>';

    html += '<div class="app-tabs" role="tablist">' +
      '<button type="button" role="tab" data-tab="ame" aria-selected="' + (tab === 'ame') + '">Media Encoder</button>' +
      '<button type="button" role="tab" data-tab="ae" aria-selected="' + (tab === 'ae') + '">After Effects</button></div>';
    html += '<div role="tabpanel">' + (tab === 'ae' ? aeSteps(r, o) : ameSteps(r, o)) + '</div>';
    html += '<div class="copy-row"><button type="button" class="btn" id="vs-copy" data-goatcounter-click="video-size-copy" data-goatcounter-title="Video size calculator: copy settings">Copy settings</button><span class="hint" id="vs-copied" role="status" aria-live="polite"></span></div>';
    out.innerHTML = html;

    var ap = out.querySelector('.apply');
    if (ap) ap.addEventListener('click', function () {
      if (sug.kind === 'resize') {
        $('vs-width').value = sug.w; $('vs-height').value = sug.h; $('vs-fps').value = String(sug.fps);
        syncPreset();
      }
      if (sug.kind === 'hevc') form.querySelector('input[name="codec"][value="hevc"]').checked = true;
      if (sug.kind === 'audio') form.querySelector('input[name="audio"][value="mono"]').checked = true;
      render();
    });
    out.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { tab = b.getAttribute('data-tab'); render(); out.querySelector('[data-tab="' + tab + '"]').focus(); });
    });
    $('vs-copy').addEventListener('click', function () {
      var done = function () { $('vs-copied').textContent = 'Copied.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(plainText(r, o)).then(done, function () { $('vs-copied').textContent = 'Copy failed.'; });
    });
  }

  function syncPreset() {
    var v = $('vs-width').value + 'x' + $('vs-height').value, sel = $('vs-size-preset');
    sel.value = Array.prototype.some.call(sel.options, function (op) { return op.value === v; }) ? v : '';
  }

  // One event per visit, on the first change the visitor makes.
  function countUse() {
    if (counted || !(window.goatcounter && window.goatcounter.count)) return;
    counted = true;
    window.goatcounter.count({ path: 'video-size-calc', title: 'Video size calculator: used', event: true });
  }

  // Target size: a platform fills it in; typing your own number switches to "My own size".
  $('vs-platform').addEventListener('change', function () {
    var p = C.PLATFORMS[this.value], t = $('vs-target');
    if (p.custom) { t.focus(); return; }
    t.value = p.limitMB === null ? '' : String(p.limitMB);
    t.placeholder = p.limitMB === null ? 'no limit' : 'e.g. 25';
  });
  $('vs-target').addEventListener('input', function () {
    var sel = $('vs-platform'), p = C.PLATFORMS[sel.value];
    if (!p.custom && String(p.limitMB) !== this.value.trim()) { sel.value = 'custom'; this.placeholder = 'e.g. 25'; }
  });

  // Size presets.
  $('vs-size-preset').addEventListener('change', function () {
    var v = this.value;
    if (v) { var wh = v.split('x'); $('vs-width').value = wh[0]; $('vs-height').value = wh[1]; }
  });

  form.addEventListener('input', function () { render(); countUse(); });
  form.addEventListener('change', function () { render(); countUse(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  render();
})();
