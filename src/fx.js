/* Эффекты и предметы гонки: частицы, шлейфы, кольца, монеты, сферы, препятствия, ворота, молнии, огонь, дождь.
   Твёрдое рисуется в основном проходе (drawProps), светящееся и прозрачное — поверх сведённого кадра (drawGlow). */

/* ---------- Мягкая глубина для эффектов поверх кадра ---------- */
const SOFT = DEPTH + `
float soft(vec3 p, float w) { float s = farDepth(gl_FragCoord.xy / uView.xy); return clamp((s - distance(p, uCam.xyz)) / w, 0., 1.); }
`;

/* ---------- Частицы: один буфер, одна отрисовка ----------
   Вид: 0 дым и пар (со светом), 1 сияние, 2 искра-штрих, 3 кольцо удара, 4 пламя, 5 листок, 6 конфетти, 7 брызги */
const PN = 1500;
const P_ = { n: 0, i: 0, a: Array.from({ length: PN }, () => ({ life: 0 })), data: new Float32Array(PN * 12), order: [], rng: mulberry32(4242), now: [] };
function puff(kind, p, v, o) { // o: { life, size, grow, rgb, a, drag, up, spin, delay, len }
  const q = P_.a[P_.i]; P_.i = (P_.i + 1) % PN; const r = P_.rng;
  q.kind = kind; q.x = p[0]; q.y = p[1]; q.z = p[2]; q.vx = v[0]; q.vy = v[1]; q.vz = v[2]; q.life = q.full = o.life; q.size = o.size; q.grow = o.grow || 0; q.rgb = o.rgb || [1, 1, 1]; q.al = o.a === undefined ? 1 : o.a; q.drag = o.drag || 0; q.up = o.up || 0; q.rot = r() * 6.28; q.spin = (r() - 0.5) * (o.spin === undefined ? 1 : o.spin); q.tile = (r() * 4) | 0; q.len = o.len || 0; q.delay = o.delay || 0; q.sway = o.sway || 0;
  return q;
}
const glow = (p, size, rgb, a) => { P_.now.push({ kind: 1, x: p[0], y: p[1], z: p[2], size, rgb, al: a, life: 1, full: 1, rot: 0, spin: 0, len: 0, tile: 0 }); }; // сияние на один кадр
const jit = (k) => (P_.rng() * 2 - 1) * k;
const jit3 = (k) => { const a = P_.rng() * 6.2832, z = P_.rng() * 2 - 1, s = Math.sqrt(1 - z * z) * k; return [Math.cos(a) * s, z * k, Math.sin(a) * s]; };
function stepPuffs(dt) {
  for (const q of P_.a) {
    if (q.life <= 0) continue; if (q.delay > 0) { q.delay -= dt; continue; }
    q.life -= dt; const k = Math.exp(-q.drag * dt); q.vx *= k; q.vy = q.vy * k + q.up * dt; q.vz *= k; if (q.sway) { q.vx += Math.sin(q.life * 5 + q.rot) * q.sway * dt; q.vz += Math.cos(q.life * 4 + q.rot * 2) * q.sway * dt; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.size += q.grow * dt; q.rot += q.spin * dt;
  }
}
const V_PUFF = HEAD + FRAME + `
layout(location = 4) in vec4 aP; layout(location = 5) in vec4 aC; layout(location = 6) in vec4 aA; // место и размер; цвет; ось или угол, вид
out vec3 vP; out vec2 vQ, vU; out vec4 vC; flat out int vK; out vec3 vR, vT; out float vD;
void main() {
  vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1 & 1)) * 2. - 1.; int k = int(aA.w + .01), kind = k & 7; vec3 to = uCam.xyz - aP.xyz; float d = length(to); to /= d; vec3 r = normalize(vec3(to.z, 0., -to.x)), u = cross(to, r);
  vec3 x, y; if (kind == 2 || kind == 7) { float l = length(aA.xyz); vec3 ax = l > 1e-4 ? aA.xyz / l : u; x = normalize(cross(ax, to)) * aP.w; y = ax * max(aP.w, l); }
  else if (kind == 3) { vec3 n = normalize(aA.xyz); x = normalize(cross(n, abs(n.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))) * aP.w; y = cross(n, x); }
  else if (kind >= 5) { float a = aA.x, b = aA.y; vec3 e = normalize(vec3(sin(a) * cos(b), sin(b), cos(a) * cos(b))); x = normalize(cross(e, vec3(.1, 1., .2))) * aP.w; y = cross(e, x) * .6; }
  else { float c = cos(aA.x), s = sin(aA.x); x = (r * c + u * s) * aP.w; y = (u * c - r * s) * aP.w; }
  vP = aP.xyz + x * q.x + y * q.y; vQ = q; int t = k >> 3; vU = (vec2(float(t & 1), float(t >> 1)) + clamp(q * vec2(.5, -.5) + .5, .01, .99)) * .5; vC = aC; vK = kind; vR = normalize(x); vT = normalize(y); vD = smoothstep(.5, 2.2, d); gl_Position = uVP * vec4(vP, 1.);
}`;
const F_PUFF = HEAD + FRAME + LIGHT + SOFT + `
in vec3 vP; in vec2 vQ, vU; in vec4 vC; flat in int vK; in vec3 vR, vT; in float vD; out vec4 o; uniform sampler2D tA;
void main() {
  float r = length(vQ), a = 0.; vec3 c = vC.rgb, v = normalize(uCam.xyz - vP); float glow = 1.;
  if (vK == 0) { vec4 t = texture(tA, vU); a = t.g * vC.a; vec2 n2 = t.rb * 2. - 1.; vec3 n = normalize(vR * n2.x + vT * n2.y + v * .7); float w = dot(n, uSun.xyz) * .5 + .5, b = pow(max(dot(-v, uSun.xyz), 0.), 4.); c *= uSunC.rgb * landVis(vP) * (w * w + b * .8) / PI * .9 + irr(n) * .95; glow = 0.; c = fog(c, vP); }
  else if (vK == 1) { float g = exp(-r * r * 5.) - .0067; a = max(g, 0.) * vC.a; }
  else if (vK == 2) { a = max(1. - abs(vQ.x), 0.); a *= a * smoothstep(1., .2, abs(vQ.y)) * vC.a; }
  else if (vK == 3) { float w = pow(smoothstep(.76, .95, r), 2.) * smoothstep(1., .95, r); a = (w + .03 * smoothstep(.3, .9, r) * step(r, .94)) * vC.a; }
  else if (vK == 4) { vec4 t = texture(tA, vU); float h = clamp(t.g * vC.a * 1.4, 0., 1.); c = mix(vec3(.9, .10, .01), mix(vec3(3.4, .95, .12), vec3(5., 3.1, 1.2), smoothstep(.55, 1., h)), smoothstep(.12, .6, h)) * vC.rgb; a = smoothstep(.03, .35, h) * vC.a; glow = .75; }
  else if (vK == 5) { float s = abs(vQ.y) - (1. - vQ.x * vQ.x) * .55; if (s > 0.) discard; a = vC.a; c *= uSunC.rgb * landVis(vP) * .16 + irr(vec3(0., 1., 0.)) * .9; glow = 0.; c = fog(c, vP); }
  else if (vK == 6) { a = vC.a; c *= uSunC.rgb * .10 + irr(vec3(0., 1., 0.)) + .25; glow = 0.; }
  else { a = max(1. - r, 0.); a *= vC.a; c *= uSunC.rgb * landVis(vP) * .28 + irr(vec3(0., 1., 0.)) * 1.2; glow = .35; c = fog(c, vP); }
  a *= soft(vP, vK == 0 || vK == 4 ? 1.6 : .35) * vD; if (a < .003) discard; o = vec4(c * a, a * (1. - glow));
}`;
function drawPuffs(cam) {
  const L = P_.order; L.length = 0; for (const q of P_.a) if (q.life > 0 && q.delay <= 0) { const dx = q.x - cam[0], dy = q.y - cam[1], dz = q.z - cam[2]; q.dd = dx * dx + dy * dy + dz * dz; if (q.dd < 9e5 && ballSeen(q.x, q.y, q.z, q.size + q.len)) L.push(q); }
  for (const q of P_.now) { q.dd = (q.x - cam[0]) ** 2 + (q.y - cam[1]) ** 2 + (q.z - cam[2]) ** 2; if (ballSeen(q.x, q.y, q.z, q.size)) L.push(q); } P_.now.length = 0; if (L.length > PN) L.length = PN;
  if (!L.length) return; L.sort((a, b) => b.dd - a.dd); const D = P_.data; let o = 0;
  for (const q of L) {
    const f = q.life / q.full, fade = q.kind === 0 || q.kind === 7 ? Math.min(1, (1 - f) * 7) * Math.min(1, f * 1.7) : q.kind === 3 ? f : Math.min(1, f * 2.4);
    D[o] = q.x; D[o + 1] = q.y; D[o + 2] = q.z; D[o + 3] = q.size; D[o + 4] = q.rgb[0]; D[o + 5] = q.rgb[1]; D[o + 6] = q.rgb[2]; D[o + 7] = q.al * fade;
    if (q.kind === 2 || q.kind === 7) { D[o + 8] = q.vx * q.len; D[o + 9] = q.vy * q.len; D[o + 10] = q.vz * q.len; } else if (q.kind === 3) { D[o + 8] = q.ax || 0; D[o + 9] = q.ay === undefined ? 1 : q.ay; D[o + 10] = q.az || 0; } else { D[o + 8] = q.rot; D[o + 9] = q.rot * 1.7 + q.life * q.spin * 2; D[o + 10] = 0; }
    D[o + 11] = q.kind + 8 * q.tile; o += 12;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, FX.puffBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.subarray(0, o)); state(false, false, 'a', 0); bind2D('tA', FX.puffTex); use(PR.puff); draw(FX.puffVao, 6, 0, L.length);
}

/* ---------- Ленты: шлейфы метел, нить пути, молнии ---------- */
const RIB_MAX = 5200; // вершин за кадр
const RIB = { d: new Float32Array(RIB_MAX * 10), n: 0, i: new Uint16Array(RIB_MAX * 3), k: 0 };
/* pts: [[x, y, z, ширина, яркость]], rgb; mode: 0 шёлк, 1 молния, 2 нить */
function ribbon(cam, pts, rgb, mode, shift) {
  if (pts.length < 2 || RIB.n + pts.length * 2 > RIB_MAX) return; const D = RIB.d, base = RIB.n, m = pts.length;
  for (let i = 0; i < m; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2], ex = cam[0] - p[0], ey = cam[1] - p[1], ez = cam[2] - p[2]; let sx = ty * ez - tz * ey, sy = tz * ex - tx * ez, sz = tx * ey - ty * ex; const l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
    for (let s = -1; s <= 1; s += 2) { const o = RIB.n * 10, w = p[3] * s; D[o] = p[0] + sx * w; D[o + 1] = p[1] + sy * w; D[o + 2] = p[2] + sz * w; D[o + 3] = i / (m - 1); D[o + 4] = s; D[o + 5] = rgb[0]; D[o + 6] = rgb[1]; D[o + 7] = rgb[2]; D[o + 8] = p[4]; D[o + 9] = mode + (shift || 0); RIB.n++; }
    if (i) { const q = base + i * 2; RIB.i[RIB.k++] = q - 2; RIB.i[RIB.k++] = q - 1; RIB.i[RIB.k++] = q; RIB.i[RIB.k++] = q - 1; RIB.i[RIB.k++] = q + 1; RIB.i[RIB.k++] = q; }
  }
}
const V_RIB = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec2 aU; layout(location = 2) in vec4 aC; layout(location = 3) in float aM; out vec3 vP; out vec2 vU; out vec4 vC; flat out float vM; void main() { vP = aP; vU = aU; vC = aC; vM = aM; gl_Position = uVP * vec4(aP, 1.); }`;
const F_RIB = HEAD + FRAME + LIGHT + SOFT + `
in vec3 vP; in vec2 vU; in vec4 vC; flat in float vM; out vec4 o; uniform sampler2D tNoise;
void main() {
  float e = 1. - abs(vU.y), k = floor(vM), ph = fract(vM) * 7., a; vec3 c = vC.rgb; float d = distance(vP, uCam.xyz), near = smoothstep(2.4, 13., d);
  if (k < .5) { float n = texture(tNoise, vec2(vU.x * 1.4 - uCam.w * .9 + ph, vU.y * .22 + ph)).g, m = texture(tNoise, vec2(vU.x * 3.1 - uCam.w * 1.7, vU.y * .5 + ph * 2.)).r; a = pow(e, .8) * smoothstep(.22, .85, n * .7 + m * .5 + e * .25) * .85 + pow(e, 7.) * .55; }
  else if (k < 1.5) { a = pow(e, 9.) * 3. + pow(e, 2.) * .22; c = mix(c, vec3(1.), pow(e, 14.)); }
  else { float n = texture(tNoise, vec2(vU.x * 5. - uCam.w * .35, .3 + vU.y * .1)).g; a = (pow(e, 3.) * .5 + pow(e, 16.) * .9) * (.25 + 1.1 * n * n); near = smoothstep(5., 22., d); }
  a *= vC.a * near * soft(vP, .6); o = vec4(c * a * (1. - fogAmount(vP) * .85), 0.);
}`;
function flushRibbons() {
  if (!RIB.k) return; gl.bindBuffer(gl.ARRAY_BUFFER, FX.ribBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, RIB.d.subarray(0, RIB.n * 10)); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, FX.ribIdx); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, RIB.i.subarray(0, RIB.k));
  state(false, false, 'a', 0); use(PR.rib); draw(FX.ribVao, RIB.k, 0); RIB.n = RIB.k = 0;
}
/* Ломаная молния от a к b с ветками; каждые 40 мс — новая форма */
function zap(cam, a, b, w, rgb, al, seed, forks) {
  const rng = mulberry32((seed * 7919) >>> 0), L = V3.len(V3.sub(b, a)), n = Math.max(6, Math.min(26, L / 1.3 | 0)), pts = [], sw = L * 0.045; let ox = 0, oy = 0, oz = 0;
  for (let i = 0; i <= n; i++) { const t = i / n, k = Math.sin(t * Math.PI); ox += (rng() - 0.5) * sw * 1.6; oy += (rng() - 0.5) * sw * 0.8; oz += (rng() - 0.5) * sw * 1.6; pts.push([a[0] + (b[0] - a[0]) * t + ox * k, a[1] + (b[1] - a[1]) * t + oy * k, a[2] + (b[2] - a[2]) * t + oz * k, w * (1 - t * 0.35), al]); }
  ribbon(cam, pts, rgb, 1); for (let f = 0; f < (forks || 0); f++) { const i = 1 + (rng() * (n - 2) | 0), p = pts[i], l = L * (0.12 + 0.2 * rng()), d = V3.norm(V3.add(V3.norm(V3.sub(b, a)), [(rng() - 0.5) * 2, (rng() - 0.5), (rng() - 0.5) * 2])); zap(cam, p.slice(0, 3), V3.add(p.slice(0, 3), d, l), w * 0.45, rgb, al * 0.6, seed * 3 + f + 1, 0); }
}

/* ---------- Воздух: дождь, пыльца, снег, светлячки — коробка вокруг камеры, без буферов ---------- */
const V_AIR = HEAD + FRAME + `
uniform vec4 uBox, uVel, uKind; uniform vec4 uCol; // стороны и размер; скорость и выдержка; x — вид, y — всего, z — мерцание, w — дрейф
out vec2 vQ; out vec4 vC; out vec3 vP;
void main() {
  float id = float(gl_InstanceID); vec3 h = fract(sin(vec3(id * 12.9898, id * 78.233, id * 37.719) + 1.7) * 43758.5453), g = fract(h.yzx * 17.31 + h.zxy * 3.7); float t = uCam.w;
  vec3 dr = vec3(sin(t * (.6 + g.x) + id), sin(t * (.5 + g.y) + id * 1.7), cos(t * (.7 + g.z) + id * 2.3)) * uKind.w, w = h * uBox.xyz + uVel.xyz * (.8 + .4 * g.x) * t + dr; vec3 p = uCam.xyz + mod(w - uCam.xyz, uBox.xyz) - uBox.xyz * .5; float s = uBox.w * (.5 + g.y);
  vec3 to = uCam.xyz - p; float d = length(to); to /= d; vec3 rel = uVel.xyz - uFly.xyz; vec3 ax = rel * uVel.w; float l = length(ax); vec3 y = l > s ? ax : cross(to, normalize(vec3(to.z, 0., -to.x))) * s, x = normalize(cross(y, to)) * s; vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1 & 1)) * 2. - 1.;
  vP = p + x * q.x + y * .5 * q.y; vQ = q; float b = max(uBox.x, uBox.z) * .5, fd = smoothstep(b, b * .55, d) * smoothstep(.6, 2.5, d); float tw = mix(1., pow(.5 + .5 * sin(t * (2. + 3. * g.z) + id * 5.), 3.), uKind.z); vC = vec4(uCol.rgb, uCol.a * fd * tw * (l > s ? min(1., s * 14. / l + .25) : 1.)); if (p.y < .1 || id >= uKind.y) { gl_Position = vec4(2., 2., 2., 1.); return; } gl_Position = uVP * vec4(vP, 1.);
}`.replace('uniform vec4 uCol;', 'uniform vec4 uCol; uniform vec3 uFly;');
const F_AIR = HEAD + FRAME + LIGHT + SOFT + `
in vec2 vQ; in vec4 vC; in vec3 vP; out vec4 o; uniform vec4 uKind;
void main() { float r = length(vQ), a = uKind.x < .5 ? pow(max(1. - abs(vQ.x), 0.), 1.5) * smoothstep(1., .3, abs(vQ.y)) : exp(-r * r * 4.) - .018; a = max(a, 0.) * vC.a * soft(vP, .5); if (a < .003) discard; vec3 c = vC.rgb; if (uKind.x < .5) c *= irr(vec3(0., 1., 0.)) * 1.3 + uSunC.w * .6; o = vec4(c * a, uKind.x < .5 ? a * .25 : 0.); }`;
/* Воздух каждой гонки: [вид 0 штрих/1 точка, сколько, коробка x, y, z, размер, скорость x, y, z, выдержка, цвет, сила, мерцание, дрейф] */
const AIR = {
  r1: [1, 260, 44, 26, 44, 0.030, 1.2, 0.2, 0.6, 0.010, [5.5, 3.2, 1.2], 0.8, 0.7, 0.8],
  r2: [1, 300, 40, 22, 40, 0.034, 0.5, 0.1, 0.4, 0.008, [1.6, 2.0, 1.1], 0.8, 0.9, 1.6],
  r3: [1, 240, 44, 26, 44, 0.028, 2.4, 0.1, 0.8, 0.010, [3.6, 3.0, 1.8], 0.7, 0.6, 0.9],
  r4: [1, 340, 42, 26, 42, 0.036, 0.4, 0.3, 0.3, 0.008, [1.5, 0.95, 0.35], 0.9, 0.9, 1.4],
  r5: [0, 1100, 30, 22, 30, 0.013, 6, -30, 3, 0.022, [1.5, 1.7, 1.9], 0.85, 0, 0],
  r6: [1, 420, 40, 26, 40, 0.026, 3, -1.4, 1, 0.012, [3.4, 2.8, 2.9], 0.75, 0.6, 0.7],
};
function drawAir(id, vel, more) {
  const A = AIR[id], n = A[1] * (Q.tier > 0 ? 1 : 0.55) | 0; state(false, false, 'a', 0); use(PR.air, { uBox: [A[2], A[3], A[4], A[5]], uVel: [A[6], A[7], A[8], A[9] * (more || 1)], uFly: vel, uKind: [A[0], n, A[12], A[13]], uCol: [...A[10], A[11]] }); draw(FX.quad, 6, 0, n);
}

/* ---------- Твёрдые предметы ----------
   Байты вершины: материал, оттенок, затенение, свечение. Материалы: 0 тёсаный камень, 1 кора, 2 золото, 3 доски, 4 канат, 5 скала, 6 дёрн, 7 огонь, 8 кожа кракена, 9 железо, 10 монета, 11 ткань дома, 12 свеча */
const V_PROP = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aU; layout(location = 3) in vec4 aC; uniform mat4 uM; uniform vec4 uBend; // изгиб: сила, фаза, высота, ткань
out vec3 vP, vN, vL; out vec2 vU; out vec4 vC;
void main() { vec3 p = aP, n = aN; if (uBend.x > 0.) { float h = clamp(p.y / uBend.z, 0., 1.), a = uBend.y; p.x += uBend.x * h * h * sin(a + h * 3.2) ; p.z += uBend.x * h * h * cos(a * .8 + h * 2.6); } if (aC.x > 10.5 && aC.x < 11.5) { float s = aC.w / 255.; p.z += (sin(uCam.w * 3.1 + p.y * .9 + p.x * .5) * .5 + sin(uCam.w * 5.3 + p.y * 1.7) * .2) * s; n = normalize(n + vec3(0., cos(uCam.w * 3.1 + p.y * .9 + p.x * .5) * .35 * s, 0.)); }
  vec4 P = uM * vec4(p, 1.); vP = P.xyz; vL = aP; vN = normalize(mat3(uM) * n); vU = aU; vC = aC; gl_Position = uVP * P; }`;
