/* Мир: рельеф с непрерывной детализацией, лес, постройки, вода, небо. Одна долина, у каждой гонки свои свет и погода (LOOK). */

/* ---------- Свет и погода гонок ----------
   az — откуда светит солнце (0 север, 90 запад, 180 юг, 270 восток); sun — освещённость; amb — множитель неба;
   fog — [плотность у земли, спад с высотой, уровень, дымка]; night — свет окон; swell — волна, м; calm — сила ряби;
   disk — [радиус светила, град; яркость; гало; звёзды]; grade — цветокоррекция (см. post.js) */
const LOOK = {
  r1: { sky: 'r1', az: 96, sun: [11.0, 6.0, 2.7], amb: 1.0, fog: [0.00042, 0.030, 0, 0.00012], tint: [1.04, 1.0, 0.96], cap: 0.92, night: 0.42, swell: 0.12, calm: 0.75, deep: [0.010, 0.030, 0.034], shal: [0.62, 0.24, 0.19], disk: [0.62, 34, 0.55, 0], ground: [0.10, 0.10, 0.07],
    grade: { ev: 0.96, sat: 1.22, con: 1.12, tint: [1.07, 1.0, 0.90], shad: [0.97, 1.0, 1.05], rays: 1.0, bloom: 0.045, eye: [0.17, 0.42, 0.72, 1.5] } },
  r2: { sky: 'r2', az: 140, sun: [9.4, 6.3, 3.3], amb: 0.84, fog: [0.0088, 0.0225, 16, 0.00034], tint: [1.10, 0.98, 0.80], cap: 0.95, night: 0.35, swell: 0.05, calm: 0.45, deep: [0.014, 0.026, 0.026], shal: [0.7, 0.35, 0.3], disk: [0.9, 5, 0.35, 0], ground: [0.09, 0.10, 0.08],
    grade: { ev: 0.94, sat: 1.24, con: 1.24, tint: [1.08, 1.0, 0.86], shad: [0.86, 1.02, 1.06], rays: 1.4, bloom: 0.06, eye: [0.17, 0.42, 0.7, 1.35] } },
  r3: { sky: 'r3', az: 104, sun: [12.5, 9.2, 5.2], amb: 0.86, fog: [0.00055, 0.022, 0, 0.00011], tint: [1.0, 1.0, 1.02], cap: 0.93, night: 0.18, swell: 0.18, calm: 0.9, deep: [0.008, 0.034, 0.044], shal: [0.55, 0.2, 0.16], disk: [0.6, 40, 0.4, 0], ground: [0.13, 0.12, 0.08],
    grade: { ev: 0.74, sat: 1.10, con: 1.10, tint: [1.02, 1.0, 0.97], shad: [0.95, 1.0, 1.06], rays: 0.6, bloom: 0.045, eye: [0.13, 0.45, 0.7, 1.75] } },
  r4: { sky: 'r4', az: 196, sun: [0.85, 1.05, 1.42], amb: 0.62, fog: [0.0016, 0.045, 0, 0.00022], tint: [0.9, 1.0, 1.14], cap: 0.92, night: 1.0, swell: 0.06, calm: 0.6, deep: [0.003, 0.008, 0.013], shal: [0.6, 0.25, 0.2], disk: [0.95, 14, 0.12, 1.4], ground: [0.02, 0.025, 0.03],
    grade: { ev: 1.15, sat: 1.05, con: 1.16, tint: [0.98, 1.0, 1.05], shad: [0.92, 0.99, 1.12], rays: 0.3, bloom: 0.085, eye: [0.026, 0.32, 0.6, 1.3] } },
  r5: { sky: 'r5', az: 150, sun: [0.62, 0.68, 0.74], amb: 0.92, fog: [0.0012, 0.012, 0, 0.00050], tint: [0.80, 0.94, 1.02], cap: 0.95, night: 0.75, swell: 1.35, calm: 1.25, deep: [0.010, 0.026, 0.030], shal: [0.8, 0.42, 0.36], disk: [0.5, 0, 0, 0], ground: [0.07, 0.08, 0.08], wet: 1,
    grade: { ev: 1.12, sat: 1.08, con: 1.30, tint: [0.97, 1.0, 1.02], shad: [0.84, 1.0, 1.10], rays: 0, bloom: 0.06, eye: [0.10, 0.35, 0.75, 1.35] } },
  r6: { sky: 'r6', az: 236, sun: [10.5, 5.6, 3.0], amb: 0.85, fog: [0.0009, 0.02, 0, 0.00016], tint: [1.05, 0.94, 0.97], cap: 0.92, night: 0.45, swell: 0.1, calm: 0.7, deep: [0.010, 0.026, 0.036], shal: [0.6, 0.25, 0.2], disk: [0.6, 36, 0.5, 0.25], ground: [0.12, 0.10, 0.09], clouds: 322,
    grade: { ev: 0.80, sat: 1.04, con: 1.08, tint: [1.04, 0.99, 0.97], shad: [0.95, 0.98, 1.08], rays: 0.8, bloom: 0.05, eye: [0.24, 0.45, 0.6, 1.45] } },
};
const HOUSE_RGB = [[0.050, 0.125, 0.33], [0.42, 0.040, 0.032], [0.050, 0.200, 0.090], [0.170, 0.060, 0.32]]; // ткань домов, линейный цвет
const HOUSE_GLOW = [[0.45, 0.78, 1.0], [1.0, 0.42, 0.14], [0.35, 1.0, 0.5], [0.78, 0.45, 1.0]];      // магия домов
const HOUSE_TRIM = [[0.46, 0.50, 0.58], [0.78, 0.50, 0.16], [0.68, 0.60, 0.36], [0.80, 0.48, 0.14]]; // канты

const Q = { tier: 2, tex: 1024, treeNear: 105, treeFar: 3200, lod: 1, reflect: 0.5, shadow: 2048, msaa: 4 }; // качество, выбирает main.js

const W = { ready: false, look: null, id: '' };
const frame = { data: new Float32Array(196), buf: null };
const FO = { vp: 0, ivp: 16, cam: 32, sun: 36, sunc: 40, sh: 44, foga: 80, fogb: 84, sky: 88, wn: 92, wf: 96, clip: 100, view: 104, shm: 108, shi: 140, selfm: 144, selfi: 160, blob: 164 };
function pushFrame() { gl.bindBuffer(gl.UNIFORM_BUFFER, frame.buf); gl.bufferSubData(gl.UNIFORM_BUFFER, 0, frame.data); }

/* ---------- Карта высот ---------- */
function decodeHeights(buf, n, k) { // плоскости младших и старших байтов, зигзаг-остатки от предсказания слева и сверху; k — шаг высоты
  const raw = new Uint8Array(buf), N2 = n * n, q = new Uint16Array(N2);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const z = raw[i] | raw[i + N2] << 8, d = (z >> 1) ^ -(z & 1);
    q[i] = d + (x ? q[i - 1] : 0) + (y ? q[i - n] : 0) - (x && y ? q[i - n - 1] : 0);
  }
  if (k > 1) for (let i = 0; i < N2; i++) q[i] *= k;
  return q;
}
function mapAt(q, w, x, z) {
  const u = Math.max(0, Math.min(w.n - 1.001, (x / w.size + 0.5) * w.n - 0.5)), v = Math.max(0, Math.min(w.n - 1.001, (z / w.size + 0.5) * w.n - 0.5));
  const i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * w.n + i, a = q[k] + (q[k + 1] - q[k]) * f, b = q[k + w.n] + (q[k + w.n + 1] - q[k + w.n]) * f;
  return w.lo + (w.hi - w.lo) * (a + (b - a) * g) / 65535;
}
const groundAt = (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < 2047 ? mapAt(W.near, W.info.near, x, z) : mapAt(W.far, W.info.far, x, z));

