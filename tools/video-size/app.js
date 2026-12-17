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

  function rows(list) {
    return '<dl class="kv">' + list.map(function (r) {
      return '<div' + (r[2] ? ' class="hl"' : '') + '><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
    }).join('') + '</dl>';
  }

  function ameBlock(r, o) {
    var p = r.ame, hevc = r.codec === 'hevc';
    var head = '<h3>Adobe Media Encoder</h3><p class="where">Drop the file (or queue the comp from After Effects: Composition › Add to Adobe Media Encoder Queue). Click the preset name to open Export Settings.</p>';
    var t = [];
    t.push('<h4>Top of Export Settings</h4>' + rows([
      ['Format', hevc ? 'HEVC (H.265)' : 'H.264', 1],
      ['Preset', 'Custom (any H.264 preset, then change the fields below)']
    ]));
    var vid = [
      ['Width × Height', r.width + ' × ' + r.height + ' (untick Match Source if you change it)'],
      ['Frame Rate', fmtFps(r.fps)],
      ['Field Order', 'Progressive'],
      ['Aspect', 'Square Pixels (1.0)'],
      ['Performance', hevc ? 'Software Encoding (best quality per bit)' : 'Software Encoding (VBR, 2 Pass needs it on most systems)', 1],
      ['Profile', hevc ? 'Main' : 'High', 1],
      ['Level', (p.level || '—') + (p.level ? ' (or higher)' : ''), 1],
      ['Bitrate Encoding', p.passes, 1],
      ['Target Bitrate [Mbps]', p.videoMbps.toFixed(2), 1],
      ['Maximum Bitrate [Mbps]', p.maxMbps.toFixed(2), 1],
      ['Key Frame Distance', 'On · ' + r.keyframe + ' frames'],
      ['Render at Maximum Depth', 'Off'],
      ['Use Maximum Render Quality', 'On if you scale the picture down, else Off']
    ];
    t.push('<h4>Video tab</h4>' + rows(vid));
    if (o.audio === 'none') {
      t.push('<h4>Audio tab</h4>' + rows([['Export Audio', 'Off (untick at the top of Export Settings)', 1]]));
    } else {
      t.push('<h4>Audio tab</h4>' + rows([
        ['Audio Format', 'AAC'],
        ['Audio Codec', 'AAC'],
        ['Sample Rate', '48000 Hz'],
        ['Channels', o.audio === 'mono' ? 'Mono' : 'Stereo'],
        ['Audio Quality', 'High'],
        ['Bitrate [kbps]', String(p.audioKbps), 1]
      ]));
    }
    t.push('<h4>Multiplexer tab</h4>' + rows([['Multiplexer', 'MP4'], ['Stream Compatibility', 'Standard']]));
    t.push('<p class="small">Ignore Media Encoder\'s own "Estimated File Size": Adobe says it assumes constant bitrate and leaves out audio.</p>');
    return head + t.join('');
  }

  function aeBlock(r, o) {
    if (!r.ae) {
      return '<h3>After Effects · Render Queue</h3><p class="where">The Render Queue has no HEVC encoder. Send the comp to Media Encoder (Composition › Add to Adobe Media Encoder Queue) and use the settings on the left.</p>';
    }
    var p = r.ae;
    var head = '<h3>After Effects · Render Queue</h3><p class="where">Composition › Add to Render Queue › click the Output Module name. One pass only, so the target sits ' + Math.round(C.MARGIN.onePass * 100) + '% under the limit instead of ' + Math.round(C.MARGIN.twoPass * 100) + '%. For a hard limit, Media Encoder is the safer choice.</p>';
    var t = [];
    t.push('<h4>Output Module Settings</h4>' + rows([
      ['Format', 'H.264', 1],
      ['Resize', 'Only if you change the size: ' + r.width + ' × ' + r.height + ', Resize Quality: High'],
      ['Audio Output', o.audio === 'none' ? 'Off' : 'On · 48.000 kHz · ' + (o.audio === 'mono' ? 'Mono' : 'Stereo')]
    ]));
    t.push('<h4>Format Options… (H.264 Options)</h4>' + rows([
      ['Performance', 'Software Encoding (or Hardware if it is the only choice)'],
      ['Profile', 'High', 1],
      ['Level', (p.level || '—') + (p.level ? ' (or higher)' : ''), 1],
      ['Bitrate Encoding', 'VBR, 1 Pass', 1],
      ['Target Bitrate [Mbps]', p.videoMbps.toFixed(2), 1],
      ['Maximum Bitrate [Mbps]', p.maxMbps.toFixed(2), 1],
      ['Key Frame Distance', r.keyframe + ' frames'],
      ['Audio Bitrate [kbps]', o.audio === 'none' ? '—' : String(p.audioKbps), o.audio !== 'none']
    ]));
    t.push('<h4>Render Settings</h4>' + rows([
      ['Quality', 'Best'],
      ['Frame Rate', 'Use this frame rate: ' + fmtFps(r.fps) + ' (only if it differs from the comp)']
    ]));
    return head + t.join('');
  }

  function plainText(r, o) {
    var p = r.ame, L = [];
    L.push('Video size calculator · panlamb.github.io/portfolio/tools/video-size/');
    L.push(r.platform + (r.limitMB ? ' · limit ' + r.limitMB + ' MB' : '') + ' · ' + C.fmtDur(r.duration) + ' · ' + r.width + 'x' + r.height + ' @ ' + fmtFps(r.fps) + ' fps');
    L.push('');
    L.push('MEDIA ENCODER: ' + (r.codec === 'hevc' ? 'HEVC (H.265)' : 'H.264') + ' · Profile ' + (r.codec === 'hevc' ? 'Main' : 'High') + ' · Level ' + p.level +
           ' · ' + p.passes + ' · Target ' + p.videoMbps.toFixed(2) + ' Mbps · Max ' + p.maxMbps.toFixed(2) + ' Mbps · Key Frame Distance ' + r.keyframe +
           (o.audio === 'none' ? ' · no audio' : ' · AAC 48 kHz ' + o.audio + ' ' + p.audioKbps + ' kbps') + ' · MP4 · est. ' + p.estMB + ' MB');
    if (r.ae) L.push('AFTER EFFECTS: H.264 · High · Level ' + r.ae.level + ' · VBR, 1 Pass · Target ' + r.ae.videoMbps.toFixed(2) + ' Mbps · Max ' + r.ae.maxMbps.toFixed(2) +
           ' Mbps · Key Frame Distance ' + r.keyframe + (o.audio === 'none' ? '' : ' · AAC ' + r.ae.audioKbps + ' kbps') + ' · est. ' + r.ae.estMB + ' MB');
    return L.join('\n');
  }

  function render() {
    var o = read();
    var isCustom = o.platform === 'custom';
    $('vs-target-wrap').hidden = !isCustom;
    var r = C.calculate(o);
    if (!r.ok) {
      out.innerHTML = '<div class="msg err">' + r.errors.map(esc).join('<br>') + '</div>';
      return;
    }
    var p = r.ame;
    var html = '';
    html += '<div class="summary">';
    html += '<div class="big"><span class="lbl">Video bitrate</span><b>' + p.videoMbps.toFixed(2) + '</b><span class="unit">Mbps</span></div>';
    html += '<div class="big"><span class="lbl">Audio</span><b>' + (p.audioKbps || '—') + '</b><span class="unit">' + (p.audioKbps ? 'kbps AAC' : 'none') + '</span></div>';
    html += '<div class="big"><span class="lbl">Expected file</span><b>≈ ' + p.estMB + '</b><span class="unit">MB' + (r.limitMB ? ' of ' + r.limitMB : '') + '</span></div>';
    html += '<div class="big grade g-' + p.grade.key + '"><span class="lbl">Quality</span><b>' + esc(p.grade.label) + '</b><span class="unit">' + esc(p.grade.text) + '</span></div>';
    html += '</div>';
    html += '<p class="small">' + (r.mode === 'size'
      ? 'Budget: ' + r.limitMB + ' MB over ' + C.fmtDur(r.duration) + ', ' + Math.round(C.MARGIN.twoPass * 100) + '% kept free for the encoder and the MP4 wrapper. 1 MB = 1,000,000 bytes.'
      : 'No tight size limit here: the platform re-encodes, so you upload a clean master at YouTube\'s published upload bitrate.') + ' Bits per pixel: ' + p.bpp.toFixed(3) + '.</p>';

    var msgs = '';
    r.warnings.forEach(function (w) { msgs += '<div class="msg warn">' + esc(w) + '</div>'; });
    r.notes.forEach(function (w) { msgs += '<div class="msg">' + esc(w) + '</div>'; });
    if (r.suggestions && r.suggestions.length) {
      msgs += '<div class="msg sug"><b>Better quality at the same size</b><ul>' + r.suggestions.map(function (s, i) {
        var btn = s.kind === 'resize' ? ' <button type="button" class="apply" data-i="' + i + '">Apply</button>' :
                  s.kind === 'hevc' ? ' <button type="button" class="apply" data-i="' + i + '">Try HEVC</button>' :
                  s.kind === 'audio' ? ' <button type="button" class="apply" data-i="' + i + '">Use mono</button>' : '';
        return '<li>' + esc(s.text) + btn + '</li>';
      }).join('') + '</ul></div>';
    }
    html += msgs;

    html += '<div class="apps"><section class="app-col">' + ameBlock(r, o) + '</section><section class="app-col">' + aeBlock(r, o) + '</section></div>';
    html += '<div class="copy-row"><button type="button" class="btn" id="vs-copy" data-goatcounter-click="video-size-copy" data-goatcounter-title="Video size calculator: copy settings">Copy settings as text</button><span class="small" id="vs-copied" role="status" aria-live="polite"></span></div>';
    out.innerHTML = html;

    out.querySelectorAll('.apply').forEach(function (b) {
      b.addEventListener('click', function () {
        var s = r.suggestions[+b.getAttribute('data-i')];
        if (s.kind === 'resize') { $('vs-width').value = s.w; $('vs-height').value = s.h; $('vs-fps').value = String(s.fps); }
        if (s.kind === 'hevc') form.querySelector('input[name="codec"][value="hevc"]').checked = true;
        if (s.kind === 'audio') form.querySelector('input[name="audio"][value="mono"]').checked = true;
        render();
        $('vs-out').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      });
    });
    $('vs-copy').addEventListener('click', function () {
      var txt = plainText(r, o);
      var done = function () { $('vs-copied').textContent = 'Copied.'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { $('vs-copied').textContent = 'Copy failed: select the tables instead.'; });
    });
  }

  // One event per visit, on the first change the visitor makes.
  function countUse() {
    if (counted || !(window.goatcounter && window.goatcounter.count)) return;
    counted = true;
    window.goatcounter.count({ path: 'video-size-calc', title: 'Video size calculator: used', event: true });
  }

  // Size presets.
  $('vs-size-preset').addEventListener('change', function () {
    var v = this.value;
    if (!v) return;
    var wh = v.split('x');
    $('vs-width').value = wh[0]; $('vs-height').value = wh[1];
    render();
  });
  ['vs-width', 'vs-height'].forEach(function (id) {
    $(id).addEventListener('input', function () {
      var v = $('vs-width').value + 'x' + $('vs-height').value, sel = $('vs-size-preset');
      sel.value = Array.prototype.some.call(sel.options, function (op) { return op.value === v; }) ? v : '';
    });
  });

  form.addEventListener('input', function () { render(); countUse(); });
  form.addEventListener('change', function () { render(); countUse(); });
  form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
  render();
})();