const F_PROP = HEAD + FRAME + LIGHT + KIT_SURF + `
in vec3 vP, vN, vL; in vec2 vU; in vec4 vC; out vec4 o; uniform sampler2D tNoise, tA, tB, tC; uniform sampler2DArray tLandC, tLandN; uniform vec4 uMagic, uTone; // цвет и сила магии; оттенок и прозрачность
float coinH(vec2 q) { float r = length(q), a = atan(q.y, q.x); return smoothstep(.20, .70, sin(a * 5. + log(max(r, .02)) * 5.5) * .5 + .5) * smoothstep(.80, .70, r) * smoothstep(.06, .18, r) * .5 + smoothstep(.79, .85, r) * .6; }
vec4 tri(sampler2DArray s, float l, vec3 p, vec3 n, float r) { vec3 w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; return texture(s, vec3(p.zy * r, l)) * w.x + texture(s, vec3(p.xz * r, l)) * w.y + texture(s, vec3(p.xy * r, l)) * w.z; }
void main() {
  clipAll(vP); if (uTone.a < .999 && hash1(gl_FragCoord.xy) > uTone.a) discard; int m = int(vC.x + .5); vec3 n = normalize(vN), v = normalize(uCam.xyz - vP), c = vec3(.3), f0 = vec3(.04), em = vec3(0.); float rough = .8, metal = 0., ao = vC.z / 255.; if (dot(n, v) < 0. && (m == 11 || m == 6)) n = -n;
  if (m == 0 || m == 1 || m == 3) { float l = m == 0 ? 0. : m == 1 ? 8. : 7.; vec3 t = vec3(vU, l); c = texture(tKitC, t).rgb; vec3 q = texture(tKitN, t).rgb; rough = clamp(q.z, .3, 1.); n = normalize(frameUV(vP, n, vU) * vec3((q.xy * 2. - 1.) * 1.2, 1.)); float s = texture(tNoise, vU * .11).g, g = smoothstep(.45, .75, s + n.y * .35) * vC.y / 255.; c = mix(c * (.7 + .5 * s), vec3(.055, .085, .025) * (.6 + s), g); }
  else if (m == 2) { c = mix(vec3(.95, .60, .22), vec3(.72, .74, .80), vC.y / 255.) * (.75 + .25 * texture(tNoise, vL.xy * .9 + vL.z).g); f0 = c; metal = 1.; rough = .24 + .2 * texture(tNoise, vL.zy * 1.3).r; em = uMagic.rgb * uMagic.a * (vC.w / 255.); }
  else if (m == 4) { float s = sin(vU.x * 6.283 * 2. + vU.y * 40.); c = vec3(.21, .15, .09) * (.7 + .3 * s); rough = .95; }
  else if (m == 5 || m == 14) { float z = m == 5 ? .075 : .21, h = m == 5 ? .85 : .30 + .75 * texture(tNoise, vL.xy * .7 + vL.z * .4).g; vec4 k = tri(tLandC, 4., vP, n, z), q = tri(tLandN, 4., vP, n, z); c = k.rgb * h * (1. + vC.w / 255. * vec3(.38, .25, .10)); if (m == 14) c *= .66 + .50 * smoothstep(.28, .66, texture(tNoise, vec2(dot(vL.xz, vec2(.47, .31)), vL.y * .045)).g); n = normalize(n + (q.rgb - .5) * vec3(1., 1., 0.) * (m == 5 ? 1.1 : 1.9)); rough = .85; float g = smoothstep(.62, .86, n.y + texture(tNoise, vP.xz * .09).g * .25) * vC.y / 255.; if (m == 14) g *= smoothstep(.34, .60, texture(tNoise, vP.xz * .19 + 3.3).r + .10); c = mix(c, vec3(.060, .085, .028) * (.55 + .9 * texture(tNoise, vP.xz * .9).g), g); }
  else if (m == 6) { c = texture(tLandC, vec3(vP.xz * .2, 0.)).rgb * vec3(.55, .75, .35); }
  else if (m == 7) { float f = .8 + .2 * sin(uCam.w * 11. + vL.x * 7. + vL.z * 5.); em = mix(vec3(6., 2.2, .5), uMagic.rgb * 6., vC.y / 255.) * f * (.5 + .5 * abs(dot(n, v))); c = vec3(0.); }
  else if (m == 8) { float s = texture(tNoise, vU * vec2(1.3, .22)).g, k = texture(tNoise, vU * vec2(5., 1.1)).r; c = mix(vec3(.055, .020, .030), vec3(.16, .055, .050), s) * (.7 + .6 * k); c = mix(c, vec3(.42, .30, .24), vC.y / 255.); rough = .20 + .2 * k; f0 = vec3(.05); n = normalize(n + (texture(tNoise, vU * vec2(3., .7)).rgb - .4) * .35); em = uMagic.rgb * uMagic.a * pow(edgeOn(n, v), 3.); }
  else if (m == 9) { c = vec3(.055, .052, .05); metal = .8; f0 = vec3(.32); rough = .42; }
  else if (m == 10) { vec2 q = vU; float H = coinH(q); vec2 g = vec2(coinH(q + vec2(.012, 0.)) - H, coinH(q + vec2(0., .012)) - H) / .012; mat3 T = frameUV(vP, n, q); n = normalize(n - (T[0] * g.x + T[1] * g.y) * .11); c = mix(vec3(.85, .48, .13), vec3(1., .70, .28), H); f0 = c; metal = 1.; rough = .26; em = vec3(1., .55, .15) * .16; }
  else if (m == 11) { vec3 h = uHouse[int(vC.y + .5) & 3]; float w = texture(tKitC, vec3(vU * 3., 9.)).r; c = h * (.5 + .8 * w); float tr = step(.92, abs(vU.x * 2. - 1.)); c = mix(c, vec3(.75, .5, .16), tr * .8); rough = .85; }
  else if (m == 13) { vec4 d = texture(tC, vU); if (d.g < .42) discard; vec2 q = d.rb * 2. - 1.; mat3 T = frameUV(vP, dot(n, v) < 0. ? -n : n, vec2(vU.x, -vU.y)); n = normalize(T * vec3(q, 1.1) + vec3(0., .35, 0.)); c = pow(texture(tB, vU).rgb, vec3(2.2)) * vec3(.42, .46, .40); rough = .85; }
  else { c = vec3(.78, .70, .55); em = vec3(1., .5, .18) * smoothstep(.35, 1., vU.y) * .9; rough = .5; }
  c *= uTone.rgb; float wet = uSky.w * .7; c *= 1. - .4 * wet * (1. - metal); rough = mix(rough, rough * .45, wet); float vis = min(landVis(vP + vec3(0., 1.5, 0.)), kitVis(vP, normalize(vN)));
  o = vec4(fog(lit(c, n, vP, rough, mix(f0, c, metal), metal, vis, ao), vP) + em * (1. - fogAmount(vP) * .7), 1.);
}`;