/* ---------- Дерево плиток рельефа ---------- */
const LEAF_SIZE = 64, LEVELS_N = 9, HALF = 8192; // 64 м … 16 км
const pyr = []; // [уровень] → { lo, hi }
function buildPyramid() {
  for (let l = 0; l < LEVELS_N; l++) { const n = 256 >> l; pyr.push({ n, lo: new Float32Array(n * n), hi: new Float32Array(n * n) }); }
  const P = pyr[0], N = W.info.near, F = W.info.far;
  for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) {
    const x0 = i * 64 - HALF, z0 = j * 64 - HALF, near = x0 >= -2048 && x0 < 2048 && z0 >= -2048 && z0 < 2048, w = near ? N : F, q = near ? W.near : W.far, c = w.size / w.n;
    const a = Math.max(0, Math.floor((x0 + w.size / 2) / c - 0.5)), b = Math.max(0, Math.floor((z0 + w.size / 2) / c - 0.5)), k = Math.ceil(64 / c) + 1; let lo = 65535, hi = 0;
    for (let v = b; v <= Math.min(w.n - 1, b + k); v++) for (let u = a; u <= Math.min(w.n - 1, a + k); u++) { const h = q[v * w.n + u]; if (h < lo) lo = h; if (h > hi) hi = h; }
    P.lo[j * 256 + i] = w.lo + (w.hi - w.lo) * lo / 65535; P.hi[j * 256 + i] = w.lo + (w.hi - w.lo) * hi / 65535;
  }
  for (let l = 1; l < LEVELS_N; l++) { const A = pyr[l - 1], B = pyr[l]; for (let j = 0; j < B.n; j++) for (let i = 0; i < B.n; i++) { const k = [(j * 2) * A.n + i * 2, (j * 2) * A.n + i * 2 + 1, (j * 2 + 1) * A.n + i * 2, (j * 2 + 1) * A.n + i * 2 + 1]; B.lo[j * B.n + i] = Math.min(...k.map((q) => A.lo[q])); B.hi[j * B.n + i] = Math.max(...k.map((q) => A.hi[q])); } }
}
const planes = new Float32Array(24);
function setPlanes(m) { for (let i = 0; i < 6; i++) { const r = i >> 1, s = i & 1 ? -1 : 1; let l = 0; for (let k = 0; k < 4; k++) { planes[i * 4 + k] = m[k * 4 + 3] + s * m[k * 4 + r]; if (k < 3) l += planes[i * 4 + k] ** 2; } l = Math.sqrt(l) || 1; for (let k = 0; k < 4; k++) planes[i * 4 + k] /= l; } }
function boxSeen(x0, y0, z0, x1, y1, z1) { for (let i = 0; i < 24; i += 4) { const a = planes[i], b = planes[i + 1], c = planes[i + 2]; if (a * (a > 0 ? x1 : x0) + b * (b > 0 ? y1 : y0) + c * (c > 0 ? z1 : z0) + planes[i + 3] < 0) return false; } return true; }
function ballSeen(x, y, z, r) { for (let i = 0; i < 24; i += 4) if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -r) return false; return true; }
const tiles = new Float32Array(4 * 700); let tileN = 0;
/* Набор плиток вокруг камеры. mode: 'land' | 'water'; far — дальность, м; k — множитель детализации */
function pickTiles(cam, mode, far, k) {
  tileN = 0; const R = []; for (let l = 0; l < LEVELS_N; l++) R.push(118 * k * (1 << l)); const flipY = mode === 'mirror';
  const go = (l, i, j) => {
    const s = LEAF_SIZE << l, x = i * s - HALF, z = j * s - HALF, P = pyr[l], q = j * P.n + i; let lo = P.lo[q], hi = P.hi[q];
    if (mode === 'water') { if (lo > 0.5) return; lo = -3; hi = 3; } else if (flipY && hi < 0) return;
    const dx = Math.max(x - cam[0], 0, cam[0] - x - s), dz = Math.max(z - cam[2], 0, cam[2] - z - s), dy = Math.max(lo - cam[1], 0, cam[1] - hi), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d > far || !boxSeen(x, lo - s * 0.06, z, x + s, hi, z + s)) return;
    if (l > 0 && d < R[l - 1]) { for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) go(l - 1, i * 2 + a, j * 2 + b); return; }
    if (tileN < 700) { tiles[tileN * 4] = x; tiles[tileN * 4 + 1] = z; tiles[tileN * 4 + 2] = s; tiles[tileN * 4 + 3] = R[l]; tileN++; }
  };
  go(LEVELS_N - 1, 0, 0);
}

