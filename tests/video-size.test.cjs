// node tests/video-size.test.cjs  — checks the Video size calculator maths (tools/video-size/calc.js).
const assert = require('assert');
const C = require('../tools/video-size/calc.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok  ' + name); };
const base = { duration: 60, platform: 'gmail', width: 1920, height: 1080, fps: 30, audio: 'stereo', content: 'mixed', codec: 'h264' };

t('duration parsing', () => {
  assert.strictEqual(C.parseDuration('90'), 90);
  assert.strictEqual(C.parseDuration('1:30'), 90);
  assert.strictEqual(C.parseDuration('1:02:03'), 3723);
  assert.strictEqual(C.parseDuration('12,5'), 12.5);
  assert.ok(isNaN(C.parseDuration('abc')));
  assert.ok(isNaN(C.parseDuration('0')));
});

t('Gmail 25 MB, 60 s 1080p30 stereo: hand-checked numbers', () => {
  const r = C.calculate(base);
  assert.ok(r.ok);
  // 25e6*8*0.95/60 = 3166.7 kbps total; audio 192; video 2974.7 -> 2.97 Mbps
  assert.strictEqual(r.ame.audioKbps, 192);
  assert.strictEqual(r.ame.videoMbps, 2.97);
  assert.strictEqual(r.ame.maxMbps, 4.45);
  assert.strictEqual(r.ame.passes, 'VBR, 2 Pass');
  assert.strictEqual(r.ame.level, '4.0');
  // AE 1 pass, 10% margin: 3000 kbps total, audio 192 -> 2.80 Mbps
  assert.strictEqual(r.ae.videoMbps, 2.8);
  assert.strictEqual(r.keyframe, 60);
  assert.ok(r.ame.estMB <= 25 * 0.96, 'estimate ' + r.ame.estMB);
});

t('H.264 levels', () => {
  assert.strictEqual(C.h264Level(1280, 720, 30, 5000), '3.1');
  assert.strictEqual(C.h264Level(1920, 1080, 30, 10000), '4.0');
  assert.strictEqual(C.h264Level(1920, 1080, 30, 40000), '4.1');
  assert.strictEqual(C.h264Level(1920, 1080, 60, 10000), '4.2');
  assert.strictEqual(C.h264Level(1080, 1920, 30, 10000), '4.0');
  assert.strictEqual(C.h264Level(3840, 2160, 30, 40000), '5.1');
  assert.strictEqual(C.h264Level(3840, 2160, 60, 60000), '5.2');
});

t('HEVC levels', () => {
  assert.strictEqual(C.hevcLevel(1920, 1080, 30, 8000), '4.0');
  assert.strictEqual(C.hevcLevel(1920, 1080, 60, 8000), '4.1');
  assert.strictEqual(C.hevcLevel(3840, 2160, 30, 20000), '5.0');
});

t('impossible budget is refused', () => {
  const r = C.calculate({ ...base, platform: 'exchange', duration: '30:00' });
  assert.ok(!r.ok);
  assert.ok(/too small/.test(r.errors[0]));
});

t('roomy limit is capped (no wasted bits)', () => {
  const r = C.calculate({ ...base, platform: 'linkedin', duration: 30 });
  assert.ok(r.ame.capped);
  // ceiling 0.2 bpp * 0.85 * 1920*1080*30 = 10.57 Mbps
  assert.strictEqual(r.ame.videoMbps, 10.57);
  assert.ok(r.notes.some((s) => /capped/.test(s)));
});

t('quality mode follows YouTube table', () => {
  assert.strictEqual(C.calculate({ ...base, platform: 'youtube' }).ame.videoMbps, 8);
  assert.strictEqual(C.calculate({ ...base, platform: 'youtube', fps: 60 }).ame.videoMbps, 12);
  assert.strictEqual(C.calculate({ ...base, platform: 'youtube', width: 1080, height: 1920 }).ame.videoMbps, 8);
  assert.strictEqual(C.calculate({ ...base, platform: 'youtube', width: 3840, height: 2160 }).ame.videoMbps, 45);
  const r = C.calculate({ ...base, platform: 'youtube' });
  assert.strictEqual(r.ame.audioKbps, 320);
  assert.strictEqual(r.keyframe, 15);
});

t('X: over 140 s warns', () => {
  const r = C.calculate({ ...base, platform: 'x', duration: '2:30' });
  assert.ok(r.warnings.some((s) => /2:20/.test(s)));
});

t('tight budget suggests a smaller size / fps', () => {
  const r = C.calculate({ ...base, platform: 'exchange', duration: '2:00', fps: 60, content: 'footage' });
  assert.ok(r.ok);
  assert.ok(['poor', 'bad'].includes(r.ame.grade.key), r.ame.grade.key);
  assert.ok(r.suggestions.length >= 1);
  const s = r.suggestions.find((x) => x.kind === 'resize');
  assert.ok(s && (s.w < 1920 || s.fps < 60));
  assert.ok(s.w % 2 === 0 && s.h % 2 === 0);
});

t('HEVC: 1 pass in AME, no AE plan', () => {
  const r = C.calculate({ ...base, codec: 'hevc' });
  assert.strictEqual(r.ame.passes, 'VBR, 1 Pass');
  assert.strictEqual(r.ae, null);
});

t('odd dimensions warn', () => {
  const r = C.calculate({ ...base, width: 1921 });
  assert.ok(r.warnings.some((s) => /even/.test(s)));
});

t('sweep: estimated size never exceeds the limit, bitrates positive, level found', () => {
  let count = 0;
  for (const platform of ['gmail', 'outlook', 'exchange', 'discord', 'whatsapp', 'x', 'telegram']) {
    for (const dur of [5, 15, 30, 59, 90, 180, 600]) {
      for (const [w, h] of [[1920, 1080], [1080, 1920], [1080, 1080], [1080, 1350], [3840, 2160], [1280, 720]]) {
        for (const fps of [23.976, 25, 29.97, 50, 60]) {
          for (const audio of ['none', 'mono', 'stereo']) {
            for (const codec of ['h264', 'hevc']) {
              const r = C.calculate({ duration: dur, platform, width: w, height: h, fps, audio, content: 'mixed', codec });
              if (!r.ok) continue;
              const lim = C.PLATFORMS[platform].limitMB;
              for (const p of [r.ame, r.ae].filter(Boolean)) {
                assert.ok(p.videoMbps > 0);
                assert.ok(p.estMB <= lim * (1 - p.margin) + 0.05, `${platform} ${dur}s ${w}x${h}@${fps} ${audio} ${codec}: ${p.estMB} > ${lim}`);
                assert.ok(p.maxMbps >= p.videoMbps);
              }
              count++;
            }
          }
        }
      }
    }
  }
  console.log('    ' + count + ' combinations');
});

console.log(n + ' tests passed');
