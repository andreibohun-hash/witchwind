/* Звук: всё синтезируется на WebAudio, файлов нет. Ветер и трибуны звучат непрерывно, события — короткими голосами,
   музыка — своя тема, записанная нотами (THEME) и собираемая по тактам прямо во время игры. */

const SND = (() => {
  let C = null, master, sfx, mus, rev, white, brown, wind, hiss, crowd, muted = false, musicOn = true, mode = '', bar = 0, nextT = 0, heat = 0, duck = 1; const S = {}, rng = mulberry32(1917), R = (a, b) => a + (b - a) * rng();
  const now = () => C.currentTime, G = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const F = (type, f, q, to) => { const n = C.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q || 0.7; if (to) n.connect(to); return n; };
  const pan = (x, to) => { if (!C.createStereoPanner) return to; const p = C.createStereoPanner(); p.pan.value = clamp(x, -1, 1); p.connect(to); return p; };
  const out = (x, wet, v) => { const g = G(v === undefined ? 1 : v), p = pan(x || 0, sfx); g.connect(p); if (wet) { const w = G(wet, rev); g.connect(w); } return g; };
  const env = (g, t, v, a, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function noise(t, d, v, type, f0, f1, q, to, buf, a) { const s = C.createBufferSource(), g = G(0, to), f = F(type, f0, q, g); s.buffer = buf || white; s.loop = true; s.connect(f); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + (a || 0.004) + d); env(g, t, v, a || 0.004, d); s.start(t, rng() * 1.5); s.stop(t + (a || 0.004) + d + 0.05); }
  function tone(t, d, v, type, f0, f1, to, a) { const o = C.createOscillator(), g = G(0, to); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(12, f1 || f0), t + (a || 0.004) + d); env(g, t, v, a || 0.004, d); o.connect(g); o.start(t); o.stop(t + (a || 0.004) + d + 0.05); return o; }
  const bell = (t, f, v, to, d) => { tone(t, d || 1.1, v, 'sine', f, f, to); tone(t, (d || 1.1) * 0.5, v * 0.35, 'sine', f * 3.01, f * 3, to); tone(t, (d || 1.1) * 0.22, v * 0.16, 'sine', f * 6.2, f * 6.2, to); };
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  /* Мотив: [нота MIDI, длина в долях]; аккорды — по одному на такт */
  const THEME = {
    A: { ch: [[50, 57, 62, 65], [46, 53, 58, 62], [41, 53, 57, 60], [48, 55, 60, 64], [50, 57, 62, 65], [43, 55, 58, 62], [46, 53, 58, 65], [45, 52, 57, 61]], m: [[[74, 1.5], [77, 0.5], [81, 2]], [[79, 1], [77, 0.5], [74, 1.5], [72, 1]], [[69, 1], [72, 1], [77, 1.5], [76, 0.5]], [[79, 2], [76, 1], [72, 1]], [[74, 1.5], [77, 0.5], [81, 1], [86, 1]], [[84, 0.5], [82, 1.5], [81, 0.5], [79, 1.5]], [[77, 1], [79, 1], [81, 1], [82, 1]], [[81, 3], [73, 1]]] },
    B: { ch: [[41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 58, 62], [50, 57, 62, 65], [46, 53, 58, 62], [48, 55, 60, 64], [45, 52, 57, 61], [45, 55, 57, 61]], m: [[[81, 2], [84, 2]], [[79, 3], [76, 1]], [[82, 2], [79, 1], [77, 1]], [[77, 1.5], [76, 0.5], [74, 2]], [[74, 1], [77, 1], [82, 2]], [[84, 2], [79, 1], [84, 1]], [[85, 3], [81, 1]], [[81, 4]]] },
  };
  function string(t, n, d, v, to) { for (const k of [-6, 5]) { const o = C.createOscillator(), g = G(0, to); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = k; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.06, d * 0.3)); g.gain.setValueAtTime(v, t + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.05); o.connect(g); o.start(t); o.stop(t + d + 0.08); } }
  function horn(t, n, d, v, to) { const f = F('lowpass', 700, 0.8, to), g = G(0, f), o = C.createOscillator(), o2 = C.createOscillator(), l = C.createOscillator(), lg = G(4.5); o.type = 'sawtooth'; o2.type = 'triangle'; o.frequency.value = o2.frequency.value = hz(n); l.frequency.value = 5.3; l.connect(lg); lg.connect(o.detune); lg.connect(o2.detune); f.frequency.setValueAtTime(600, t); f.frequency.linearRampToValueAtTime(1700, t + 0.09); f.frequency.linearRampToValueAtTime(950, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.setValueAtTime(v * 0.9, t + d * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.08); for (const x of [o, o2]) { x.connect(g); x.start(t); x.stop(t + d + 0.1); } l.start(t); l.stop(t + d + 0.1); }
  const drum = (t, v, to, f) => { tone(t, 0.5, v, 'sine', f || 86, (f || 86) * 0.62, to); noise(t, 0.07, v * 0.4, 'lowpass', 900, 200, 0.7, to); };
  function schedule(t) { // один такт музыки
    const fast = mode === 'race', bpm = fast ? 128 + heat * 10 : 78, q = 60 / bpm, sec = (bar >> 3) % 3 === 2 ? THEME.B : THEME.A, i = bar % 8, ch = sec.ch[i], mel = sec.m[i], st = S.str, br = S.horn, W_ = S.wet;
    if (fast) {
      const pat = [0, 1, 2, 1, 3, 1, 2, 1]; for (let k = 0; k < 8; k++) string(t + k * q / 2, ch[pat[k]] + (heat > 0.7 ? 12 : 0) + (pat[k] ? 0 : 12), q * 0.38, (k % 4 ? 0.040 : 0.062) * (0.8 + 0.3 * heat), st); string(t, ch[0], q * 3.8, 0.055, st);
      drum(t, 0.34, W_); if (heat > 0.25) drum(t + q * 2, 0.24, W_, 72); if (heat > 0.6) { drum(t + q * 3, 0.18, W_, 72); drum(t + q * 3.5, 0.20, W_, 80); } for (let k = 0; k < 8; k++) noise(t + k * q / 2, 0.035, k % 2 ? 0.028 : 0.014, 'highpass', 6500, 7500, 0.7, W_);
      if ((bar >> 3) % 2 || bar < 8 && bar >= 4 || (bar >> 3) % 3 === 2) { let b = 0; for (const [n, d] of mel) { horn(t + b * q, n - 12, d * q * 0.94, 0.085, br); if (heat > 0.5) string(t + b * q, n, d * q * 0.9, 0.030, st); b += d; } } else if (i % 2) { let b = 0; for (const [n, d] of mel) { bell(t + b * q, hz(n), 0.030, W_, 0.9); b += d; } }
      nextT = t + q * 4;
    } else { // меню: челеста и струнный фон
      for (const n of ch) string(t, n, q * 3.9, 0.022, st); const arp = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12, ch[1] + 12]; arp.forEach((n, k) => bell(t + k * q * 4 / 6, hz(n), 0.018, W_, 1.2)); if ((bar >> 3) % 2 === 0 || mode === 'win') { let b = 0; for (const [n, d] of mel) { bell(t + b * q, hz(n), 0.050, W_, 1.8); if (mode === 'win') horn(t + b * q, n - 12, d * q * 0.94, 0.06, br); b += d; } } nextT = t + q * 4;
    }
    bar++;
  }
  S.init = () => {
    if (C) { if (C.state !== 'running') C.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { C = new AC(); } catch (e) { C = null; return; }
    const lim = C.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 6; lim.attack.value = 0.004; lim.release.value = 0.2;
    const sh = C.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 5, q = Math.abs(x); cv[i] = q < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((q - 0.7) / 0.28)); } sh.curve = cv; sh.connect(C.destination); lim.connect(G(0.2, sh)); // мягкий потолок: залп эффектов не хрипит
    master = G(muted ? 0 : 0.9, lim); sfx = G(0.9, master); mus = G(musicOn ? 0.62 : 0, master);
    const n = C.sampleRate * 2, mk = (f) => { const b = C.createBuffer(1, n, C.sampleRate), d = b.getChannelData(0); f(d); return b; }; white = mk((d) => { for (let i = 0; i < n; i++) d[i] = rng() * 2 - 1; }); brown = mk((d) => { let x = 0; for (let i = 0; i < n; i++) { x = (x + (rng() * 2 - 1) * 0.06) * 0.985; d[i] = x * 2.6; } });
    const ir = C.createBuffer(2, C.sampleRate * 2.4, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) { const t = i / d.length; d[i] = (rng() * 2 - 1) * Math.pow(1 - t, 3.2) * (i < 900 ? i / 900 : 1); } } rev = C.createConvolver(); rev.buffer = ir; rev.connect(G(0.55, master));
    S.str = F('lowpass', 2100, 0.5, mus); S.str.connect(G(0.5, rev)); S.horn = G(1, mus); S.horn.connect(G(0.6, rev)); S.wet = G(1, mus); S.wet.connect(G(0.7, rev));
    const loop = (buf, type, f, q) => { const s = C.createBufferSource(), g = G(0, sfx), b = F(type, f, q, g); s.buffer = buf; s.loop = true; s.connect(b); s.start(); return { g, b, s }; }; wind = loop(brown, 'bandpass', 300, 0.6); hiss = loop(white, 'bandpass', 2400, 0.5); crowd = loop(white, 'bandpass', 780, 0.9); nextT = now() + 0.15;
  };
  S.mute = (m) => { muted = m; if (C) master.gain.setTargetAtTime(m ? 0 : 0.9, now(), 0.03); }; S.setMusic = (m) => { musicOn = m; if (C) mus.gain.setTargetAtTime(m ? 0.62 * duck : 0, now(), 0.1); };
  S.mode = (m) => { if (mode === m) return; mode = m; bar = 0; if (C) nextT = Math.max(now() + 0.25, m === 'race' ? 0 : nextT); };
  /* Каждый кадр: скорость 0…1.5, рывок 0…1, край 0…1, близость трибун 0…1, накал музыки 0…1 */
  S.tick = (sp, boost, edge, cheer, h) => {
    if (!C || C.state !== 'running') return; const t = now(); heat = h; wind.g.gain.setTargetAtTime(0.10 + 0.62 * sp * sp + 0.25 * boost, t, 0.12); wind.b.frequency.setTargetAtTime(180 + 420 * sp + 500 * boost, t, 0.12); hiss.g.gain.setTargetAtTime(0.012 * sp + 0.055 * boost + 0.09 * edge, t, 0.08); hiss.b.frequency.setTargetAtTime(1700 + 1500 * boost + 900 * sp, t, 0.1); crowd.g.gain.setTargetAtTime(cheer * (0.085 + 0.03 * Math.sin(t * 2.3) + 0.02 * Math.sin(t * 5.1)), t, 0.25); crowd.b.frequency.setTargetAtTime(700 + 180 * Math.sin(t * 0.9) + 200 * cheer, t, 0.3);
    while (mode && nextT < t + 0.3) { if (nextT < t - 0.5) nextT = t + 0.1; schedule(nextT); }
  };
  S.quiet = () => { if (C) for (const w of [wind, hiss, crowd]) w.g.gain.setTargetAtTime(0, now(), 0.2); };
  S.sleep = (on) => { if (C) on ? C.suspend() : C.resume(); };
  const scale = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19];
  S.play = (k, a, x) => {
    if (!C || muted || C.state !== 'running') return; const t = now(); x = x || 0;
    if (k === 'tap') { tone(t, 0.05, 0.16, 'triangle', 900, 700, out(0, 0.1)); noise(t, 0.02, 0.10, 'bandpass', 2600, 2000, 2, out()); }
    else if (k === 'count') { bell(t, 523, 0.22, out(0, 0.4), 0.5); drum(t, 0.4, out(0, 0.3), 70); }
    else if (k === 'go') { for (const n of [62, 69, 74, 78]) horn(t, n, 0.75, 0.10, out(0, 0.5)); drum(t, 0.7, out(0, 0.4), 80); noise(t, 0.8, 0.35, 'bandpass', 500, 1800, 0.6, out(0, 0.3), white, 0.05); }
    else if (k === 'boost') { const o = out(x, 0.35, a || 1); noise(t, 0.9, 0.55, 'bandpass', 350, 2600, 0.8, o, white, 0.05); noise(t, 0.5, 0.6, 'lowpass', 900, 120, 0.7, o, brown); tone(t, 0.7, 0.10, 'sawtooth', 110, 330, F('lowpass', 900, 1, o), 0.05); for (let i = 0; i < 4; i++) bell(t + 0.05 * i, 660 * Math.pow(2, scale[i * 2] / 12), 0.05, o, 0.7); }
    else if (k === 'ring') { const n = 74 + scale[Math.min(11, a)], o = out(0, 0.5); bell(t, hz(n), 0.17, o, 0.9); bell(t + 0.045, hz(n + 7), 0.10, o, 0.8); noise(t, 0.25, 0.08, 'highpass', 4000, 8000, 0.7, o, white, 0.02); }
    else if (k === 'coin') { const o = out(0, 0.15); tone(t, 0.07, 0.09, 'square', 1320 * a, 1320 * a, F('lowpass', 5200, 0.7, o)); tone(t + 0.05, 0.22, 0.09, 'triangle', 1980 * a, 1980 * a, o); }
    else if (k === 'bolt') { const o = out(x, 0.4, a || 1); noise(t, 0.35, 0.4, 'bandpass', 3800, 900, 2.5, o); tone(t, 0.35, 0.16, 'sawtooth', 920, 140, F('lowpass', 3000, 2, o)); for (let i = 0; i < 6; i++) noise(t + i * 0.035, 0.025, 0.25, 'highpass', R(2500, 6000), 2500, 1, o); }
    else if (k === 'shield') { const o = out(x, 0.5, a || 1); [0, 7, 12, 19].forEach((n, i) => bell(t + i * 0.05, hz(69 + n), 0.07, o, 1.3)); tone(t, 0.8, 0.12, 'sine', 220, 440, o, 0.1); }
    else if (k === 'gust') { const o = out(x, 0.4, a || 1); noise(t, 1.1, 0.7, 'bandpass', 260, 1500, 0.8, o, white, 0.12); noise(t, 0.9, 0.7, 'lowpass', 500, 120, 0.7, o, brown, 0.05); }
    else if (k === 'warn') { const o = out(0, 0.2); for (let i = 0; i < 3; i++) { tone(t + i * 0.16, 0.10, 0.20, 'square', 740, 740, F('lowpass', 2400, 1, o)); tone(t + i * 0.16, 0.10, 0.14, 'square', 988, 988, F('lowpass', 2400, 1, o)); } }
    else if (k === 'roll') { const o = out(x * 0.4, 0.2); noise(t, 0.38, 0.42, 'bandpass', 500, 2300, 1.1, o, white, 0.06); }
    else if (k === 'dodge') { const o = out(0, 0.5); noise(t, 0.3, 0.3, 'highpass', 2400, 6000, 0.8, o); [76, 81, 88].forEach((n, i) => bell(t + i * 0.06, hz(n), 0.13, o, 0.8)); }
    else if (k === 'hit') { const o = out(x, 0.35, a || 1); noise(t, 0.12, 0.9, 'lowpass', 2600, 300, 0.8, o); tone(t, 0.35, 0.8, 'sine', 150, 42, o); noise(t + 0.03, 0.5, 0.35, 'lowpass', 900, 100, 0.7, o, brown); }
    else if (k === 'block') { const o = out(x, 0.5, a || 1); for (const f of [1210, 1830, 2650]) tone(t, 0.5, 0.10, 'sine', f, f * 0.99, o); noise(t, 0.15, 0.4, 'highpass', 2500, 5000, 0.8, o); }
    else if (k === 'near') { noise(t, 0.28, 0.5, 'bandpass', 900, 380, 1.2, out(x, 0.15), white, 0.04); }
    else if (k === 'pass') { noise(t, 0.35, 0.30 * (a || 1), 'bandpass', 700, 330, 1.1, out(x, 0.1), white, 0.09); }
    else if (k === 'bump') { const o = out(x, 0.15); noise(t, 0.09, 0.6, 'lowpass', 1500, 250, 0.8, o); tone(t, 0.12, 0.4, 'triangle', 220, 110, o); }
    else if (k === 'edge') { noise(t, 0.35, 0.28, 'bandpass', 2300, 1200, 0.6, out(0, 0.05), white, 0.03); }
    else if (k === 'charge') { const o = out(0, 0.3); noise(t, 1.2, 0.10, 'highpass', 3000, 9000, 1, o, white, 0.9); tone(t, 1.2, 0.05, 'sawtooth', 180, 720, F('lowpass', 2200, 2, o), 0.9); }
    else if (k === 'thunder') { const o = out(x, 0.8, a || 1); noise(t, 0.09, 1.2, 'highpass', 1500, 700, 0.6, o); noise(t + 0.02, 1.9, 1.5, 'lowpass', 900, 60, 0.7, o, brown); for (let i = 0; i < 5; i++) noise(t + 0.15 + rng() * 0.9, 0.5, 0.5, 'lowpass', 420, 70, 0.7, o, brown, 0.05); }
    else if (k === 'roar') { const o = out(0, 0.8), f = F('bandpass', 520, 1.4, o), g = F('bandpass', 1250, 2.2, o); for (const [q, v] of [[92, 0.7], [97, 0.6], [141, 0.35]]) { const w = tone(t, 1.35, v, 'sawtooth', q, q * 0.58, f, 0.18); w.detune.setValueAtTime(0, t); w.detune.linearRampToValueAtTime(260, t + 0.4); w.detune.linearRampToValueAtTime(-200, t + 1.4); tone(t, 1.2, v * 0.4, 'sawtooth', q * 2.02, q * 1.1, g, 0.2); } noise(t, 1.3, 0.8, 'bandpass', 700, 240, 0.8, o, brown, 0.2); }
    else if (k === 'fire') { const o = out(0, 0.5); noise(t, 1.5, 1.1, 'lowpass', 1500, 260, 0.6, o, brown, 0.12); noise(t, 1.4, 0.32, 'bandpass', 1100, 480, 0.6, o, white, 0.12); }
    else if (k === 'lap') { [74, 78, 81, 86].forEach((n, i) => bell(t + i * 0.09, hz(n), 0.14, out(0, 0.5), 1)); }
    else if (k === 'up') { bell(t, hz(81 + (a || 0)), 0.09, out(0, 0.35), 0.6); } else if (k === 'down') { tone(t, 0.2, 0.09, 'triangle', 440, 330, out(0, 0.2)); }
    else if (k === 'finish') { const o = out(0, 0.6); (a <= 3 ? [62, 69, 74, 78, 81] : [57, 62, 65]).forEach((n, i) => horn(t + i * 0.11, n, 1.3 - i * 0.1, 0.12, o)); drum(t, 0.8, o); drum(t + 0.44, 0.6, o, 72); }
    else if (k === 'firework') { const o = out(R(-0.7, 0.7), 0.7, 0.5); noise(t, 0.6, 0.6, 'lowpass', 1600, 140, 0.7, o, brown); for (let i = 0; i < 10; i++) noise(t + 0.25 + rng() * 0.6, 0.02, 0.12, 'highpass', 4000, 5000, 1, o); }
    else if (k === 'buy') { const o = out(0, 0.5); for (const f of [1560, 2340, 3680]) tone(t, 0.35, 0.10, 'sine', f, f * 0.995, o); [74, 78, 81, 86].forEach((n, i) => bell(t + 0.08 + i * 0.07, hz(n), 0.12, o, 1.1)); noise(t, 0.5, 0.12, 'highpass', 5000, 9000, 0.7, o, white, 0.1); }
    else if (k === 'no') { tone(t, 0.14, 0.18, 'triangle', 196, 165, out(0, 0.1)); tone(t + 0.12, 0.18, 0.18, 'triangle', 165, 139, out(0, 0.1)); }
    else if (k === 'empty') tone(t, 0.09, 0.12, 'triangle', 240, 180, out());
  };
  return S;
})();