/* ---------- Лес ---------- */
const TREE_CELL = 6.5, TW = 512;
function plantForest(macro) {
  const n = Math.floor(4096 / TREE_CELL), rng = mulberry32(77), page = 8, np = Math.ceil(n / page), N = macro.width, D = macro.data, lists = [];
  const dens = (x, z) => { const u = Math.min(N - 1, Math.max(0, ((x / 4096 + 0.5) * N) | 0)), v = Math.min(N - 1, Math.max(0, ((z / 4096 + 0.5) * N) | 0)); return D[(v * N + u) * 4 + 2] / 255; };
  for (let i = 0; i < np * np; i++) lists.push([]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.15 + rng() * 0.7) * TREE_CELL - 2048, z = (j + 0.15 + rng() * 0.7) * TREE_CELL - 2048, r = rng(), k = rng(), sp = rng(), yaw = rng(), d = dens(x, z);
    if (r > d * 1.05 || d < 0.08) continue;
    const y = groundAt(x, z); if (y < 0.8) continue;
    const s = (0.95 + 1.15 * k * k + 0.35 * d) * (y > 330 ? 0.72 : 1), kind = sp < 0.4 ? 0 : sp < 0.7 ? 1 : 2;
    lists[((j / page) | 0) * np + ((i / page) | 0)].push([x, y - 0.35, z, s, kind + 4 * ((yaw * 64) | 0)]);
  }
  const pages = lists.filter((l) => l.length), rows = Math.ceil(pages.length * 64 / TW), data = new Float32Array(TW * rows * 4), P = [];
  pages.forEach((l, p) => {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    l.slice(0, 64).forEach((t, i) => { const o = (p * 64 + i) * 4; data[o] = t[0]; data[o + 1] = t[1]; data[o + 2] = t[2]; data[o + 3] = t[4] + t[3] / 4; x0 = Math.min(x0, t[0]); y0 = Math.min(y0, t[1]); z0 = Math.min(z0, t[2]); x1 = Math.max(x1, t[0]); y1 = Math.max(y1, t[1] + 10 * t[3]); z1 = Math.max(z1, t[2]); });
    P.push([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 5]);
  });
  W.trees = { data, base: data.slice(), rows, pages: P, count: pages.reduce((a, l) => a + l.length, 0), tex: texData(TW, rows, gl.RGBA32F, gl.RGBA, gl.FLOAT, data, { nearest: true }) };
  const F = W.trees; F.pageBuf = buffer(P.length * 4, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); F.pageData = new Float32Array(P.length);
  F.imp = vao([{ loc: 4, buf: F.pageBuf, n: 1, div: 64 }], new Uint16Array([0, 1, 3, 0, 3, 2]));
}
/* Просека: деревья не растут внутри коридора гонки */
function clearCorridor(T) {
  const F = W.trees, cell = 26, grid = new Map(), S = newSample(); F.data.set(F.base);
  for (let i = 0; i < F.data.length; i += 4) if (F.data[i + 3]) { const k = ((F.data[i] + 4096) / cell | 0) * 1000 + ((F.data[i + 2] + 4096) / cell | 0); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
  for (let d = 0; d < T.len; d += 4) {
    sample(T, d, S); const r = S.w + 3.4, i0 = (S.px - r + 4096) / cell | 0, i1 = (S.px + r + 4096) / cell | 0, j0 = (S.pz - r + 4096) / cell | 0, j1 = (S.pz + r + 4096) / cell | 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const o of grid.get(i * 1000 + j) || []) {
      const w = F.data[o + 3]; if (!w) continue; const dx = F.data[o] - S.px, dz = F.data[o + 2] - S.pz, lat = Math.abs(dx * S.rx + dz * S.rz), al = Math.abs(dx * -S.rz + dz * S.rx), s = (w % 1) * 4, top = F.data[o + 1] + 9.4 * s;
      if (al < 3 && lat < S.w + 1.1 * s && top > S.py - S.h * Math.sqrt(Math.max(0, 1 - (lat / r) ** 2)) - 0.6) F.data[o + 3] = 0;
    }
  }
  bindTex(31, gl.TEXTURE_2D, F.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TW, F.rows, gl.RGBA, gl.FLOAT, F.data);
}
function buildNearTrees(J) { // три породы из карточек-лап; составы — как у импосторов
  const src = J.near.src, tiles_ = J.near.tiles; W.trees.nearBuf = []; W.trees.nearIds = [];
  W.trees.near = J.spec.map((spec) => {
    const m = new Mesher();
    for (const [v, a, sy, sr] of spec) {
      const c = Math.cos(a), s = Math.sin(a), T = (p) => [(p[0] * c + p[2] * s) * sr, p[1] * sy, (-p[0] * s + p[2] * c) * sr], TN = (n) => [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c], G = src[v], H = G.h * sy;
      const tr = [[G.trunk[0][0], -0.6, G.trunk[0][2], G.trunk[0][3] * 1.7]].concat(G.trunk), seg = 6; let o = m.count;
      tr.forEach((q, i) => { const p = T(q), r = q[3] * 1.5 * (1 - 0.1 * i / tr.length); for (let k = 0; k <= seg; k++) { const an = k / seg * 6.2832, x = Math.cos(an), z = Math.sin(an); m.vert([p[0] + x * r, p[1], p[2] + z * r], [x, 0.05, z], [k / seg * 0.5, p[1] / 2], [255, 0, 90 + 60 * i / tr.length, 0]); } });
      for (let i = 0; i < tr.length - 1; i++) for (let k = 0; k < seg; k++) { const q = o + i * (seg + 1) + k; m.tri(q, q + seg + 1, q + 1); m.tri(q + 1, q + seg + 1, q + seg + 2); }
      for (const b of G.br) {
        const t = b[0], B = T([b[1], b[2], b[3]]), E = T([b[4], b[5], b[6]]), N = V3.norm(TN([b[7], b[8], b[9]])), ax = V3.sub(E, B), L = V3.len(ax), X = V3.norm(ax), hw = L * tiles_[t].k * 0.56, col = t % 2, row = t >> 1;
        for (let card = 0; card < 2; card++) {
          let nn = N, sd = V3.norm(V3.cross(nn, X)); if (card) { nn = V3.norm(V3.add(V3.add([0, 0, 0], N, 0.38), sd, 0.92)); sd = V3.norm(V3.cross(nn, X)); }
          const w = card ? hw * 0.62 : hw, k0 = m.count, segs = card ? 1 : 2;
          for (let i = 0; i <= segs; i++) for (let j = 0; j < 2; j++) {
            const f = i / segs, side = j ? 1 : -1, droop = card ? 0 : -0.10 * L * f * f, p = V3.add(V3.add(B, X, L * 1.04 * f - 0.03 * L), sd, side * w), out = V3.norm([p[0], 0.3, p[2]]);
            p[1] += droop; m.vert(p, V3.norm(V3.add(V3.add([0, 0, 0], nn, 0.7), out, 0.5)), [(col + 0.016 + 0.968 * f) / 2, (row + 0.5 + side * 0.49) / 3], [0, 0, 255 * Math.min(1, (0.30 + 0.62 * f) * (0.62 + 0.42 * p[1] / H)), 60 + 195 * f]);
          }
          for (let i = 0; i < segs; i++) { const q = k0 + i * 2; m.tri(q, q + 2, q + 1); m.tri(q + 1, q + 2, q + 3); }
        }
      }
    }
    const ids = new Float32Array(420), buf = buffer(ids, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); W.trees.nearBuf.push(buf); W.trees.nearIds.push(ids);
    return m.build([{ loc: 4, buf, n: 1, div: 1 }]);
  });
  W.trees.dim = new Float32Array(J.imp.flatMap((q) => [q.h, q.r, q.half]));
}