/* ---------- Свечение поверх кадра: сферы, щит, призрак, смерч, занавес ворот ---------- */
const V_VEIL = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aU; uniform mat4 uM; uniform vec4 uBend; uniform float uType; out vec3 vP, vN, vL; out vec2 vU;
void main() { vec3 p = aP; if (uType > 1.5 && uType < 2.5) { float h = clamp(-p.y, 0., 2.6); p.x += sin(uCam.w * 4. + p.y * 2.3) * .22 * h; p.z += cos(uCam.w * 3.1 + p.y * 1.9) * .18 * h; } if (uType > 2.5 && uType < 3.5) { float h = p.y / uBend.z; p.x += sin(uCam.w * 1.3 + h * 5.) * uBend.x * h; p.z += cos(uCam.w * 1.1 + h * 4.) * uBend.x * h; } vec4 P = uM * vec4(p, 1.); vP = P.xyz; vL = p; vN = normalize(mat3(uM) * aN); vU = aU; gl_Position = uVP * P; }`;
const F_VEIL = HEAD + FRAME + LIGHT + SOFT + `
in vec3 vP, vN, vL; in vec2 vU; out vec4 o; uniform float uType; uniform vec4 uMagic, uK; uniform sampler2D tNoise, tA;
float hex(vec2 p) { p *= vec2(1., 1.1547); p.y += .5 * mod(floor(p.x), 2.); p = abs(fract(p) - .5); return abs(max(p.x * 1.5 + p.y, p.y * 2.) - 1.); }
void main() {
  vec3 v = normalize(uCam.xyz - vP), n = normalize(vN), c = uMagic.rgb; float f = clamp(1. - abs(dot(n, v)), 0., 1.), a = 0., op = 0., t = uCam.w;
  if (uType < .5) { vec4 q = texture(tA, vU); a = q.a * uMagic.a; c = pow(q.rgb, vec3(2.2)) * uK.x; op = 1.; } // картинка-спрайт в мире
  else if (uType < 1.5) { float h = hex(vec2(atan(n.x, n.z) * 3.2, n.y * 4.)), w = texture(tNoise, vec2(atan(n.x, n.z) * .3, n.y * .4 - t * .15)).g; a = (pow(f, 2.2) * 1.3 + smoothstep(.12, .02, h) * (.10 + .5 * f) + w * w * .22) * uMagic.a; float hit = smoothstep(.25, .0, abs(uK.x - n.z * .5 - .5)) * step(.001, uK.x); a += hit * 1.5; }
  else if (uType < 2.5) { float w = texture(tNoise, vec2(vU.x * 1.2, vU.y * .8 - t * .25)).g, low = smoothstep(-2.6, -.3, vL.y); vec2 e = vec2(abs(vL.x) - .30, vL.y - .32); float eye = smoothstep(.16, .06, length(e * vec2(1., .75))) * step(0., vL.z), mo = smoothstep(.17, .07, length(vec2(vL.x, vL.y + .22) * vec2(1.2, .7))) * step(0., vL.z); a = (pow(f, 1.6) * .9 + .16 + w * .25) * low; c *= 1. + f; a *= 1. - .85 * max(eye, mo); op = .35 + .5 * max(eye, mo); a *= uMagic.a; if (max(eye, mo) > .3) c = mix(c, vec3(.0, .02, .05), .85); }
  else if (uType < 3.5) { float w = texture(tNoise, vec2(vU.x * 2. + t * .8, vU.y * 1.6 - t * .55 + vU.x)).g, w2 = texture(tNoise, vec2(vU.x * 3. + t * 1.5, vU.y * 4. - t * 1.1)).r, b = clamp(1.15 - f * 1.15, 0., 1.); a = b * smoothstep(.20, .75, w * .75 + w2 * .45) * uMagic.a; float foot = smoothstep(.12, 0., vU.y); a = max(a, foot * b * w2 * 1.3) * smoothstep(1., .86, vU.y); c = (irr(n) * 1.15 + uSunC.rgb * .12 + uSunC.w * .5) * mix(vec3(.55, .62, .66), vec3(1.), foot); op = 1.; c = fog(c, vP); }
  else { float w = texture(tNoise, vec2(vU.x * 3.1 + t * .013, vU.y * .05 - t * .02)).g, w2 = texture(tNoise, vec2(vU.x * 7.3 - t * .02, vU.y * .11 - t * .09)).r; a = (pow(clamp(w * .75 + w2 * .55, 0., 1.), 3.) * .85 + .05) * smoothstep(0., .25, vU.y) * smoothstep(1., .55, vU.y) * smoothstep(0., .10, vU.x) * smoothstep(1., .90, vU.x) * uMagic.a; }
  a *= soft(vP, uType > 2.5 ? 2.5 : .3) * smoothstep(.6, 2.6, distance(vP, uCam.xyz)); if (a < .003) discard; o = vec4(c * a * (op > .99 ? 1. : 1. - fogAmount(vP) * .8), a * op);
}`;

/* ---------- Меши предметов ---------- */
const FX = { m: {}, trails: [] };
const lathe = (m, prof, seg, c, uvR, uvY) => m.grid(seg, prof.length - 1, (u, v) => { const [r, y] = prof[Math.round(v * (prof.length - 1))], a = u * 6.2832, k = Math.round(v * (prof.length - 1)), p0 = prof[Math.max(0, k - 1)], p1 = prof[Math.min(prof.length - 1, k + 1)], dr = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dr, dy) || 1; return [[Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * dy / l, -dr / l, Math.sin(a) * dy / l], [u * (uvR || 2), y * (uvY || 0.25)], typeof c === 'function' ? c(u, v) : c]; });
function boxTo(m, a, b, c, uv) { // коробка от a до b
  const F = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]]; for (const [ax, u, v, s] of F) { const o = m.count; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; n[ax] = s; p[ax] = s > 0 ? b[ax] : a[ax]; p[u] = i ? b[u] : a[u]; p[v] = j ? b[v] : a[v]; m.vert(p, n, [p[u] * (uv || 0.4), p[v] * (uv || 0.4)], c); } m.tri(o, o + 1, o + 2); m.tri(o, o + 2, o + 3); }
}
function ringMesh() { // кольцо: три переплетённых стебля и листья — золото
  const m = new Mesher(), R = CFG.ringR; for (let k = 0; k < 3; k++) { const path = []; for (let i = 0; i <= 96; i++) { const a = i / 96 * 6.2832, b = a * 9 + k * 2.0944, r = R + 0.15 * Math.cos(b); path.push([Math.cos(a) * r, Math.sin(a) * r, 0.15 * Math.sin(b)]); } tube(m, path, () => 0.075, 6, [2, 0, 235, 90 + 60 * k], (i) => i * 0.2); }
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832 + 0.1, s = i % 2 ? 1 : -1, c = Math.cos(a), q = Math.sin(a), T = [-q, c, 0], N = [c, q, 0], o = m.count, B = [c * (R + 0.1), q * (R + 0.1), 0]; const P = (t, w, h) => V3.add(V3.add(V3.add(B, T, t), N, w), [0, 0, 1], h * s); [[0, 0, 0], [0.25, 0.20, 0.10], [0.62, 0.34, 0.03], [0.30, 0.02, 0.12]].forEach((e) => m.vert(P(...e), V3.norm([c * 0.4, q * 0.4, s]), [0, 0], [2, 0, 255, 160])); m.tri(o, o + 1, o + 2); m.tri(o, o + 2, o + 3); }
  return m.build();
}
function coinMesh() {
  const m = new Mesher(), R = 0.66, h = 0.075, S_ = 26; for (const s of [1, -1]) { const o = m.vert([0, 0, h * s], [0, 0, s], [0, 0], [10, 0, 255, 0]); for (let i = 0; i <= S_; i++) { const a = i / S_ * 6.2832, c = Math.cos(a), q = Math.sin(a); m.vert([c * R, q * R, h * s], [0, 0, s], [c, q], [10, 0, 255, 0]); } for (let i = 0; i < S_; i++) m.tri(o, o + 1 + i, o + 2 + i); }
  const o = m.count; for (let i = 0; i <= S_; i++) { const a = i / S_ * 6.2832, c = Math.cos(a), q = Math.sin(a); for (const s of [1, -1]) m.vert([c * R, q * R, h * s], [c, q, 0], [0, 0], [2, 0, 255, 25]); } for (let i = 0; i < S_; i++) { const q = o + i * 2; m.tri(q, q + 2, q + 1); m.tri(q + 1, q + 2, q + 3); } return m.build();
}
const COL_H = 40; // высота колонны в её радиусах; верх в нуле
function columnMesh(seed, whole, lo) { // руина: барабаны с каннелюрами и сколами; whole — с капителью, иначе обломана
  const m = new Mesher(), rng = mulberry32(seed), S = Math.sin, C = Math.cos, F = 18, N = lo ? 24 : F * 4, drums = []; let t = 0;
  while (t < COL_H) { const h = (1.5 + rng() * 1.5) * (1 + t * 0.03); drums.push({ t, h, x: (rng() - 0.5) * 0.07, z: (rng() - 0.5) * 0.07, rot: rng() * 0.09, tone: 30 + rng() * 120, chips: Array.from({ length: 5 }, () => [rng() * 6.28, rng() < 0.5 ? 0 : 1, 0.10 + rng() * 0.26, 0.10 + rng() * 0.22, 0.12 + rng() * 0.30]) }); t += h; }
  const rad = (a, y, d) => { const f = lo ? 0.5 : Math.abs(S((a + d.rot) * F / 2)), wear = 0.55 + 0.45 * S(a * 2 + y * 0.4 + seed); let r = (0.90 + 0.12 * Math.min(1, y / 18)) - 0.115 * Math.pow(f, 0.8) * (0.55 + 0.45 * wear) + 0.012 * S(a * 5 + y * 1.3); for (const [ca, end, w, h, dp] of d.chips) { const e = Math.atan2(S(a - ca), C(a - ca)) / w, v = (y - (end ? d.t + d.h : d.t)) / h; r -= dp * 0.7 * Math.exp(-e * e - v * v); } return r; };
  const cut = (a) => whole ? 0 : 0.35 + 0.95 * (0.5 + 0.5 * S(a + seed)) + 0.28 * S(a * 3 + seed * 2) + 0.16 * S(a * 7 + seed), rows = []; for (const d of drums) { rows.push([d, d.t, 0.945, 80], [d, d.t + 0.05, 1, 205]); const n = lo ? 1 : 3; for (let i = 1; i <= n; i++) rows.push([d, d.t + d.h * i / (n + 1), 1, 230]); rows.push([d, d.t + d.h - 0.05, 1, 205], [d, d.t + d.h - 0.001, 0.945, 80]); }
  const base = m.count; for (const [d, y, k, ao] of rows) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, r = rad(a % 6.2832, y, d) * k, yy = Math.max(y, cut(a) + 0.02 * y); const fl = lo ? 0.6 : Math.abs(S((a + d.rot) * F / 2)); m.vert([C(a) * r + d.x, -yy, S(a) * r + d.z], [0, 1, 0], [i / N * 3, y], [14, 200, ao * (1.06 - 0.42 * fl), d.tone]); }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < N; i++) { const q = base + j * (N + 1) + i; m.tri(q, q + 1, q + N + 1); m.tri(q + 1, q + N + 2, q + N + 1); } m.smooth(base);
  const d0 = drums[0];
  if (!whole) { const g = m.count; m.grid(N, 6, (u, v) => { const a = u * 6.2832, r = rad(a % 6.2832, 1.2, d0) * v * 0.99; return [[C(a) * r + d0.x, -(cut(a) * v + 1.05 * (1 - v)) + 0.10 * S(a * 5 + v * 9) * v * (1 - v) * 4, S(a) * r + d0.z], null, [u, v], [14, 255, 215, 60]]; }); m.smooth(g); for (let i = 0; i < 3; i++) { const a = i * 2.1 + seed; sprout(m, rng, C(a) * 0.45, -0.95, S(a) * 0.45, 0.7 + rng() * 0.8, null, lo); } }
  else { // капитель: шейка, два ряда листьев, плита
    const g = m.count, L = 8; m.grid(N, lo ? 8 : 18, (u, w) => { const v = 1 - w, a = u * 6.2832, e = v * 1.55, row = v < 0.5 ? 0 : 1, q = (v * 2) % 1, leaf = Math.pow(Math.abs(C((a + row * 0.3927) * L / 2)), 0.7), r = 0.86 + 0.34 * v * v + (0.07 + 0.20 * q * q) * leaf * (v < 0.97 ? 1 : 0); return [[C(a) * r + d0.x, e, S(a) * r + d0.z], null, [u * 3, v], [14, 40, 120 + 130 * leaf * q, 190]]; }); m.smooth(g);
    const q = m.count, w = 1.42; slab(m, rng, w, 1.50, 1.80, 110); slab(m, rng, w * 0.90, 1.76, 1.99, 80); for (let k = q; k < m.count; k++) { m.p[k * 3] += d0.x; m.p[k * 3 + 2] += d0.z; } for (let i = 0; i < 2; i++) sprout(m, rng, -0.6 + i * 1.1, 1.95, 0.4 - i * 0.7, 0.55 + rng() * 0.6, null, lo); }
  return m.build();
}
function slab(m, rng, w, y0, y1, tone) { // каменная плита: квадрат со сбитыми углами и щербатой кромкой
  const S = Math.sin, C = Math.cos, ph = rng() * 9, N = 48, chips = Array.from({ length: 7 }, () => [rng() * 6.28, 0.05 + rng() * 0.16, 0.06 + rng() * 0.16]), rad = (a, top) => { let r = w / Math.pow(C(a) ** 10 + S(a) ** 10, 0.1) * (1 + 0.012 * S(a * 9 + ph) + 0.010 * S(a * 23 + ph * 3)); for (const [ca, cw, d] of chips) { const e = Math.atan2(S(a - ca), C(a - ca)) / cw; r -= d * w * Math.exp(-e * e) * (top ? 1 : 0.35); } return r; };
  const o = m.count, H = y1 - y0, L = [[0, 1, 1], [0.05, 1.025, 1], [0.12, 1.03, 1], [0.6, 1.02, 0], [1, 1.02, 0]]; m.grid(N, L.length - 1, (u, v) => { const [f, k, t] = L[Math.round(v * (L.length - 1))], a = u * 6.2832, r = rad(a % 6.2832, t) * k; return [[C(a) * r, y1 - f * H, S(a) * r], null, [u, v], [14, 60, 225 - 70 * f, tone]]; }); m.smooth(o);
  const g = m.count; m.grid(N, 5, (u, v) => { const a = u * 6.2832, r = rad(a % 6.2832, 1) * v; return [[C(a) * r, y1 + 0.03 * S(a * 3 + v * 7 + ph) * v * (1 - v) * 4 + 0.02 * (1 - v), S(a) * r], null, [u, v], [14, 255, 225, tone]]; }); m.smooth(g);
}
function plinthMesh() { // у воды: ступени цоколя, упавшие барабаны и глыбы
  const m = new Mesher(), rng = mulberry32(41), S = Math.sin, C = Math.cos, turn = (from, a, x, z, y, tilt) => { for (let k = from; k < m.count; k++) { const i = k * 3; let px = m.p[i], py = m.p[i + 1], pz = m.p[i + 2], nx = m.n[i], ny = m.n[i + 1], nz = m.n[i + 2]; const ct = C(tilt || 0), st = S(tilt || 0); [px, py] = [px * ct - py * st, px * st + py * ct]; [nx, ny] = [nx * ct - ny * st, nx * st + ny * ct]; const c = C(a), q = S(a); m.p[i] = px * c - pz * q + x; m.p[i + 1] = py + y; m.p[i + 2] = px * q + pz * c + z; m.n[i] = nx * c - nz * q; m.n[i + 1] = ny; m.n[i + 2] = nx * q + nz * c; } };
  let q = m.count; slab(m, rng, 1.95, -2.4, 0.34, 20); turn(q, 0.3, 0, 0, 0, 0.03); q = m.count; slab(m, rng, 1.62, 0.20, 0.72, 50); turn(q, 0.37, 0.04, -0.05, 0, 0.01); q = m.count; slab(m, rng, 1.30, 0.62, 1.04, 80); turn(q, 0.42, 0.05, 0, 0, -0.02);
  const drum = (x, z, y, a, tilt, r, L) => { const o = m.count; m.grid(48, 5, (u, v) => { const b = u * 6.2832, k = v < 0.01 || v > 0.99 ? 0.93 : 1, e = r * k * (1 - 0.08 * Math.abs(S(b * 8))); return [[(v - 0.5) * L, C(b) * e, S(b) * e], null, [u, v], [14, 210, 200, 120]]; }); m.smooth(o); for (const s of [-1, 1]) { const f = m.vert([s * L / 2, 0, 0], [s, 0, 0], [0, 0], [14, 60, 200, 120]); for (let i = 0; i <= 24; i++) { const b = i / 24 * 6.2832; m.vert([s * L / 2, C(b) * r * 0.9, S(b) * r * 0.9], [s, 0, 0], [0, 0], [14, 60, 190, 120]); } for (let i = 0; i < 24; i++) m.tri(f, f + 1 + i, f + 2 + i); } turn(o, a, x, z, y, tilt); };
  drum(2.9, 1.0, 0.25, 0.5, 0.10, 0.92, 2.2); drum(-2.3, 2.4, 0.05, 2.2, -0.16, 0.88, 1.7); drum(-1.0, -3.0, -0.15, 3.4, 0.22, 0.9, 2.6);
  for (let i = 0; i < 14; i++) { const a = rng() * 6.28, d = 2.2 + rng() * 1.9, r = 0.18 + rng() * 0.38, o = m.count, ph = rng() * 9; m.grid(8, 5, (u, w) => { const v = 1 - w, b = u * 6.2832, e = (v - 0.5) * 3.1416, n = 1 + 0.2 * S(b * 2 + ph + e * 3), c = C(e) * r * n; return [[C(a) * d + C(b) * c, S(e) * r * 0.7 * n, S(a) * d + S(b) * c], null, [u, v], [14, 210, 110 + 100 * v, 50]]; }); m.smooth(o); } return m.build();
}
function twig(m, rng, at, dir, L) { // еловая лапа: изогнутая карточка с хвоей
  const w = L * 0.42, s = V3.norm(V3.cross(dir, [0, 1, 0])), t = (rng() * 6) | 0, col = t % 2, row = t >> 1, o = m.count; for (let i = 0; i <= 2; i++) for (const e of [-1, 1]) { const f = i / 2, p = V3.add(V3.add(at, dir, L * f), s, e * w); p[1] -= 0.16 * L * f * f + 0.10 * Math.abs(e) * w; m.vert(p, V3.norm([dir[0] * 0.5, 0.9, dir[2] * 0.5]), [(col + 0.016 + 0.968 * f) / 2, (row + 0.5 + e * 0.49) / 3], [13, 0, 130 + 100 * f, 0]); } for (let i = 0; i < 2; i++) { const q = o + i * 2; m.tri(q, q + 2, q + 1); m.tri(q + 1, q + 2, q + 3); } }
function trunkMesh() { // великан-дерево: корни, наплывы, обломки сучьев, плющ и крона над коридором
  const m = new Mesher(), S_ = 26, H = 76, lean = (y) => Math.sin(y * 0.06) * 0.6 + Math.sin(y * 0.021) * 0.8; m.grid(S_, 46, (u, v) => { const a = u * 6.2832, y = v * H, root = Math.exp(-y * 0.28), thin = y < 44 ? 1 : 1 - (y - 44) / 40, r = (1 + root * (0.9 + 0.8 * Math.max(0, Math.sin(a * 5 + 0.6)) ** 2) + 0.12 * Math.sin(a * 4 + y * 0.35) + 0.09 * Math.sin(a * 9 - y * 0.7)) * thin; return [[Math.cos(a) * r + lean(y), y, Math.sin(a) * r], null, [u * 3.2, y * 0.42], [1, 170 * Math.max(0, Math.sin(a + 1.2)), 210, 0]]; }); m.smooth(0);
  const rng = mulberry32(3), limb = (y, L, r, up) => { const a = rng() * 6.28, d = [Math.cos(a), up, Math.sin(a)], path = []; for (let k = 0; k <= 6; k++) { const f = k / 6; path.push([lean(y) + d[0] * (0.6 + L * f), y + d[1] * L * f - 0.06 * L * f * f, d[2] * (0.6 + L * f)]); } tube(m, path, (k) => r * (1 - 0.8 * k / 6), 7, [1, 18, 165, 0], (k) => k * 0.5); return path; };
  for (let i = 0; i < 11; i++) limb(10 + i * 3.6 + rng() * 2, 0.9 + rng() * 1.5, 0.20 + rng() * 0.14, 0.2 + rng() * 0.4);
  const spray = (at, dir, L) => twig(m, rng, at, dir, L);
  for (let i = 0; i < 26; i++) { const y = 53 + i * 0.86 + rng(), L = (7.5 + rng() * 2.5) * (1 - i / 34), P = limb(y, L, 0.115, 0.02 + rng() * 0.12); for (let k = 1; k <= 6; k++) for (const e of [-1, 0, 1]) { const f = P[k], b = P[k - 1], d = V3.norm(V3.sub(f, b)), sd = V3.norm(V3.cross(d, [0, 1, 0])), big = (1.15 - 0.09 * k) * (e ? 1 : 0.9); spray(V3.mix(b, f, e ? 0.35 + 0.3 * (e + 1) / 2 : 1), V3.norm(V3.add(V3.add(d, sd, e * 1.25), [0, 1, 0], -0.10 - 0.10 * rng())), (2.3 + rng() * 1.4) * big); } } return m.build();
}
function logMesh() { // поваленный ствол на двух живых деревьях: перекладина во всю ширину
  const m = new Mesher(); m.grid(20, 26, (u, v) => { const a = u * 6.2832, x = (v - 0.5) * 2, r = 1 + 0.09 * Math.sin(a * 5 + x * 9) + 0.06 * Math.sin(a * 11 - x * 21); return [[x * 26, Math.cos(a) * r + 0.35 * Math.cos(x * 2.4) - 0.3, Math.sin(a) * r], null, [u * 3, x * 10], [1, 235 * Math.max(0, Math.cos(a)), 215, 0]]; }); m.smooth(0);
  const rng = mulberry32(8); for (let i = 0; i < 26; i++) { const x = (rng() * 2 - 1) * 24, L = 0.8 + rng() * 1.9, z = (rng() - 0.5) * 1.2, o = m.count; for (let k = 0; k <= 4; k++) { const f = k / 4, w = 0.10 * (1 - f * 0.6); m.vert([x - w, -0.8 - L * f, z], [0, 0.2, 1], [0, f], [6, 255, 200, 0]); m.vert([x + w, -0.8 - L * f, z], [0, 0.2, 1], [1, f], [6, 255, 200, 0]); } for (let k = 0; k < 4; k++) { const q = o + k * 2; m.tri(q, q + 2, q + 1); m.tri(q + 1, q + 2, q + 3); } } return m.build();
}
const SPIRE_H = 36; // высота иглы в её радиусах; верх в нуле, низ уходит под землю
function sprout(m, rng, x, y0, z, h, lean, lo) { // ёлка на уступе: сперва тянется от скалы, потом вверх
  const L = lean || [0, 0], P = (f) => [x + L[0] * Math.min(1, f * 2.4), y0 + h * f, z + L[1] * Math.min(1, f * 2.4)]; tube(m, [P(0), P(0.2), P(0.55), P(1)], (k) => 0.034 * h * (1 - 0.28 * k), 5, [1, 0, 165, 0]);
  const T = lo ? 4 : 8, J = lo ? 4 : 6; for (let t = 0; t < T; t++) { const f = 0.16 + 0.80 * t / (T - 1), len = h * (lo ? 0.62 : 0.46) * (1 - f * 0.86), at = P(f); for (let j = 0; j < J; j++) { const b = j / J * 6.28 + t * 0.7 + rng() * 0.5; twig(m, rng, at, V3.norm([Math.cos(b), -0.30 + 0.35 * f, Math.sin(b)]), len); } }
}
function spireMesh(seed, lo) { // каменная игла: пласты песчаника с уступами, отвесные трещины, дёрн и ёлки на полках
  const m = new Mesher(), rng = mulberry32(seed), S = Math.sin, C = Math.cos, beds = []; let t = 0, hard = true;
  while (t < SPIRE_H) { const h = (hard ? 0.35 + 3.4 * rng() ** 2.2 : 0.12 + rng() * 0.22) * (1 + t * 0.05), k = hard ? 0.90 + rng() * 0.24 : 0.84 + rng() * 0.10; beds.push({ t, h, k, cut: rng() < 0.3 ? 0.87 : 0.95 + rng() * 0.03, x: (rng() - 0.5) * 0.16, z: (rng() - 0.5) * 0.16, rot: seed + (rng() - 0.5) * 0.5 + t * 0.03, tone: hard ? rng() * 235 : 0 }); t += h; hard = !hard || rng() < 0.55; }
  const cracks = Array.from({ length: 12 }, (_, i) => [i * 0.524 + rng() * 0.40, 0.10 + rng() * 0.20, rng() * 24 - 6, 4 + rng() * 14]);
  const rad = (a, y, b) => { const q = a + b.rot, c = C(q) ** 4 + S(q) ** 4; const tip = Math.min(1, y / 3.6); let r = ((0.50 + 0.42 * Math.pow(c, -0.25)) * b.k + 0.09 * S(y * 0.47 + seed) + 0.06 * S(y * 1.05 + a + seed * 2)) * (0.50 + 0.50 * tip * (2 - tip)) + 0.07 * S(a * 3 + y * 0.5 + seed) + 0.035 * S(a * 7 - y * 1.1) + 0.55 * Math.max(0, (y - 11) / 25) ** 1.2; for (const [ca, d, from, len] of cracks) { const e = Math.atan2(S(a - ca), C(a - ca)), v = (y - from) / len; if (v > 0 && v < 1) r -= d * Math.exp(-((e / 0.13) ** 2)) * Math.min(1, v * 6, (1 - v) * 6); } return r; };
  const rows = []; for (const b of beds) { rows.push([b, b.t, b.cut, b.cut < 0.9 ? 80 : 150], [b, b.t + Math.min(0.09, b.h * 0.2), 1.0, 225]); const n = lo ? 1 : Math.max(1, Math.round(b.h / 0.9)); for (let i = 1; i <= n; i++) rows.push([b, b.t + b.h * i / (n + 1), 1 + 0.03 * S(b.t * 9 + i * 2.6), 232]); rows.push([b, b.t + b.h - Math.min(0.05, b.h * 0.15), 0.985, 195]); }
  const N = lo ? 20 : 56, base = m.count; for (const [b, y, k, ao] of rows) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, r = rad(a % 6.2832, y, b) * k; m.vert([C(a) * r + b.x, -y, S(a) * r + b.z], [0, 1, 0], [i / N * 3, y], [14, 235, ao, b.tone]); }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < N; i++) { const q = base + j * (N + 1) + i; m.tri(q, q + 1, q + N + 1); m.tri(q + 1, q + N + 2, q + N + 1); } m.smooth(base);
  const g = m.count, b0 = beds[0]; m.grid(N, 5, (u, v) => { const a = u * 6.2832, rim = v > 0.99, k = Math.min(1, v / 0.8), r = rad(a % 6.2832, 0, b0) * (rim ? 0.97 : k * 0.99); return [[C(a) * r + b0.x, 0.02 + 0.16 * (1 - k * k) + 0.04 * S(a * 3 + k * 5) * k - (rim ? 0.10 + 0.08 * Math.abs(S(a * 9)) : 0), S(a) * r + b0.z], null, [u, v], [6, 255, rim ? 120 : 235, 0]]; }); m.smooth(g);
  sprout(m, rng, b0.x + 0.06, 0.10, b0.z - 0.05, 2.1, null, lo); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4, d = 0.26 + rng() * 0.12; sprout(m, rng, b0.x + C(a) * d, 0.02, b0.z + S(a) * d, 0.8 + rng() * 0.8, null, lo); }
  for (let i = 0; i < 20; i++) { const y = 0.7 + 17 * (i / 20) ** 1.35 + rng() * 0.5, b = beds.find((q) => q.t + q.h > y), a = i * 2.4 + rng() * 0.9, r = rad(a % 6.2832, y, b), h = 0.60 + rng() * 0.95; sprout(m, rng, C(a) * (r - 0.10) + b.x, -y, S(a) * (r - 0.10) + b.z, h, [C(a) * 0.20 * h + C(a) * 0.12, S(a) * 0.20 * h + S(a) * 0.12], lo); }
  return m.build();
}
function screeMesh() { // осыпь у подножия: глыбы разного размера
  const m = new Mesher(), rng = mulberry32(77); for (let i = 0; i < 22; i++) { const a = rng() * 6.2832, d = 1.05 + rng() * 1.35, q = (0.55 - 0.16 * d + rng() * 0.22), sx = 0.8 + rng() * 0.6, sz = 0.8 + rng() * 0.6, ph = rng() * 9, o = m.count; m.grid(9, 6, (u, w) => { const v = 1 - w, b = u * 6.2832, e = (v - 0.5) * 3.1416, n = 1 + 0.16 * Math.sin(b * 2 + ph + e * 3) + 0.12 * Math.sin(b * 5 - e * 4 + ph * 2), c = Math.cos(e) * q * n; return [[Math.cos(a) * d + Math.cos(b) * c * sx, Math.sin(e) * q * 0.72 * n + q * 0.12, Math.sin(a) * d + Math.sin(b) * c * sz], null, [u, v], [14, 210, 70 + 110 * v, 30 * (i % 3)]]; }); m.smooth(o); } return m.build();
}
function ropeMesh() { // подвесной мост поперёк ущелья
  const m = new Mesher(), W_ = 30, sag = (x) => 2.6 * (x / W_) ** 2; for (let i = -44; i < 44; i++) { const x = i * 0.68, y = sag(x) - 0.35 + (((i * 37) % 7 + 7) % 7) * 0.012; if ((((i * 13) % 17) + 17) % 17 === 3) continue; boxTo(m, [x + 0.04, y, -0.92], [x + 0.60, y + 0.09, 0.92], [3, 60, 220, 0], 0.7); }
  for (const z of [-0.95, 0.95]) { for (const [h, r] of [[0.0, 0.055], [1.0, 0.045]]) { const p = []; for (let i = 0; i <= 40; i++) { const x = (i / 40 * 2 - 1) * W_; p.push([x, sag(x) - 0.3 + h * (0.85 + 0.15 * (x / W_) ** 2), z]); } tube(m, p, () => r, 5, [4, 0, 225, 0], (i) => i * 0.4); } for (let i = -20; i <= 20; i++) { const x = i * 1.45; tube(m, [[x, sag(x) - 0.3, z], [x + 0.1, sag(x) + 0.6, z]], () => 0.022, 4, [4, 0, 225, 0]); } } return m.build();
}
function lampMesh() { // парящее паникадило: кованые обручи, свечи, цепь
  const m = new Mesher(); const hoop = (y, R) => { const p = []; for (let i = 0; i <= 32; i++) { const a = i / 32 * 6.2832; p.push([Math.cos(a) * R, y, Math.sin(a) * R]); } tube(m, p, () => 0.075, 6, [9, 0, 235, 0]); }; hoop(-0.4, 1.55); hoop(0.55, 0.95); hoop(1.35, 0.45);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, c = Math.cos(a), s = Math.sin(a); tube(m, [[c * 1.55, -0.4, s * 1.55], [c * 1.35, 0.2, s * 1.35], [c * 0.95, 0.55, s * 0.95], [c * 0.6, 1.0, s * 0.6], [c * 0.45, 1.35, s * 0.45], [0, 2.1, 0]], () => 0.05, 5, [9, 0, 235, 0]); }
  const cndl = (x, y, z, h) => { const o = m.count; lathe(m, [[0.075, 0], [0.07, h], [0.0, h + 0.01]], 7, [12, 0, 255, 0], 1, 1 / h); for (let k = o; k < m.count; k++) { m.p[k * 3] += x; m.p[k * 3 + 1] += y; m.p[k * 3 + 2] += z; } const f = m.count; lathe(m, [[0.0, 0], [0.05, 0.07], [0.035, 0.16], [0.0, 0.30]], 6, [7, 0, 255, 0], 1, 1); for (let k = f; k < m.count; k++) { m.p[k * 3] += x; m.p[k * 3 + 1] += y + h + 0.02; m.p[k * 3 + 2] += z; } };
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * 6.2832; cndl(Math.cos(a) * 1.55, -0.33, Math.sin(a) * 1.55, 0.42); } for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; cndl(Math.cos(a) * 0.95, 0.62, Math.sin(a) * 0.95, 0.36); } return m.build();
}
function rockMesh(seed) { // парящий остров: слоистая скала, дёрн с бахромой, корни, ели и лётный камень снизу
  const m = new Mesher(), rng = mulberry32((seed * 1000) | 0), S = Math.sin, C = Math.cos, fold = (x) => 1 - Math.abs(x);
  const rad = (a, v) => 0.90 + 0.13 * S(a * 2 + seed) + 0.09 * S(a * 3 - seed * 2 + v * 4) + 0.20 * (fold(S(a * 2.5 + v * 5 + seed)) - 0.5) * (0.4 + v) + 0.11 * (fold(S(a * 5 - v * 9 + seed * 3)) - 0.5) + 0.035 * S(a * 17 + v * 31);
  m.grid(46, 30, (u, v) => { const a = u * 6.2832, x = v * 8.5 + 0.5 * S(a * 2 + seed), ledge = 0.075 * (x - Math.floor(x)) * (1 - v), r = Math.max(0.01, (Math.pow(1 - v, 0.60) + ledge) * rad(a, v)), drop = 1.42 + 0.30 * S(a * 3 + seed * 2) * v; return [[C(a) * r + 0.12 * v * S(seed * 5), 0.30 - v * drop, S(a) * r + 0.12 * v * C(seed * 5)], null, [u * 3, v * 2], [14, 90, 235 - 105 * v, 0]]; }); m.smooth(0);
  const g = m.count; m.grid(46, 6, (u, v) => { const a = u * 6.2832, rim = v > 0.99, k = Math.min(1, v / 0.84), r = rad(a, 0) * (rim ? 1.035 : k * 1.045); return [[C(a) * r, 0.31 + 0.09 * (1 - k * k) + 0.03 * S(a * 3 + k * 5 + seed) * k - (rim ? 0.07 + 0.06 * fold(S(a * 11 + seed)) + 0.05 * fold(S(a * 27)) : 0), S(a) * r], null, [u, v], [6, 255, rim ? 120 : 235, 0]]; }); m.smooth(g);
  for (let i = 0; i < 12; i++) { const a = rng() * 6.28, r = rad(a, 0) * 0.99, L = 0.30 + rng() * 0.65, p = []; for (let k = 0; k <= 6; k++) { const f = k / 6; p.push([C(a) * r * (1 + 0.05 * f) + 0.03 * S(k * 2 + i), 0.27 - L * f, S(a) * r * (1 + 0.05 * f) + 0.03 * C(k * 1.7 + i)]); } tube(m, p, (k) => 0.015 * (1 - 0.8 * k / 6), 4, [4, 0, 150, 0], (k) => k * 0.2); }
  for (let i = 0; i < 5; i++) { const a = i * 1.26 + seed, d = i ? 0.42 + rng() * 0.30 : 0.06, h = i ? 0.42 + rng() * 0.40 : 0.98, x = C(a) * d, z = S(a) * d, y0 = 0.33; tube(m, [[x, y0 - 0.05, z], [x, y0 + h * 0.5, z], [x, y0 + h, z]], (k) => 0.030 * h * (1 - 0.45 * k), 5, [1, 0, 170, 0]); for (let t = 0; t < 8; t++) { const f = 0.14 + 0.80 * t / 7, L = h * 0.44 * (1 - f * 0.86); for (let j = 0; j < 6; j++) { const b = j / 6 * 6.28 + t * 0.7 + rng() * 0.5; twig(m, rng, [x, y0 + h * f, z], V3.norm([C(b), -0.30 + 0.35 * f, S(b)]), L); } } }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + seed * 3, d = 0.10 + rng() * 0.16, x = C(a) * d + 0.09 * S(seed * 5), z = S(a) * d + 0.09 * C(seed * 5), y = -0.80 - rng() * 0.14, L = 0.26 + rng() * 0.34, q = [C(a) * 0.35, -1, S(a) * 0.35]; tube(m, [[x, y, z], [x + q[0] * L * 0.35, y - L * 0.35, z + q[2] * L * 0.35], [x + q[0] * L, y - L, z + q[2] * L]], (k) => [0.042, 0.050, 0.002][k], 5, [7, 255, 255, 0]); }
  return m.build();
}
function tentacleMesh() { // щупальце кракена: сужается, присоски с внутренней стороны
  const m = new Mesher(), H = 40; m.grid(18, 60, (u, v) => { const a = u * 6.2832, y = v * H, r = 1.25 * (1 - v * 0.80) * (1 + 0.05 * Math.sin(y * 2.2)) + Math.exp(-y * 0.4) * 0.9; return [[Math.cos(a) * r, y, Math.sin(a) * r], null, [u * 2, y * 0.35], [8, 130 * Math.max(0, Math.cos(a)) ** 3, 230, 0]]; }); m.smooth(0);
  for (let i = 0; i < 44; i++) { const v = 0.05 + i / 44 * 0.9, y = v * H, r = 1.25 * (1 - v * 0.80), k = 0.22 * (1 - v * 0.7), s = i % 2 ? 1 : -1, a = s * 0.33, c = Math.cos(a), q = Math.sin(a), p = []; for (let j = 0; j <= 10; j++) { const b = j / 10 * 6.2832; p.push([c * (r + 0.05) - q * Math.cos(b) * k, y + Math.sin(b) * k, q * (r + 0.05) + c * Math.cos(b) * k]); } tube(m, p, () => k * 0.34, 5, [8, 255, 235, 0]); } return m.build();
}
function gateMesh() { // ворота старта и финиша: две резные башенки, арка из золотых лент, знамёна домов
  const m = new Mesher(); for (const s of [1, -1]) { const o = m.count, prof = [[0.0, -16], [0.7, -13], [1.35, -9.5], [1.55, -8.8], [1.1, -8.4], [1.0, -3], [1.05, 3], [1.35, 3.6], [1.5, 4.2], [1.15, 4.6], [1.0, 6.4], [1.45, 7.0], [1.5, 7.5], [0.9, 9.2], [0.35, 12.5], [0.06, 15.5]]; lathe(m, prof, 14, [0, 70, 225, 0], 2.4, 0.3); for (let k = o; k < m.count; k++) m.p[k * 3] += s; for (const y of [-8.6, 3.9, 7.25]) { const p = []; for (let i = 0; i <= 20; i++) { const a = i / 20 * 6.2832; p.push([s + Math.cos(a) * 1.62, y, Math.sin(a) * 1.62]); } tube(m, p, () => 0.12, 5, [2, 0, 240, 200]); } }
  return m;
}
function gateFor(w, h) { // под ширину коридора; башенки раздвигаются, арка строится по месту
  const m = gateMesh(), hw = w + 2.6; for (let k = 0; k < m.count; k++) m.p[k * 3] += Math.sign(m.p[k * 3] || 1) * 0; const src = m.p.slice(), half = m.count / 2; for (let k = 0; k < m.count; k++) m.p[k * 3] = src[k * 3] + (k < half ? hw - 1 : -hw + 1);
  for (let b = 0; b < 3; b++) { const p = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI, t = a * 7 + b * 2.0944; p.push([Math.cos(a) * hw + Math.cos(t) * 0.2 * Math.cos(a), 6.8 + Math.sin(a) * (h * 0.55 + 4.5) + Math.cos(t) * 0.2 * Math.sin(a), Math.sin(t) * 0.24]); } tube(m, p, () => 0.13, 6, [2, 0, 240, 120 + 40 * b], (i) => i * 0.3); }
  for (let i = 0; i < 4; i++) { const a = Math.PI * (0.2 + 0.2 * i), x = Math.cos(a) * hw, y = 6.6 + Math.sin(a) * (h * 0.55 + 4.5); m.grid(4, 10, (u, v) => { const cut = v > 0.82 ? (0.5 - Math.abs(u - 0.5)) * 2 : 1; return [[x + (u - 0.5) * 2.3, y - v * 5.2 + (v > 0.99 ? (0.5 - Math.abs(u - 0.5)) * -1.4 : 0) * cut, 0], [0, 0, 1], [u, v * 2.2], [11, i, 235, 200 * v]]; }); } return m.build();
}
function sphereMesh(nu, nv) { const m = new Mesher(); m.grid(nu, nv, (u, v) => { const a = u * 6.2832, b = (v - 0.5) * Math.PI, d = [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)]; return [d, d, [u, v]]; }); return m.build(); }
function ghostMesh() { const m = new Mesher(); lathe(m, [[0.02, 0.95], [0.32, 0.88], [0.52, 0.66], [0.60, 0.36], [0.56, 0.0], [0.62, -0.35], [0.80, -0.75], [0.86, -1.3], [0.70, -2.0], [0.42, -2.7], [0.12, -3.3]], 18, null, 1, 0.3); return m.build(); }
function spoutMesh() { const m = new Mesher(), H = 90; m.grid(22, 26, (u, v) => { const a = u * 6.2832, y = v * H, r = 0.62 + 0.9 * Math.exp(-v * 9) + 2.6 * v * v * v + 0.10 * Math.sin(v * 19), n = [Math.cos(a), 0, Math.sin(a)]; return [[n[0] * r, y, n[2] * r], n, [u, v]]; }); return m.build(); }
function curtainMesh() { const m = new Mesher(); m.grid(12, 6, (u, v) => [[u * 2 - 1, v * 2 - 1, 0], [0, 0, 1], [u, v]]); return m.build(); }

function fxPrograms() { PR.puff = program('частицы', V_PUFF, F_PUFF); PR.rib = program('ленты', V_RIB, F_RIB); PR.air = program('воздух', V_AIR, F_AIR); PR.prop = program('предметы', V_PROP, F_PROP); PR.veil = program('сияние', V_VEIL, F_VEIL); }
async function loadFx() {
  const [p, ...ic] = await Promise.all([loadImage('assets/fx/puff.webp'), ...['bolt', 'shield', 'gust'].map((k) => loadImage('assets/ui/' + k + '.webp'))]); FX.puffTex = texImage(p); FX.icon = {}; ['bolt', 'shield', 'gust'].forEach((k, i) => { FX.icon[k] = texImage(ic[i]); });
  const Qd = new Uint16Array([0, 1, 3, 0, 3, 2]); FX.puffBuf = buffer(P_.data.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); FX.puffVao = vao([4, 5, 6].map((loc, i) => ({ loc, buf: FX.puffBuf, n: 4, stride: 48, off: i * 16, div: 1 })), Qd); FX.quad = vao([], Qd);
  FX.ribBuf = buffer(RIB.d.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); FX.ribIdx = buffer(RIB.i.byteLength, gl.ELEMENT_ARRAY_BUFFER, gl.DYNAMIC_DRAW); FX.ribVao = vao([{ loc: 0, buf: FX.ribBuf, n: 3, stride: 40, off: 0 }, { loc: 1, buf: FX.ribBuf, n: 2, stride: 40, off: 12 }, { loc: 2, buf: FX.ribBuf, n: 4, stride: 40, off: 20 }, { loc: 3, buf: FX.ribBuf, n: 1, stride: 40, off: 36 }], FX.ribIdx); FX.ribVao.type = gl.UNSIGNED_SHORT;
  const M = FX.m; M.ring = ringMesh(); M.coin = coinMesh(); M.column = [[11, true], [23, false], [35, true], [47, false]].map(([q, w]) => [columnMesh(q, w), columnMesh(q, w, true)]); M.plinth = plinthMesh(); M.trunk = trunkMesh(); M.log = logMesh(); M.spire = [2.1, 5.6].map((q) => [spireMesh(q), spireMesh(q, true)]); M.scree = screeMesh(); M.rope = ropeMesh(); M.lamp = lampMesh(); M.rock = [rockMesh(1.3), rockMesh(4.1), rockMesh(7.7)]; M.tentacle = tentacleMesh(); M.ball = sphereMesh(24, 16); M.ghost = ghostMesh(); M.spout = spoutMesh(); M.curtain = curtainMesh();
}
