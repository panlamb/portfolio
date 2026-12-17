/* Video size calculator: pure maths, no DOM. Loaded by the page and by tests/video-size.test.cjs.
   Sizes use decimal megabytes (1 MB = 1,000,000 bytes): the smaller unit, so a file that fits here
   also fits a limit that counts in MiB. Platform limits were checked on 17 Dec 2026 (sources on the page). */
(function (root) {
  'use strict';

  var MB = 1e6;

  // Destinations. limitMB = null means "no size crunch": quality mode.
  var PLATFORMS = {
    custom:        { name: 'My own size (type it)', limitMB: null, custom: true },
    gmail:         { name: 'Email: Gmail', limitMB: 25 },
    outlook:       { name: 'Email: Outlook.com', limitMB: 20 },
    exchange:      { name: 'Email: business server (Exchange default)', limitMB: 10 },
    discord:       { name: 'Discord (free)', limitMB: 20 },
    discordbasic:  { name: 'Discord (Nitro Basic)', limitMB: 50 },
    whatsapp:      { name: 'WhatsApp (sent as video)', limitMB: 100, note: 'WhatsApp re-compresses videos sent as video. To keep your quality, send the file as a Document (up to 2 GB).' },
    x:             { name: 'X (free account)', limitMB: 512, maxSec: 140 },
    linkedin:      { name: 'LinkedIn post', limitMB: 5000, minSec: 3, maxSec: 900 },
    telegram:      { name: 'Telegram', limitMB: 2000 },
    youtube:       { name: 'YouTube (best upload quality)', limitMB: null },
    reencode:      { name: 'Instagram / TikTok / Facebook (they re-encode)', limitMB: null,
                     note: 'These apps re-encode every upload and publish no upload bitrate. The calculator uses YouTube\'s published upload bitrates as a clean, safe master.' }
  };

  // Content: how hard the picture is to compress. Multiplies the bits a frame needs.
  var CONTENT = {
    flat:    { name: 'Flat motion graphics, type, UI', factor: 0.6 },
    mixed:   { name: 'Motion graphics with gradients, 3D, some footage', factor: 0.85 },
    footage: { name: 'Live footage', factor: 1.0 },
    heavy:   { name: 'Grain, particles, fast camera, water, foliage', factor: 1.5 }
  };

  // HEVC needs roughly 35% fewer bits than H.264 for the same look.
  var CODEC_FACTOR = { h264: 1, hevc: 0.65 };

  // Safety margin below the limit: VBR 2 pass lands close to target; 1 pass and HEVC (no 2 pass) wander more.
  // Includes MP4 container overhead (~0.5–1%).
  var MARGIN = { twoPass: 0.05, onePass: 0.10 };

  // Effective bits per pixel thresholds (after content + codec factor).
  var GRADES = [
    { min: 0.12, key: 'excellent', label: 'Excellent', text: 'No visible loss.' },
    { min: 0.08, key: 'good', label: 'Good', text: 'Clean. Small softening in the fastest moves only.' },
    { min: 0.05, key: 'ok', label: 'Acceptable', text: 'Soft in fast motion; some banding in dark gradients.' },
    { min: 0.03, key: 'poor', label: 'Poor', text: 'Blocking in motion, gradients and fine type.' },
    { min: 0, key: 'bad', label: 'Very poor', text: 'Heavy blocking. Lower the resolution or frame rate.' }
  ];

  // YouTube recommended SDR upload bitrates (Mbps), support.google.com/youtube/answer/1722171, checked 17 Dec 2026.
  var YT = [
    { side: 2160, std: 45, hi: 68 },
    { side: 1440, std: 16, hi: 24 },
    { side: 1080, std: 8, hi: 12 },
    { side: 720, std: 5, hi: 7.5 },
    { side: 480, std: 2.5, hi: 4 },
    { side: 360, std: 1, hi: 1.5 }
  ];

  // H.264 levels (ITU-T H.264 Table A-1). maxBR in kbps for Main; High profile allows ×1.25.
  var H264_LEVELS = [
    { level: '3.0', mbps: 40500, fs: 1620, br: 10000 },
    { level: '3.1', mbps: 108000, fs: 3600, br: 14000 },
    { level: '3.2', mbps: 216000, fs: 5120, br: 20000 },
    { level: '4.0', mbps: 245760, fs: 8192, br: 20000 },
    { level: '4.1', mbps: 245760, fs: 8192, br: 50000 },
    { level: '4.2', mbps: 522240, fs: 8704, br: 50000 },
    { level: '5.0', mbps: 589824, fs: 22080, br: 135000 },
    { level: '5.1', mbps: 983040, fs: 36864, br: 240000 },
    { level: '5.2', mbps: 2073600, fs: 36864, br: 240000 },
    { level: '6.0', mbps: 4177920, fs: 139264, br: 240000 },
    { level: '6.1', mbps: 8355840, fs: 139264, br: 480000 },
    { level: '6.2', mbps: 16711680, fs: 139264, br: 800000 }
  ];
  // HEVC levels, Main tier (ITU-T H.265 Table A.8). ps = luma picture size, sr = luma samples/s, br kbps.
  var HEVC_LEVELS = [
    { level: '3.0', ps: 552960, sr: 16588800, br: 6000 },
    { level: '3.1', ps: 983040, sr: 33177600, br: 10000 },
    { level: '4.0', ps: 2228224, sr: 66846720, br: 12000 },
    { level: '4.1', ps: 2228224, sr: 133693440, br: 20000 },
    { level: '5.0', ps: 8912896, sr: 267386880, br: 25000 },
    { level: '5.1', ps: 8912896, sr: 534773760, br: 40000 },
    { level: '5.2', ps: 8912896, sr: 1069547520, br: 60000 },
    { level: '6.0', ps: 35651584, sr: 1069547520, br: 60000 },
    { level: '6.1', ps: 35651584, sr: 2139095040, br: 120000 },
    { level: '6.2', ps: 35651584, sr: 4278190080, br: 240000 }
  ];

  var AAC_STEPS = [64, 96, 128, 160, 192, 256, 320];

  function parseDuration(s) {
    if (typeof s === 'number') return s > 0 ? s : NaN;
    s = String(s || '').trim().replace(',', '.');
    if (!s) return NaN;
    var parts = s.split(':');
    if (parts.length > 3) return NaN;
    var total = 0;
    for (var i = 0; i < parts.length; i++) {
      if (!/^\d+(\.\d+)?$/.test(parts[i])) return NaN;
      total = total * 60 + parseFloat(parts[i]);
    }
    return total > 0 ? total : NaN;
  }

  function even(n) { n = Math.round(n); return n % 2 ? n - 1 : n; }
  function floor2(n) { return Math.floor(n * 100) / 100; }
  function round1(n) { return Math.round(n * 10) / 10; }

  function grade(bppEff) {
    for (var i = 0; i < GRADES.length; i++) if (bppEff >= GRADES[i].min) return GRADES[i];
    return GRADES[GRADES.length - 1];
  }

  function bpp(videoKbps, w, h, fps) { return (videoKbps * 1000) / (w * h * fps); }
  function effBpp(videoKbps, w, h, fps, content, codec) {
    return bpp(videoKbps, w, h, fps) / CONTENT[content].factor / CODEC_FACTOR[codec];
  }

  function audioKbps(channels, totalKbps, quality) {
    if (channels === 'none') return 0;
    if (quality) return channels === 'mono' ? 128 : 320; // AME's AAC top step is 320 (YouTube asks 384 stereo)
    if (channels === 'mono') return totalKbps >= 1500 ? 128 : totalKbps >= 400 ? 96 : 64;
    return totalKbps >= 3000 ? 192 : totalKbps >= 1500 ? 160 : totalKbps >= 800 ? 128 : totalKbps >= 400 ? 96 : 64;
  }

  function h264Level(w, h, fps, maxKbps) {
    var mbW = Math.ceil(w / 16), mbH = Math.ceil(h / 16), fs = mbW * mbH, rate = fs * fps;
    for (var i = 0; i < H264_LEVELS.length; i++) {
      var L = H264_LEVELS[i];
      // Frame width/height bound: sqrt(8 * MaxFS) macroblocks.
      var side = Math.sqrt(8 * L.fs);
      if (fs <= L.fs && rate <= L.mbps && mbW <= side && mbH <= side && maxKbps <= L.br * 1.25) return L.level;
    }
    return null;
  }

  function hevcLevel(w, h, fps, maxKbps) {
    var ps = w * h, sr = ps * fps;
    for (var i = 0; i < HEVC_LEVELS.length; i++) {
      var L = HEVC_LEVELS[i], side = Math.sqrt(8 * L.ps);
      if (ps <= L.ps && sr <= L.sr && w <= side && h <= side && maxKbps <= L.br) return L.level;
    }
    return null;
  }

  function lowerFps(fps) {
    var map = { 60: 30, 59.94: 29.97, 50: 25, 48: 24 };
    var k = Math.round(fps * 100) / 100;
    return map[k] || null;
  }

  // Smaller sizes with the same aspect ratio, by the short side.
  function smallerSizes(w, h) {
    var short = Math.min(w, h), out = [];
    [1440, 1080, 720, 540, 480, 360].forEach(function (s) {
      if (s < short) {
        var k = s / short;
        out.push({ w: even(w * k), h: even(h * k) });
      }
    });
    return out;
  }

  function ytBitrate(w, h, fps) {
    var short = Math.min(w, h), hi = fps >= 47;
    for (var i = 0; i < YT.length; i++) if (short >= YT[i].side * 0.9) return (hi ? YT[i].hi : YT[i].std) * 1000;
    return (hi ? YT[YT.length - 1].hi : YT[YT.length - 1].std) * 1000;
  }

  /* opts: { duration, targetMB, platform, width, height, fps, audio: none|mono|stereo, content, codec: h264|hevc } */
  function calculate(opts) {
    var r = { ok: false, errors: [], warnings: [], notes: [] };
    var dur = parseDuration(opts.duration);
    var w = +opts.width, h = +opts.height, fps = +opts.fps;
    var p = PLATFORMS[opts.platform] || PLATFORMS.custom;
    var content = CONTENT[opts.content] ? opts.content : 'mixed';
    var codec = opts.codec === 'hevc' ? 'hevc' : 'h264';
    var audio = opts.audio === 'none' || opts.audio === 'mono' ? opts.audio : 'stereo';
    var limit = p.custom ? +opts.targetMB : p.limitMB;
    var quality = !p.custom && p.limitMB === null;

    if (!(dur > 0)) r.errors.push('Enter the duration, e.g. 90 or 1:30.');
    if (!(w >= 16 && h >= 16)) r.errors.push('Enter the width and height in pixels.');
    if (!(fps > 0 && fps <= 240)) r.errors.push('Enter the frame rate.');
    if (p.custom && !(limit > 0)) r.errors.push('Enter the size limit in MB.');
    if (r.errors.length) return r;

    if (w % 2 || h % 2) r.warnings.push('Width and height should be even numbers for H.264/HEVC (4:2:0). Use ' + even(w) + ' × ' + even(h) + '.');
    if (p.maxSec && dur > p.maxSec) r.warnings.push(p.name + ' accepts up to ' + fmtDur(p.maxSec) + '. Your video is ' + fmtDur(dur) + '.');
    if (p.minSec && dur < p.minSec) r.warnings.push(p.name + ' needs at least ' + p.minSec + ' s.');
    if (p.note) r.notes.push(p.note);

    r.mode = quality ? 'quality' : 'size';
    r.duration = dur; r.width = w; r.height = h; r.fps = fps; r.codec = codec; r.content = content;
    r.platform = p.name; r.limitMB = quality ? null : limit;
    r.keyframe = quality ? Math.max(1, Math.round(fps / 2)) : Math.round(fps * 2);

    function budget(margin) {
      var totalKbps = (limit * MB * 8 * (1 - margin)) / dur / 1000;
      var a = audioKbps(audio, totalKbps, false);
      return { margin: margin, totalKbps: totalKbps, audioKbps: a, videoKbps: totalKbps - a };
    }

    var ceilingKbps = 0.2 * CONTENT[content].factor * CODEC_FACTOR[codec] * w * h * fps / 1000;

    function plan(margin, multipass) {
      var b;
      if (quality) {
        var v = ytBitrate(w, h, fps) * (codec === 'hevc' ? CODEC_FACTOR.hevc : 1);
        b = { margin: 0, audioKbps: audioKbps(audio, 0, true), videoKbps: v };
        b.totalKbps = v + b.audioKbps;
      } else {
        b = budget(margin);
        b.capped = false;
        if (b.videoKbps > ceilingKbps) { b.videoKbps = ceilingKbps; b.capped = true; }
      }
      if (b.videoKbps < 50) { b.impossible = true; return b; }
      b.videoMbps = quality ? round1(b.videoKbps / 1000) : floor2(b.videoKbps / 1000);
      var maxMul = multipass ? 1.5 : 1.25;
      if (quality) maxMul = 1.5;
      b.maxMbps = floor2(b.videoMbps * maxMul);
      var maxKbps = b.maxMbps * 1000;
      b.level = codec === 'hevc' ? hevcLevel(w, h, fps, maxKbps) : h264Level(w, h, fps, maxKbps);
      // A level of at least 4.0 is the safe default for HD; keep 4.x / 5.x as computed.
      b.estMB = round1(((b.videoMbps * 1000 + b.audioKbps) * dur) / 8 / 1000);
      b.bpp = bpp(b.videoMbps * 1000, w, h, fps);
      b.grade = grade(b.bpp / CONTENT[content].factor / CODEC_FACTOR[codec]);
      return b;
    }

    // Media Encoder: H.264 → VBR 2 pass; HEVC → VBR 1 pass only (Adobe offers no 2 pass for HEVC).
    var ameTwoPass = codec === 'h264';
    r.ame = plan(ameTwoPass ? MARGIN.twoPass : MARGIN.onePass, ameTwoPass);
    r.ame.passes = ameTwoPass ? 'VBR, 2 Pass' : 'VBR, 1 Pass';
    // After Effects Render Queue: native H.264, one pass only. No HEVC.
    r.ae = codec === 'h264' ? plan(MARGIN.onePass, false) : null;
    if (r.ae) r.ae.passes = 'VBR, 1 Pass';

    if (r.ame.impossible) {
      r.errors.push('The limit is too small for this length: under ' + Math.max(0, Math.round(r.ame.totalKbps)) + ' kbps in total. Shorten the video, drop the audio, or ask for a bigger limit.');
      return r;
    }
    if (!quality && r.ame.capped) r.notes.push('Your limit leaves more room than this picture needs. The bitrate is capped where extra bits stop being visible, so the file will be smaller than the limit.');
    if (r.ame.level === null) r.warnings.push('This size and frame rate are beyond the ' + (codec === 'hevc' ? 'HEVC' : 'H.264') + ' levels most players support.');

    // Better options when quality is below Good: lower fps, smaller size, HEVC.
    r.suggestions = [];
    if (!quality && (r.ame.grade.key === 'ok' || r.ame.grade.key === 'poor' || r.ame.grade.key === 'bad')) {
      var fpsList = [fps];
      var lf = lowerFps(fps);
      if (lf) fpsList.push(lf);
      var sizes = [{ w: w, h: h }].concat(smallerSizes(w, h));
      var cands = [];
      fpsList.forEach(function (f) {
        sizes.forEach(function (s) {
          if (f === fps && s.w === w && s.h === h) return;
          var e = effBpp(r.ame.videoMbps * 1000, s.w, s.h, f, content, codec);
          cands.push({ w: s.w, h: s.h, fps: f, grade: grade(e), px: s.w * s.h * f });
        });
      });
      cands.sort(function (a, b) { return b.px - a.px; });
      ['good', 'ok'].some(function (target) {
        var rank = { excellent: 0, good: 1, ok: 2, poor: 3, bad: 4 };
        var best = null;
        for (var i = 0; i < cands.length; i++) if (rank[cands[i].grade.key] <= rank[target]) { best = cands[i]; break; }
        if (best) {
          r.suggestions.push({ kind: 'resize', w: best.w, h: best.h, fps: best.fps, grade: best.grade,
            text: (best.w !== w ? 'Export at ' + best.w + ' × ' + best.h : 'Keep ' + w + ' × ' + h) +
                  (best.fps !== fps ? ' and ' + best.fps + ' fps' : '') + ': ' + best.grade.label + ' quality at the same file size.' });
          return true;
        }
        return false;
      });
      if (codec === 'h264') {
        var hv = effBpp(r.ame.videoMbps * 1000, w, h, fps, content, 'hevc');
        var g = grade(hv);
        if (g.key !== r.ame.grade.key) r.suggestions.push({ kind: 'hevc', grade: g,
          text: 'HEVC (H.265) at the same size: ' + g.label + '. Only if the receiver can play HEVC (some Windows PCs need an extension, older apps refuse it).' });
      }
      if (audio === 'stereo' && r.ame.audioKbps > 96) r.suggestions.push({ kind: 'audio', text: 'Voice only? Mono audio frees about ' + Math.round(r.ame.audioKbps / 2) + ' kbps for the picture.' });
    }

    r.ok = true;
    return r;
  }

  function fmtDur(s) {
    var m = Math.floor(s / 60), sec = Math.round(s - m * 60);
    if (sec === 60) { m++; sec = 0; }
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  }

  var api = { calculate: calculate, parseDuration: parseDuration, h264Level: h264Level, hevcLevel: hevcLevel,
              grade: grade, PLATFORMS: PLATFORMS, CONTENT: CONTENT, MARGIN: MARGIN, fmtDur: fmtDur, ytBitrate: ytBitrate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VideoSizeCalc = api;
})(this);