/* ---------- Постройки ---------- */
const KITS = ['castle', 'bridge', 'viaduct', 'abbey', 'arena', 'train'];
function buildKit(name, J, buf) {
  const v = J.v, a = new Uint8Array(buf), out = new Uint8Array(v * 16), o16 = new Uint16Array(out.buffer), pos = new Uint16Array(v * 3), idx = new Uint32Array(J.all); let o = 0;
  for (let k = 0; k < 3; k++) o = unDelta(a, o, v, 2, pos, k, 3); const c4 = o, nr = o + v * 4; o = nr + v * 2; for (let k = 0; k < 2; k++) o = unDelta(a, o, v, 2, o16, 6 + k, 8); unDelta(a, o, J.all, 3, idx, 0, 1);
  for (let i = 0; i < v; i++) { const d = i * 16; for (let k = 0; k < 3; k++) o16[i * 8 + k] = pos[i * 3 + k]; out[d + 6] = a[nr + i * 2]; out[d + 7] = a[nr + i * 2 + 1]; for (let k = 0; k < 4; k++) out[d + 8 + k] = a[c4 + k * v + i]; }
  const span = J.hi.map((h, k) => h - J.lo[k]), cell = 48, nx = Math.max(1, Math.ceil(span[0] / cell)), nz = Math.max(1, Math.ceil(span[2] / cell)), cells = [], order = new Uint32Array(J.all); let w = 0;
  for (const [from, to, fine] of [[0, J.big, 0], [J.big, J.all, 1]]) { // разложить треугольники по клеткам, чтобы рисовать только видимое
    const L = Array.from({ length: nx * nz }, () => []);
    for (let t = from; t < to; t += 3) { const p = idx[t] * 3; L[Math.min(nz - 1, (pos[p + 2] / 65536 * nz) | 0) * nx + Math.min(nx - 1, (pos[p] / 65536 * nx) | 0)].push(t); }
    for (const l of L) { if (!l.length) continue; const first = w; let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const t of l) for (let k = 0; k < 3; k++) { const i = idx[t + k]; order[w++] = i; const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      const u = (q, k) => J.lo[k] + span[k] * q / 65535; cells.push({ first, count: w - first, fine, box: [u(x0, 0), u(y0, 1), u(z0, 2), u(x1, 0), u(y1, 1), u(z1, 2)] }); }
  }
  const b = buffer(out), S_ = 16, U = gl.UNSIGNED_SHORT;
  const m = vao([{ loc: 0, buf: b, n: 3, type: U, norm: true, stride: S_, off: 0 }, { loc: 1, buf: b, n: 2, type: gl.BYTE, norm: true, stride: S_, off: 6 }, { loc: 3, buf: b, n: 4, type: gl.UNSIGNED_BYTE, int: true, stride: S_, off: 8 }, { loc: 2, buf: b, n: 2, type: gl.SHORT, norm: true, stride: S_, off: 12 }], order);
  return { name, m, lo: J.lo, hi: J.hi, span, cells, all: J.all, big: J.big, at: null };
}

/* ---------- Загрузка мира ---------- */
/* Текстуры земли и стен. Титул открывается на наборе 256 (1 МБ), 512 приходит за секунды, 1024 — только сильной видеокарте. Слой за слоем, чтобы кадр не вздрагивал */
const TEX_SETS = [['landC', 'land', '_c.webp', 8, true], ['landN', 'land', '_n.jpg', 8], ['kitC', 'kit', '_c.webp', 10, true], ['kitN', 'kit', '_n.jpg', 10]];
async function sharpen() {
  if (W.sharp) return; W.sharp = true; try {
    while (W.texSize < Q.tex) {
      const size = W.texSize * 2, dir = 'assets/tex' + (size < 1024 ? size : '') + '/';
      for (const [key, list, end, n, srgb] of TEX_SETS) {
        const files = Array.from({ length: n }, (_, i) => load(dir + list + '_' + i + end, (r) => r.blob())); for (const f of files) f.catch(() => {}); const t = texArray(size, n, srgb);
        try { for (let i = 0; i < n; i++) { const im = await bitmap(await files[i]); await new Promise((r) => setTimeout(r, 50)); texLayer(t, size, i, im); } } catch (e) { gl.deleteTexture(t); throw e; }
        texMips(t); const old = W[key]; W[key] = t; gl.deleteTexture(old);
      } W.texSize = size; log('event', 'gfx', 'текстуры ' + size);
    }
  } catch (e) { /* сеть: докачает следующий вызов */ } W.sharp = false;
}
async function loadWorld() {
  const A = 'assets/'; W.info = await loadJSON(A + 'world/world.json');
  const [tex, kitJ, treeJ, sky] = await Promise.all([loadJSON(A + 'tex/tex.json'), loadJSON(A + 'kit/kit.json'), loadJSON(A + 'tree/tree.json'), loadJSON(A + 'sky/sky.json')]); W.sky = sky;
  const arr = (list, end) => Promise.all(tex[list].map((_, i) => loadImage(A + 'tex256/' + list + '_' + i + end))); W.texSize = 256; // старт — на лёгком наборе, плотный догружает sharpen()
  const jobs = [
    loadBin(A + 'world/near.bin.gz').then((b) => { W.near = decodeHeights(b, W.info.near.n, W.info.near.k); }), loadBin(A + 'world/far.bin.gz').then((b) => { W.far = decodeHeights(b, W.info.far.n, W.info.far.k); }),
    loadImage(A + 'world/macro.webp').then((i) => { W.macroImg = i; }), loadImage(A + 'world/macro_far.webp').then((i) => { W.macroFar = texImage(i); }),
    arr('land', '_c.webp').then((l) => { W.landC = texArray(256, l, true); }), arr('land', '_n.jpg').then((l) => { W.landN = texArray(256, l); }),
    arr('kit', '_c.webp').then((l) => { W.kitC = texArray(256, l, true); }), arr('kit', '_n.jpg').then((l) => { W.kitN = texArray(256, l); }),
    loadImage(A + 'fx/noise.webp').then((i) => { W.noise = texImage(i, { repeat: true }); }), loadImage(A + 'fx/water1.jpg').then((i) => { W.wave1 = texImage(i, { repeat: true }); }), loadImage(A + 'fx/water2.jpg').then((i) => { W.wave2 = texImage(i, { repeat: true }); }),
    loadImage(A + 'tree/imp_c.webp').then((i) => { W.impC = texImage(i, { aniso: 2 }); }), loadImage(A + 'tree/imp_d.webp').then((i) => { W.impD = texImage(i, { aniso: 2 }); }), loadImage(A + 'tree/bough_c.webp').then((i) => { W.boughC = texImage(i, { aniso: 4 }); }), loadImage(A + 'tree/bough_d.webp').then((i) => { W.boughD = texImage(i, { aniso: 4 }); }),
    loadImage(A + 'fx/crowd.webp').then((i) => { W.crowdC = texImage(i); }), loadImage(A + 'fx/crowd_a.webp').then((i) => { W.crowdA = texImage(i); }), load(A + 'kit/arena_crowd.bin', (r) => r.arrayBuffer()).then((b) => { W.crowdData = b; }),
  ];
  W.kits = {}; for (const k of KITS) jobs.push(loadBin(A + 'kit/' + k + '.bin.gz').then((b) => { W.kits[k] = buildKit(k, kitJ[k], b); }));
  await Promise.all(jobs); W.rep = new Float32Array(tex.land.map((t) => t[1]));
  buildPyramid();
  const N = W.info.near, F = W.info.far;
  W.texH = texData(N.n, N.n, gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, W.near, { nearest: true }); W.texHf = texData(F.n, F.n, gl.R16UI, gl.RED_INTEGER, gl.UNSIGNED_SHORT, W.far, { nearest: true });
  const c = new OffscreenCanvas(W.macroImg.width, W.macroImg.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(W.macroImg, 0, 0); const md = g.getImageData(0, 0, c.width, c.height); W.macro = texImage(W.macroImg); W.macroImg.close(); W.macroPix = md;
  plantForest(md); buildNearTrees(treeJ);
  // сетка плитки рельефа: 33×33 и юбка
  const G = new Uint8Array(35 * 35 * 4), I = []; for (let j = 0; j < 35; j++) for (let i = 0; i < 35; i++) { const o = (j * 35 + i) * 4; G[o] = Math.min(32, Math.max(0, i - 1)); G[o + 1] = Math.min(32, Math.max(0, j - 1)); G[o + 2] = i === 0 || j === 0 || i === 34 || j === 34 ? 1 : 0; if (i < 34 && j < 34) { const a = j * 35 + i; I.push(a, a + 35, a + 1, a + 1, a + 35, a + 36); } }
  W.tileBuf = buffer(tiles.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); const gb = buffer(G);
  W.grid = vao([{ loc: 0, buf: gb, n: 3, type: gl.UNSIGNED_BYTE, int: true, stride: 4 }, { loc: 4, buf: W.tileBuf, n: 4, div: 1 }], new Uint16Array(I));
  if (W.crowdData) buildCrowd(W.crowdData);
  frame.buf = gl.createBuffer(); gl.bindBuffer(gl.UNIFORM_BUFFER, frame.buf); gl.bufferData(gl.UNIFORM_BUFFER, frame.data.byteLength, gl.DYNAMIC_DRAW); gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, frame.buf);
  const f = frame.data; f.set([N.lo, N.hi - N.lo, N.size, N.n], FO.wn); f.set([F.lo, F.hi - F.lo, F.size, F.n], FO.wf);
}
function buildCrowd(buf) {
  const d = new Float32Array(buf), n = d.length / 4, o = new Float32Array(n * 5), rng = mulberry32(9); for (let i = 0; i < n; i++) { o.set(d.subarray(i * 4, i * 4 + 4), i * 5); o[i * 5 + 4] = rng(); }
  const b = buffer(o); W.crowd = { n, m: vao([{ loc: 4, buf: b, n: 4, stride: 20, div: 1 }, { loc: 5, buf: b, n: 1, stride: 20, off: 16, div: 1 }], new Uint16Array([0, 1, 3, 0, 3, 2])) };
}
const V_CROWD = HEAD + FRAME + `
layout(location = 4) in vec4 aI; layout(location = 5) in float aR; uniform float uJoy; out vec3 vP; out vec2 vU; out float vS;
void main() { vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1 & 1)); vec3 to = uCam.xyz - aI.xyz; vec3 r = normalize(vec3(to.z, 0., -to.x)); float j = max(0., sin(uCam.w * (5. + 3. * aR) + aR * 40.)) * uJoy; vP = aI.xyz + r * (q.x - .5) * .95 + vec3(0., (q.y * 1.55 - .1) * (.92 + .16 * fract(aR * 7.)) + j * .28, 0.);
  float c = floor(fract(aR * 13.7) * 4.); vU = (vec2(c, aI.w - 1.) + vec2(mix(.02, .98, aR > .5 ? q.x : 1. - q.x), 1. - q.y)) / 4.; vS = .75 + .5 * fract(aR * 31.); gl_Position = uVP * vec4(vP, 1.); }`;
const F_CROWD = HEAD + FRAME + LIGHT + `
in vec3 vP; in vec2 vU; in float vS; out vec4 o; uniform sampler2D tA, tB;
void main() { clipAll(vP); float a = texture(tB, vU).r; if (a < .5) discard; vec3 c = pow(texture(tA, vU).rgb, vec3(2.2)) * vS, v = normalize(uCam.xyz - vP), n = normalize(vec3(v.x, .6, v.z)); float vis = kitVis(vP, n) * landVis(vP + 4.); o = vec4(fog(c * (uSunC.rgb * vis * (.35 + .65 * max(dot(n, uSun.xyz), 0.)) / PI + irr(n) * .8 + vec3(1., .5, .2) * uSun.w * .5), vP), 1.); }`;

/* ---------- Трава вокруг камеры ----------
   Процессор выбирает видимые метровые ячейки, вершинный шейдер ставит в них травинки по карте высот и тому же покрову, что у рельефа */
const V_GRASS = HEAD + FRAME + HEIGHT + LAND_TEX + `
layout(location = 0) in vec4 aB; layout(location = 1) in vec2 aT; layout(location = 4) in vec4 aI; // место и два случая травинки; высота и сторона; ячейка, поворот, ширина
uniform sampler2D tSunH; uniform sampler2DArrayShadow tShadow; uniform vec2 uFar; out vec3 vP, vC, vN; out vec2 vS;
float sunAt(vec3 p) {
  float v = smoothstep(-2.6, .6, p.y - textureLod(tSunH, p.xz / uWN.z + .5, 0.).r);
  for (int i = 0; i < 2; i++) { float l = i == 0 ? uShI.x : uShI.y; if (l < 0.) continue; vec3 q = (uShM[i] * vec4(p + vec3(0., .4, 0.), 1.)).xyz * .5 + .5; if (min(min(q.x, q.y), min(1. - q.x, 1. - q.y)) < .004 || q.z > 1.) continue; v = min(v, texture(tShadow, vec4(q.xy, l, q.z - .0008))); }
  for (int i = 0; i < 8; i++) { vec3 d = uBlob[i].xyz - p; float t = dot(d, uSun.xyz); if (t < .4 || t > 90. || uBlob[i].w <= 0.) continue; vec3 o = d - uSun.xyz * t; float r = uBlob[i].w + t * .035; v *= 1. - .62 * exp(-dot(o, o) / (r * r)) * exp(-t * .02); }
  return v;
}
void main() {
  float h = hash1(mod(aI.xy, 997.) + 3.7), r1 = fract(aB.z + h), r2 = fract(aB.w + h * 7.13), r3 = fract(r1 * 5.3 + r2 * 3.1); vec2 q = aB.xy - .5; if (mod(aI.z, 2.) > .5) q = q.yx; if (mod(floor(aI.z * .5), 2.) > .5) q.x = -q.x; if (aI.z > 3.5) q.y = -q.y; vec2 p = aI.xy + .5 + q * 1.06;
  vP = vC = vN = vec3(0.); vS = vec2(0.); gl_Position = vec4(2., 2., 2., 1.); if (!isNear(p)) return;
  float y = hMap(tH, uWN, p), dist = distance(vec3(p.x, y, p.y), uCam.xyz), fade = 1. - smoothstep(uFar.x, uFar.y, dist * (.9 + .2 * r3)); if (fade <= .02) return;
  vec4 nm = textureLod(tN, p / uWN.z + .5, 0.); vec3 N; N.xz = nm.xy * 2. - 1.; N.y = sqrt(max(1. - dot(N.xz, N.xz), .02)); vec3 mac = textureLod(tM, p / uWN.z + .5, 0.).rgb, q1 = textureLod(tNoise, p * .0023, 0.).rgb, q2 = textureLod(tNoise, ROT * p * .019, 0.).rgb, q3 = textureLod(tNoise, p * .13, 0.).rgb;
  float sl = N.y + (q2.g - .5) * .14 + (nm.z - .5) * .2, cliff = smoothstep(.82, .70, sl), hi = smoothstep(260., 460., y + (q1.r - .5) * 190.), stony = smoothstep(.94, .84, sl) * (1. - cliff), shore = smoothstep(3.6, .9, y + (q2.r - .5) * 3.4), bed = smoothstep(.62, .86, mac.r + (q3.g - .5) * .2) * step(y, 260.);
  float wood = smoothstep(.18, .52, mac.b + (q3.g - .5) * .26 + (q2.r - .5) * .2), dry = smoothstep(.42, .72, q1.r * .75 + q2.r * .35 + hi * .45), low = (1. - cliff) * (1. - max(shore, bed * .7)), open = low * (1. - wood) * (1. - max(stony, hi) * .85);
  float ar = smoothstep(1.12, .96, length((p - vec2(-770., 40.)) / vec2(96., 50.))), a = open * (1. - dry), b = open * dry, c = low * wood * .30 + low * stony * .25; a = mix(a, .85, ar); b = mix(b, .15, ar); c *= 1. - ar;
  float dens = a + b * .9 + c, tuft = smoothstep(.25, .60, q3.r * .6 + texture(tNoise, p * .43).g * .5); if (r1 > dens * mix(.62, 1., tuft)) return;
  float H = mix(.16, .46, r2) * mix(.62, 1.35, tuft) * mix(1., .50, ar) * fade, L = mix(.12, .95, r3), k = r3 * 47., t = aT.x; vec2 d = vec2(cos(k), sin(k));
  float wind = (sin(uCam.w * 1.7 + p.x * .21 + p.y * .17) * .6 + sin(uCam.w * 3.9 + p.x * .9 + r2 * 6.) * .4 + .4) * .22 * (1. + 2. * uSky.w); vec2 bend = d * L * H + vec2(.8, .5) * wind * H;
  vec3 base = vec3(p.x, y - .02, p.y), at = base + vec3(bend.x * t * t, H * t * (1. - .28 * L * t), bend.y * t * t), T = normalize(vec3(bend.x * 2. * t, H * (1. - .56 * L * t), bend.y * 2. * t) + 1e-5), V = normalize(uCam.xyz - at), S = normalize(cross(T, V));
  float w = max((.010 + .009 * r3) * aI.w, dist * .00100 * aI.w) * (1. - .45 * t) * min(1., fade * 2.); vP = at + S * aT.y * w; vN = normalize(N * .9 + vec3(d.x, .15, d.y) * .35 + V * .15);
  vec3 ca = textureLod(tLandC, vec3(p / uRep[0], 0.), 5.).rgb * uTint[0], cb = textureLod(tLandC, vec3(p / uRep[1], 1.), 5.).rgb * uTint[1], cc = textureLod(tLandC, vec3(p / uRep[2], 2.), 5.).rgb * uTint[2] * vec3(.75, 1., .55);
  vC = (ca * a + cb * b + cc * c) / max(a + b + c, .01) * (.74 + .31 * q1.r + .22 * q2.g) * (.80 + .40 * nm.z) * mix(vec3(1.), mix(vec3(1.34, 1.10, .62), vec3(.78, 1.08, .72), r3) * mix(.80, 1.40, r2), .8 * fade + .2) * mix(mix(.95, .50, fade), 1.45, t);
  vS = vec2(sunAt(vec3(p.x, y + .3, p.y)), mix(mix(.9, .40, fade), 1., t)); gl_Position = uVP * vec4(vP, 1.);
}`;
const F_GRASS = HEAD + FRAME + LIGHT + LEAF + `
in vec3 vP, vC, vN; in vec2 vS; out vec4 o; void main() { o = vec4(fog(leafLight(vC, normalize(vN), vP, vS.x, vS.y), vP), 1.); }`;
function growGrass(n) { // метровый участок в трёх подробностях: изогнутые травинки, простые, редкие широкие
  const rng = mulberry32(5), B = Array.from({ length: n }, () => [rng(), rng(), rng(), rng()]), K = W.kits.castle; W.grass = { no: [K.lo[0], K.lo[2], K.hi[0], K.hi[2]], L: [[n, 2, 1], [Math.round(n * 0.72), 1, 1.25], [Math.round(n * 0.30), 1, 2.0]].map(([c, seg, wide]) => {
    const v = [], I = []; for (let i = 0; i < c; i++) { const o = v.length / 6; for (const [t, s] of seg > 1 ? [[0, -1], [0, 1], [0.5, -1], [0.5, 1], [1, 0]] : [[0, -1], [0, 1], [1, 0]]) v.push(...B[i], t, s); if (seg > 1) I.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4); else I.push(o, o + 1, o + 2); }
    const vb = buffer(new Float32Array(v)), ib = buffer(new Float32Array(2600 * 4).byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); return { wide, n: 0, d: new Float32Array(2600 * 4), ib, m: vao([{ loc: 0, buf: vb, n: 4, stride: 24 }, { loc: 1, buf: vb, n: 2, stride: 24, off: 16 }, { loc: 4, buf: ib, n: 4, div: 1 }], new Uint16Array(I)) };
  }) };
}
function drawGrass(eye, F, tan, asp, more) {
  const G = Q.grass; if (!G || eye[1] - groundAt(eye[0], eye[2]) > G[1] * 0.8) return; if (!W.grass || W.grass.of !== G[0]) { growGrass(G[0]); W.grass.of = G[0]; }
  const far = G[1] * more, l = Math.hypot(F[0], F[2]) || 1, fx = F[0] / l, fz = F[2] / l, wide = tan * asp / Math.max(0.35, l) * 1.12, no = W.grass.no; for (const L of W.grass.L) L.n = 0;
  const xs = [0, fx * far - fz * wide * far, fx * far + fz * wide * far], zs = [0, fz * far + fx * wide * far, fz * far - fx * wide * far], x0 = Math.floor(eye[0] + Math.min(...xs) - 3), x1 = eye[0] + Math.max(...xs) + 3, z0 = Math.floor(eye[2] + Math.min(...zs) - 3), z1 = eye[2] + Math.max(...zs) + 3;
  for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
    const dx = x + 0.5 - eye[0], dz = z + 0.5 - eye[2], a = dx * fx + dz * fz, b = Math.abs(dz * fx - dx * fz); if (a < -3 || a > far || b > a * wide + 4 || x > no[0] && x < no[2] && z > no[1] && z < no[3]) continue;
    const y = groundAt(x + 0.5, z + 0.5), dy = eye[1] - y, d = Math.sqrt(dx * dx + dz * dz + dy * dy); if (y < 0.4 || d > far || !ballSeen(x + 0.5, y + 0.2, z + 0.5, 0.95)) continue; const L = W.grass.L[d < G[2] ? 0 : d < G[2] * 2 ? 1 : 2]; if (L.n >= 2600) continue; const o = L.n++ * 4; L.d[o] = x; L.d[o + 1] = z; L.d[o + 2] = ((x * 7 + z * 13) % 8 + 8) % 8; L.d[o + 3] = L.wide;
  }
  state(true, true, '', 0); use(PR.grass, { uFar: [far * 0.62, far * 0.98], uRep: W.rep, uTint: TINT }); for (const L of W.grass.L) if (L.n) { gl.bindBuffer(gl.ARRAY_BUFFER, L.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, L.d.subarray(0, L.n * 4)); draw(L.m, L.m.count, 0, L.n); }
}

/* ---------- Программы мира ---------- */
const PR = {};
function worldPrograms() {
  PR.land = program('рельеф', V_LAND, F_LAND); PR.kit = program('постройки', V_KIT, F_KIT); PR.depth = program('тень', V_DEPTH, F_NONE); PR.imp = program('дальний лес', V_IMP, F_IMP); PR.tree = program('ближний лес', V_TREE, F_TREE);
  PR.sky = program('небо', V_FULL, F_SKY); PR.cube = program('куб неба', V_FULL, F_CUBE); PR.norm = program('нормали', V_FULL, F_NORM); PR.sunh0 = program('тень гор 0', V_FULL, F_SUNH0); PR.sunh = program('тень гор', V_FULL, F_SUNH); PR.water = program('вода', V_WATER, F_WATER); PR.crowd = program('трибуны', V_CROWD, F_CROWD); PR.grass = program('трава', V_GRASS, F_GRASS);
}

/* ---------- Подготовка света гонки ---------- */
function bakeNormals() {
  state(false, false, ''); for (const [k, src, w] of [['texN', W.texH, W.info.near], ['texNf', W.texHf, W.info.far]]) {
    const t = target(w.n, w.n, { fmt: gl.RGBA8, mips: true, aniso: 8 }); into(t); bindTex(UNITS.tU, gl.TEXTURE_2D, src); use(PR.norm, { uW: [w.lo, w.hi - w.lo, w.size, w.n] }); fullscreen(); W[k] = t.tex; bindTex(31, gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D);
  }
}
const SHADOW_SETS = [['castle', 'bridge'], ['viaduct'], ['abbey'], ['arena']];
const skyCache = {}, skyAge = [];
/* Небо гонки. На телефоне в памяти живут два последних (одно — 40 МБ), на компьютере — все */
function skyImage(id) {
  const old = skyAge.indexOf(id); if (old >= 0) skyAge.splice(old, 1); skyAge.push(id);
  if (!skyCache[id]) skyCache[id] = loadImage('assets/sky/' + id + '.jpg').then((i) => { const t = texImage(i, { mips: false, wrapS: gl.REPEAT }); i.close(); return t; }).catch((e) => { delete skyCache[id]; throw e; });
  while (skyAge.length > (Q.tex === 512 ? 2 : 6)) { const k = skyAge.find((q) => q !== id && (!W.look || q !== W.look.sky)); if (!k) break; skyAge.splice(skyAge.indexOf(k), 1); const p = skyCache[k]; delete skyCache[k]; if (p) p.then((t) => gl.deleteTexture(t), () => {}); }
  return skyCache[id];
}
async function setLook(id) {
  const L = LOOK[id], J = W.sky[L.sky], f = frame.data, tex = await skyImage(L.sky); if (W.id === id) return; W.id = id; W.look = L; W.skyTex = tex;
  const el = J.el * Math.PI / 180, az = L.az * Math.PI / 180, dir = [-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)], turn = (J.az - L.az) * Math.PI / 180, rot = [Math.cos(turn), Math.sin(turn)]; W.sun = dir;
  f.set([...dir, L.night], FO.sun); f.set([...L.sun, 0], FO.sunc); J.sh.forEach((c, i) => f.set([...c, 0], FO.sh + i * 4)); f.set(L.fog, FO.foga); f.set([...L.tint, L.cap], FO.fogb); f.set([rot[0], rot[1], L.amb, L.wet || 0], FO.sky);
  // куб неба с размытыми уровнями
  if (!W.env) { W.env = gl.createTexture(); bindTex(31, gl.TEXTURE_CUBE_MAP, W.env); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 8, gl.RGBA16F, 128, 128); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); W.envFb = gl.createFramebuffer(); }
  state(false, false, ''); bind2D('tSky', tex); gl.bindFramebuffer(gl.FRAMEBUFFER, W.envFb); gl.viewport(0, 0, 128, 128); use(PR.cube, { uRot: [rot[0], rot[1], L.amb, 0], uGround: L.ground });
  for (let i = 0; i < 6; i++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, W.env, 0); set(PR.cube, { uFace: i }); fullscreen(); }
  bindTex(31, gl.TEXTURE_CUBE_MAP, W.env); gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
  // высота тени гор: для каждой точки — максимум луча к солнцу, удвоением шага
  const N = 1024, w = W.info.near, hor = Math.cos(el), tan = Math.sin(el) / hor, ux = dir[0] / hor / w.size, uz = dir[2] / hor / w.size; let a = target(N, N, { fmt: gl.R16F }), b = target(N, N, { fmt: gl.R16F }), step = 7;
  into(a); bindTex(UNITS.tU, gl.TEXTURE_2D, W.texH); bind2D('tA', W.macro); use(PR.sunh0, { uW: [w.lo, w.hi - w.lo, w.size, w.n], uStep: [ux * step, uz * step, step * tan, 0] }); fullscreen(); use(PR.sunh);
  for (step = 4; step < 3000; step *= 2) { into(b); bind2D('tA', a.tex); set(PR.sunh, { uStep: [ux * step, uz * step, step * tan, 0] }); fullscreen(); [a, b] = [b, a]; }
  if (W.sunH) freeTarget(W.sunH); W.sunH = a; freeTarget(b);
  bakeKitShadows(dir);
}
function bakeKitShadows(dir) {
  const Z = Q.shadow; if (!W.shadow) { const t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY; bindTex(31, T, t); gl.texStorage3D(T, 1, gl.DEPTH_COMPONENT24, Z, Z, 4); texParams(T, {}); gl.texParameteri(T, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(T, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); W.shadow = t; W.shadowFb = gl.createFramebuffer(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, W.shadowFb); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.viewport(0, 0, Z, Z); state(true, true, '', 0); use(PR.depth);
  const r = V3.norm(V3.cross([0, 1, 0], dir)), u = V3.cross(dir, r), f = dir.map((v) => -v), V = M4.make(), P = M4.make(); W.shadowSets = SHADOW_SETS.map((set_, l) => {
    const c = [0, 0, 0], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const k of set_) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], W.kits[k].lo[i]); hi[i] = Math.max(hi[i], W.kits[k].hi[i]); }
    for (let i = 0; i < 3; i++) c[i] = (lo[i] + hi[i]) / 2; let ex = 0, ey = 0, ez = 0;
    for (let k = 0; k < 8; k++) { const q = [k & 1 ? hi[0] : lo[0], k & 2 ? hi[1] : lo[1], k & 4 ? hi[2] : lo[2]].map((v, i) => v - c[i]); ex = Math.max(ex, Math.abs(V3.dot(q, r))); ey = Math.max(ey, Math.abs(V3.dot(q, u))); ez = Math.max(ez, Math.abs(V3.dot(q, dir))); }
    M4.view(V, c, r, u, f); M4.ortho(P, ex * 1.03, ey * 1.03 + 2, -ez - 60, ez + 420); const m = M4.mul(M4.make(), P, V);
    gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, W.shadow, 0, l); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3);
    for (const k of set_) { const K = W.kits[k]; set(PR.depth, { uLo: K.lo, uSpan: K.span, uL: m }); draw(K.m, K.all); } gl.disable(gl.POLYGON_OFFSET_FILL);
    return { m, c, r: Math.hypot(ex, ey) };
  });
}
function pickShadows(cam) { // два ближайших набора построек
  const f = frame.data, L = W.shadowSets.map((s, i) => [Math.hypot(s.c[0] - cam[0], s.c[2] - cam[2]) - s.r, i]).sort((a, b) => a[0] - b[0]); f.set([L[0][0] < 900 ? L[0][1] : -1, L[1][0] < 900 ? L[1][1] : -1, 1 / Q.shadow, 0], FO.shi); f.set(W.shadowSets[L[0][1]].m, FO.shm); f.set(W.shadowSets[L[1][1]].m, FO.shm + 16);
}

/* ---------- Кадр мира ---------- */
function bindWorld() {
  const T = gl.TEXTURE_2D, A = gl.TEXTURE_2D_ARRAY; bindTex(0, T, W.texH); bindTex(1, T, W.texHf); bindTex(2, T, W.texN); bindTex(3, T, W.texNf); bindTex(4, T, W.macro); bindTex(5, T, W.macroFar); bindTex(6, A, W.landC); bindTex(7, A, W.landN); bindTex(8, A, W.kitC); bindTex(9, A, W.kitN); bindTex(10, T, W.skyTex); bindTex(11, gl.TEXTURE_CUBE_MAP, W.env); bindTex(12, T, W.sunH.tex); bindTex(13, A, W.shadow); bindTex(15, T, W.noise);
}
const TINT = new Float32Array([0.62, 0.72, 0.50, 0.66, 0.66, 0.50, 0.90, 0.86, 0.74, 0.74, 0.76, 0.66, 0.80, 0.80, 0.80, 0.86, 0.85, 0.84, 0.80, 0.80, 0.78, 1.15, 1.17, 1.2]);
const HOUSES4 = new Float32Array(HOUSE_RGB.flat()), IDENT = M4.ident(M4.make());
function drawLand(cam, mirror) {
  pickTiles(cam, mirror ? 'mirror' : 'land', mirror ? 5200 : 13000, mirror ? Q.lod * 0.5 : Q.lod); gl.bindBuffer(gl.ARRAY_BUFFER, W.tileBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tiles.subarray(0, tileN * 4));
  state(true, true, '', mirror ? -1 : 1); use(PR.land, { uRep: W.rep, uTint: TINT, uHigh: Q.tier > 0 && !mirror ? 1 : 0 }); draw(W.grid, W.grid.count, 0, tileN);
}
function drawKits(cam, mirror) {
  state(true, true, '', mirror ? -1 : 1); use(PR.kit, { uHouse: HOUSES4, uM: IDENT });
  for (const k of KITS) {
    const K = W.kits[k]; if (k === 'train' && !K.at) continue; const at = K.at || [0, 0, 0]; let bound = false;
    if (K.at) { const m = M4.ident(M4.make()); m[12] = at[0]; m[13] = at[1]; m[14] = at[2]; if (K.tilt) { m[1] = -K.tilt; } set(PR.kit, { uM: m }); }
    for (const c of K.cells) {
      const b = c.box, dx = Math.max(b[0] + at[0] - cam[0], 0, cam[0] - b[3] - at[0]), dz = Math.max(b[2] + at[2] - cam[2], 0, cam[2] - b[5] - at[2]), dy = Math.max(b[1] - Math.abs(cam[1]), 0, Math.abs(cam[1]) - b[4]), d = Math.sqrt(dx * dx + dz * dz + dy * dy);
      if (c.fine && d > (mirror ? 130 : 420) * Q.lod || d > 5200 || !boxSeen(b[0] + at[0], b[1] + at[1], b[2] + at[2], b[3] + at[0], b[4] + at[1], b[5] + at[2])) continue;
      if (!bound) { set(PR.kit, { uLo: K.lo, uSpan: K.span }); bound = true; } draw(K.m, c.count, c.first);
    }
  }
  if (W.crowd) { const K = W.kits.arena, d = Math.hypot((K.lo[0] + K.hi[0]) / 2 - cam[0], (K.lo[2] + K.hi[2]) / 2 - cam[2]); if (d < 620 && !mirror && ballSeen(-770, 40, 40, 130)) { state(true, true, '', 0); bind2D('tA', W.crowdC); bind2D('tB', W.crowdA); use(PR.crowd, { uJoy: W.joy || 0.5 }); draw(W.crowd.m, 6, 0, W.crowd.n); } }
}
const pageBins = Array.from({ length: 12 }, () => []);
function drawTrees(cam, mirror) {
  const F = W.trees, far = mirror ? 1100 : Q.treeFar, near = mirror ? 0 : Q.treeNear, cut = CAPS.samples > 1 && !mirror ? 0 : 1; for (const b of pageBins) b.length = 0;
  const cy = mirror ? -cam[1] : cam[1]; let ids = [0, 0, 0];
  for (let p = 0; p < F.pages.length; p++) {
    const P = F.pages[p], d = Math.hypot(P[0] - cam[0], P[1] - cy, P[2] - cam[2]) - P[3]; if (d > far || !ballSeen(P[0], P[1], P[2], P[3])) continue;
    pageBins[Math.min(11, Math.log2(Math.max(d, 1) / 20 + 1) * 1.7 | 0)].push(p);
    if (d < near) for (let i = 0; i < 64; i++) { const o = (p * 64 + i) * 4, w = F.data[o + 3]; if (!w) continue; const q = Math.hypot(F.data[o] - cam[0], F.data[o + 1] + 5 - cy, F.data[o + 2] - cam[2]); if (q > near || !ballSeen(F.data[o], F.data[o + 1] + 8, F.data[o + 2], 13)) continue; const s = (w | 0) & 3; if (ids[s] < 420) F.nearIds[s][ids[s]++] = p * 64 + i; }
  }
  bind2D('tA', F.tex); const fade = [near * 0.80, near, far, 0];
  if (near) { state(true, true, '', 0, !cut); bind2D('tB', W.boughC); bind2D('tC', W.boughD); use(PR.tree, { uFade: fade, uCut: cut }); for (let s = 0; s < 3; s++) if (ids[s]) { gl.bindBuffer(gl.ARRAY_BUFFER, F.nearBuf[s]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F.nearIds[s].subarray(0, ids[s])); draw(F.near[s], F.near[s].count, 0, ids[s]); } }
  let n = 0; for (const b of pageBins) for (const p of b) F.pageData[n++] = p; if (!n) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, F.pageBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, F.pageData.subarray(0, n)); bind2D('tB', W.impC); bind2D('tC', W.impD);
  state(true, true, '', 0, !cut); use(PR.imp, { uImp: F.dim, uFade: near ? fade : [0, 1, far, 0], uCut: cut }); draw(F.imp, 6, 0, n * 64); W.pagesSeen = n;
}
function drawSky(mirror) { const D = W.look.disk; state(true, false, '', 0); use(PR.sky, { uDisk: [Math.cos(D[0] * Math.PI / 180), D[1], D[2], D[3]] }); fullscreen(); }
const waterSeen = (cam) => { pickTiles(cam, 'water', 9000, 0.75); return tileN; };
function drawWater(cam, refl) {
  waterSeen(cam); if (!tileN) return; const L = W.look; gl.bindBuffer(gl.ARRAY_BUFFER, W.tileBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, tiles.subarray(0, tileN * 4));
  bind2D('tA', refl || W.noise); bind2D('tB', W.wave1); bind2D('tC', W.wave2); state(true, true, '', 0); use(PR.water, { uDeep: [...L.deep, 1], uShal: [...L.shal, 1], uCalm: [L.calm, refl ? 1 : 0] }); draw(W.grid, W.grid.count, 0, tileN);
}
