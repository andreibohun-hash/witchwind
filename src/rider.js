/* Гонщики: фигура с живой позой, метла (её вид зависит от прокачки), плащ — настоящая ткань на ветру. Здесь же дракон.
   Пространство фигуры: z вперёд, y вверх, x влево; метры; кулаки держат древко в точке (0, 0.30, 0.35). */

const RIDER_SCALE = 1.28; // чуть крупнее человека: иначе соперников впереди не разглядеть с телефона

/* ---------- Шейдеры ---------- */
const V_RIDER = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec2 aN; layout(location = 2) in vec2 aU; layout(location = 3) in vec4 aC;
uniform vec3 uLo, uSpan; uniform mat4 uM; uniform vec4 uPose; // наклон корпуса, поворот головы, крен корпуса, время
out vec3 vP, vN; out vec2 vU; out float vA;
vec3 octD(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void main() {
  vec3 p = uLo + aP * uSpan, n = octD(aN); float w = smoothstep(.40, .82, p.y);
  float a = uPose.x * w, c = cos(a), s = sin(a); vec3 q = p - vec3(0., .36, -.12); q.yz = vec2(q.y * c - q.z * s, q.y * s + q.z * c); p = mix(p, q + vec3(0., .36, -.12), step(.001, w)); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c);
  p.x -= uPose.z * w * w * .22; float h = smoothstep(.80, .90, p.y + .06 * smoothstep(.1, .3, p.z)); a = uPose.y * h; c = cos(a); s = sin(a); vec2 k = p.xz - vec2(0., .10); p.xz = vec2(k.x * c + k.y * s, -k.x * s + k.y * c) + vec2(0., .10); n.xz = vec2(n.x * c + n.z * s, -n.x * s + n.z * c);
  p.y += sin(uPose.w * 2.1) * .004 * w; vec4 P = uM * vec4(p, 1.); vP = P.xyz; vN = normalize(mat3(uM) * n); vU = aU; vA = aC.x; gl_Position = uVP * P;
}`;
const SELF = `
uniform highp sampler2DShadow tSelf; uniform float uMine;
float selfVis(vec3 p, vec3 n) { if (uMine < .5 || uSelfI.x < .5) return 1.; float nl = dot(n, uSun.xyz); vec3 q = (uSelfM * vec4(p + n * (nl < 0. ? -1. : 1.) * (.012 + .045 * (1. - abs(nl))), 1.)).xyz * .5 + .5; if (min(min(q.x, q.y), min(1. - q.x, 1. - q.y)) < .01 || q.z > 1.) return 1.; float s = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(tSelf, vec3(q.xy + vec2(x, y) * uSelfI.y * 1.4, q.z - .0016)); return s / 9.; }
float sunAt(vec3 p, vec3 n) { return min(landVis(p), kitVis(p, n)) * selfVis(p, n); }
`;
const F_RIDER = HEAD + FRAME + LIGHT + SELF + `
in vec3 vP, vN; in vec2 vU; in float vA; out vec4 o; uniform sampler2D tA, tB; uniform vec3 uCloth; uniform vec4 uGlow;
void main() {
  clipAll(vP);
  vec3 c = pow(texture(tA, vU).rgb, vec3(2.2)), t = texture(tB, vU).rgb; vec3 n = normalize(vN), a = dFdx(vP), b = dFdy(vP); vec2 u = dFdx(vU), w = dFdy(vU); vec3 x = cross(b, n), y = cross(n, a), T = x * u.x + y * w.x, B = -(x * u.y + y * w.y); float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-14));
  vec2 q = t.rg * 2. - 1.; n = normalize(T * m * q.x + B * m * q.y + n * sqrt(max(1. - dot(q, q), .1)));
  float l = dot(c, vec3(.3, .5, .2)); c = mix(c * 1.25, uCloth * (.25 + l * 5.5), t.b * .96); float rough = mix(.62 - .25 * smoothstep(.0, .12, l) * (1. - t.b), .82, t.b);
  float wet = uSky.w * .7; c *= 1. - .35 * wet; rough = mix(rough, .35, wet); float ao = vA * vA * .85 + .1; vec3 v = normalize(uCam.xyz - vP);
  vec3 r = lit(c, n, vP, rough, vec3(.04), 0., sunAt(vP, normalize(vN)), ao); r += irr(-v) * pow(edgeOn(n, v), 4.) * .30 * ao; // ворс и кромка против света
  r = mix(r, uGlow.rgb * 1.6, uGlow.w * pow(edgeOn(n, v), 1.5) * .8);
  o = vec4(fog(r, vP), 1.);
}`;
const V_GEAR = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aU; layout(location = 3) in vec4 aC; uniform mat4 uM; uniform vec4 uFly; // дрожь прутьев, сдвиг ветром x, y, время
out vec3 vP, vN; out vec2 vU; out vec3 vC; out vec3 vL;
void main() { vec3 p = aP; float s = aC.w / 255.; s *= s; p.xy += (uFly.yz * .16 + vec2(sin(uFly.w * 31. + aP.x * 60.), cos(uFly.w * 27. + aP.y * 70.)) * .012 * uFly.x) * s; vec4 P = uM * vec4(p, 1.); vP = P.xyz; vL = p; vN = normalize(mat3(uM) * aN); vU = aU; vC = vec3(aC.xy, aC.z / 255.); gl_Position = uVP * P; }`;
const F_GEAR = HEAD + FRAME + LIGHT + KIT_SURF + SELF + `
in vec3 vP, vN; in vec2 vU; in vec3 vC; in vec3 vL; out vec4 o; uniform sampler2D tNoise; uniform vec4 uMagic; uniform float uLvl; // цвет магии и сила
float rune(vec2 u) { // вязь рун: клетки со случайными чертами
  vec2 c = floor(u), f = fract(u) - .5; float h = fract(sin(dot(c, vec2(12.7, 311.7))) * 43758.5), k = fract(h * 17.3), d = abs(f.x + (h - .5) * .3); d = min(d, max(abs(f.y - (k - .5) * f.x * 1.6), abs(f.x) - .3)); d = min(d, max(abs(f.y + (h - .5) * .6 + f.x), abs(f.x - .1) - .22)); return smoothstep(.09, .03, d) * step(abs(f.y), .40) * step(abs(f.x), .42);
}
void main() {
  clipAll(vP); vec3 n = normalize(vN), v = normalize(uCam.xyz - vP), c, f0 = vec3(.04), em = vec3(0.); float rough = .6, metal = 0.; int m = int(vC.x + .5);
  if (dot(n, v) < 0. && m == 3) n = -n;
  if (m == 0) { vec3 t = vec3(vU * vec2(1., .5), 8.); c = texture(tKitC, t).rgb * vec3(1.25, 1.05, .85); vec3 q = texture(tKitN, t).rgb; n = normalize(frameUV(vP, n, vU) * vec3((q.xy * 2. - 1.) * .9, 1.)); rough = .75; }
  else if (m == 1) { float g = texture(tNoise, vec2(vU.x * .35, vU.y * .045)).g, g2 = texture(tNoise, vec2(vU.x * 1.6, vU.y * .11)).r; c = mix(vec3(.085, .030, .014), vec3(.24, .095, .035), g * .75 + g2 * .4); c = mix(c, c * vec3(.42, .36, .40), smoothstep(2.5, 5., uLvl)); rough = .24 + .12 * g; f0 = vec3(.05); if (uLvl > 2.5) { float w = smoothstep(.05, .02, abs(fract(vU.x * 2. + vU.y * 1.1) - .5)); c = mix(c, vec3(.85, .55, .2), w); metal = w; em += uMagic.rgb * w * uMagic.a * step(4.5, uLvl) * .9; } }
  else if (m == 2 || m == 4) { vec3 gold = mix(vec3(.72, .74, .78), vec3(.95, .62, .24), step(.5, vC.y)); c = gold * (.72 + .28 * texture(tNoise, vL.xy * 7. + vL.z * 3.).g); f0 = c; metal = 1.; rough = .26 + .18 * texture(tNoise, vL.zy * 5.).r; if (m == 4) { float r = rune(vec2(vU.x * 14., vU.y)); em = uMagic.rgb * r * (1.2 + 5. * uMagic.a) * (.8 + .2 * sin(uCam.w * 3. + vU.x * 20.)); c = mix(c, vec3(.03), r); } }
  else if (m == 3) { float t = clamp(vU.y, 0., 1.); c = mix(vec3(.11, .062, .030), mix(vec3(.30, .19, .095), vec3(.42, .30, .14), vC.y / 255.), smoothstep(0., .6, t)) * (.6 + .8 * fract(vU.x * 7.13)); rough = .7; em = uMagic.rgb * uMagic.rgb * pow(t, 2.5) * uMagic.a * 1.9; }
  else { c = vec3(.085, .045, .025) * (.8 + .4 * texture(tNoise, vU * .7).g); float st = smoothstep(.12, .06, abs(fract(vU.y * 9.) - .5)); c *= 1. - .55 * st; rough = .55; }
  c *= 1. - .3 * uSky.w; rough = mix(rough, rough * .6, uSky.w);
  o = vec4(fog(lit(c, n, vP, rough, f0, metal, sunAt(vP, normalize(vN)), vC.z) + em, vP), 1.);
}`;
const V_CAPE = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aU; uniform vec4 uAt; out vec3 vP, vN; out vec2 vU; void main() { vP = uAt.xyz + aP * uAt.w; vN = aN; vU = aU; gl_Position = uVP * vec4(vP, 1.); }`;
const F_CAPE = HEAD + FRAME + LIGHT + KIT_SURF + SELF + `
in vec3 vP, vN; in vec2 vU; out vec4 o; uniform sampler2D tA, tNoise; uniform vec3 uCloth, uTrim; uniform vec4 uMagic;
void main() {
  clipAll(vP); vec3 g = normalize(vN), v = normalize(uCam.xyz - vP); float side = dot(g, v) < 0. ? -1. : 1.; vec3 n = g * side; vec2 w = vU * vec2(5., 6.5); vec3 q = texture(tKitN, vec3(w * 2., 9.)).rgb; float wv = texture(tKitC, vec3(w * 2., 9.)).r;
  float ph = vU.x * 34. + sin(vU.y * 3.3 + vU.x * 7.) * 1.5 + texture(tNoise, vec2(vU.x * .9, vU.y * .22)).r * 6., am = mix(.62, .26, smoothstep(0., .55, vU.y)), dale = .5 + .5 * sin(ph); // складки сборки от плеч
  n = normalize(frameUV(vP, n, w) * vec3((q.xy * 2. - 1.) * .55 + vec2(cos(ph) * am, 0.), 1.));
  vec3 c = uCloth * (.42 + .75 * wv) * mix(1., .55 + .5 * dale, am); if (side < 0.) c *= vec3(.42, .40, .45); vec2 e = min(vU, 1. - vU); float ed = min(e.x * .9, 1. - vU.y), tr = smoothstep(.050, .044, ed) * smoothstep(.010, .014, ed), ln = smoothstep(.074, .070, ed) * smoothstep(.062, .066, ed), gold = max(tr, ln) * step(0., side); float rough = .86, metal = 0.; vec3 f0 = vec3(.035);
  if (tr > .5) gold *= .55 + .45 * step(.35, fract((vU.x + vU.y) * 26.) ) ;
  vec2 b = (vU - vec2(.5, .45)) / vec2(.60, .38) + .5; if (side > 0. && all(greaterThan(b, vec2(0.))) && all(lessThan(b, vec2(1.)))) { vec4 t = textureLod(tA, vec2(1. - b.x, b.y), clamp(log2(max(length(dFdx(b)), length(dFdy(b))) * 256.), 0., 6.)); vec3 k = pow(t.rgb, vec3(2.2)) * (.65 + .5 * wv); c = mix(c, k, t.a * .95); }
  c = mix(c, uTrim * (.6 + .6 * wv), gold); metal = gold * .6; rough = mix(rough, .52, gold); f0 = mix(f0, uTrim, metal);
  float vis = sunAt(vP, g * side), fold = clamp(1. - fwidth(g.x + g.z) * 1.5, .55, 1.); vec3 r = lit(c, n, vP, rough, f0, metal, vis, .92 * fold * mix(1., .62 + .38 * dale, am));
  float back = max(dot(-n, uSun.xyz), 0.); r += c * uSunC.rgb * vis * back * .20 / PI * (1. - gold); r += c * irr(-n) * .22; r += irr(n) * pow(clamp(1. - abs(dot(n, v)), 0., 1.), 3.) * .20 * uCloth * 2.; // просвет ткани и ворс
  r += uMagic.rgb * uMagic.a * tr * 1.4; r *= 1. - .25 * uSky.w; o = vec4(fog(r, vP), 1.);
}`;
const V_DRAGON = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec2 aN; layout(location = 2) in vec2 aU; layout(location = 3) in vec4 aC; uniform vec3 uLo, uSpan; uniform mat4 uM; uniform vec4 uFlap; // фаза, размах, изгиб, пасть
out vec3 vP, vN; out vec2 vU; out float vA;
vec3 octD(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void main() {
  vec3 p = uLo + aP * uSpan, n = octD(aN); float x = abs(p.x), sg = p.x < 0. ? -1. : 1., w = max(x - 1.5, 0.), th = uFlap.y * (sin(uFlap.x) * .55 + .18) * smoothstep(0., 3., w), t2 = uFlap.y * sin(uFlap.x - .9) * .75 * smoothstep(4., 13., x);
  float a = th + t2 * .5, c = cos(a), s = sin(a); p.y += w * s; p.x = sg * (min(x, 1.5) + w * c); vec2 k = vec2(n.x * sg * c - n.y * s, n.x * sg * s + n.y * c); n.xy = vec2(k.x * sg, k.y);
  float tail = smoothstep(2., -17., p.z), neck = smoothstep(4., 16., p.z); p.x += (sin(uFlap.x * .5 + p.z * .22) * 1.5 + uFlap.z * 3.) * tail + uFlap.z * neck * -1.6; p.y += sin(uFlap.x * .5 + p.z * .18) * 1.1 * tail - sin(uFlap.x) * .30 * (1. - tail);
  vec4 P = uM * vec4(p, 1.); vP = P.xyz; vN = normalize(mat3(uM) * n); vU = aU; vA = aC.x; gl_Position = uVP * P;
}`;
const F_DRAGON = HEAD + FRAME + LIGHT + `
in vec3 vP, vN; in vec2 vU; in float vA; out vec4 o; uniform sampler2D tA, tB; uniform float uHeat; uniform mat4 uM;
void main() {
  clipAll(vP); vec3 c = pow(texture(tA, vU).rgb, vec3(2.2)), t = texture(tB, vU).rgb; vec3 n = normalize(vN), a = dFdx(vP), b = dFdy(vP); vec2 u = dFdx(vU), w = dFdy(vU); vec3 x = cross(b, n), y = cross(n, a), T = x * u.x + y * w.x, B = -(x * u.y + y * w.y); float m = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-14));
  vec2 q = (t.rg * 2. - 1.) * 1.2; n = normalize(T * m * q.x + B * m * q.y + n * sqrt(max(1. - dot(q, q), .1))); vec3 v = normalize(uCam.xyz - vP); float mem = smoothstep(1.25, 2.1, c.r / max(c.g, .004)), vis = landVis(vP);
  vec3 r = lit(c * 1.35, n, vP, clamp(t.b, .28, .9), vec3(.05), 0., vis, vA * .85 + .15); float back = max(dot(-n, uSun.xyz), 0.) + .5 * pow(max(dot(-v, uSun.xyz), 0.), 3.); r += c * vec3(1.6, .8, .55) * uSunC.rgb * vis * back * mem * .75 / PI + irr(-n) * c * mem * .5;
  float z = dot(vP - uM[3].xyz, normalize(uM[2].xyz)) / length(uM[2].xyz); r += vec3(5., 1.5, .3) * uHeat * smoothstep(8., 15.5, z) * (.25 + .75 * pow(edgeOn(n, v), 2.)) * .8;
  o = vec4(fog(r, vP), 1.);
}`;

/* ---------- Метла ---------- */
// Ось древка: лёгкий прогиб и поднятый нос
const shaftY = (z) => 0.292 - 0.012 * Math.cos(z * 3.2) + (z > 0.35 ? 0.16 * (z - 0.35) ** 1.7 : 0) + (z < -0.3 ? 0.02 * (z + 0.3) : 0);
function tube(m, path, rad, seg, c, uvY) { // труба вдоль пути; rad(i) — радиус; c — байты вершины или функция
  const o = m.count, n = path.length;
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], t = V3.norm(V3.sub(b, a)), s = V3.norm(V3.cross(Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], t)), u = V3.cross(t, s), r = rad(i);
    for (let k = 0; k <= seg; k++) { const an = k / seg * Math.PI * 2, d = V3.add(V3.add([0, 0, 0], s, Math.cos(an)), u, Math.sin(an)); m.vert(V3.add(path[i], d, r), d, [k / seg, uvY ? uvY(i) : i / (n - 1)], typeof c === 'function' ? c(i, k) : c); }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const q = o + i * (seg + 1) + k; m.tri(q, q + 1, q + seg + 1); m.tri(q + 1, q + seg + 2, q + seg + 1); }
}
function torus(m, at, R, r, seg, c, wide) { // обод вокруг древка в точке z = at; wide — вытянутость вдоль оси
  const o = m.count, k2 = 8, y0 = shaftY(at);
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= k2; j++) { const a = i / seg * 6.2832, b = j / k2 * 6.2832, cx = Math.cos(a), cy = Math.sin(a), rr = R + r * Math.cos(b); m.vert([cx * rr, y0 + cy * rr, at + r * wide * Math.sin(b)], V3.norm([cx * Math.cos(b), cy * Math.cos(b), Math.sin(b) / wide]), [i / seg, j / k2], c); }
  for (let i = 0; i < seg; i++) for (let j = 0; j < k2; j++) { const q = o + i * (k2 + 1) + j; m.tri(q, q + k2 + 1, q + 1); m.tri(q + 1, q + k2 + 1, q + k2 + 2); }
}
function buildBroom(up, fine) {
  const m = new Mesher(), rng = mulberry32(5 + up[0] * 7 + up[1] * 31), [sh, tw, rg, st] = up, gold = (l) => (l >= 3 ? 1 : 0), seg = fine ? 12 : 7;
  // древко: от корявой ветки до лакированного дерева с золотом
  const path = [], N = fine ? 34 : 14, z0 = -0.66, z1 = 0.98 + sh * 0.035; for (let i = 0; i <= N; i++) { const z = z0 + (z1 - z0) * i / N, w = sh < 1 ? 0.010 : 0; path.push([Math.sin(z * 9) * w, shaftY(z) + Math.cos(z * 7.3) * w * 0.7, z]); }
  const knots = [0.62, 0.12, 0.84]; tube(m, path, (i) => { const z = path[i][2]; let r = 0.0205 - 0.004 * Math.max(0, z) + (z < -0.35 ? 0.004 : 0); if (sh < 2) for (const k of knots) r += 0.006 * Math.exp(-((z - k) ** 2) * 900); if (i === N) r *= 0.55; return r; }, seg, [sh < 1 ? 0 : 1, 0, 235, 0], (i) => path[i][2] * 2.4);
  const tip = path[N]; m.vert([tip[0], tip[1], tip[2] + 0.008], [0, 0, 1], [0.5, 1], [sh < 1 ? 0 : 1, 0, 255, 0]); const last = m.count - 1; for (let k = 0; k < seg; k++) m.tri(last - seg - 1 + k, last - seg + k, last);
  if (sh >= 2) { const cap = []; for (let i = 0; i <= 8; i++) { const f = i / 8, z = z1 - 0.075 + 0.105 * f; cap.push([0, shaftY(z), z]); } tube(m, cap, (i) => [0.021, 0.024, 0.021, 0.0215, 0.022, 0.026, 0.022, 0.012, 0.002][i], seg, [2, gold(sh), 255, 0]); } // наконечник
  tube(m, [0.27, 0.31, 0.35, 0.39, 0.43].map((z) => [0, shaftY(z), z]), () => 0.0235, seg, [5, 0, 160, 0], (i) => i * 0.25); // оплётка под руки
  // прутья: от растрёпанного пучка к обтекаемому хвосту
  const cnt = fine ? 170 + tw * 34 : 54 + tw * 6, len = 0.60 + tw * 0.045, fat = 0.105 + tw * 0.006, wild = 1 - tw * 0.18, zs = -0.50;
  for (let i = 0; i < cnt; i++) {
    const a = i * 2.39996, q = Math.sqrt((i + 0.5) / cnt), L = len * (0.80 + 0.28 * rng()) * (1 - 0.20 * q * (tw > 2 ? 1.3 : 0.4)), pts = [], S_ = fine ? 5 : 3, kx = (rng() - 0.5) * 0.10 * wild, ky = (rng() - 0.5) * 0.10 * wild, th = (fine ? 0.0030 : 0.0056) * (0.8 + rng() * 0.6);
    for (let j = 0; j <= S_; j++) { const f = j / S_, spread = 0.026 + (fat * (0.55 + 0.45 * wild) * Math.sin(Math.min(1, f * 1.55 + 0.12) * 1.62) - 0.026) * Math.min(1, f * 2.6), tail = 1 - (tw > 1 ? 0.55 : 0.18) * f * f, R = Math.max(0.012, spread * tail); pts.push([Math.cos(a) * q * R + kx * f * f, shaftY(zs) + Math.sin(a) * q * R + ky * f * f, zs - L * f]); }
    tube(m, pts, (j) => th * (1 - 0.6 * j / S_), 3, (j) => [3, 255 * Math.min(1, tw / 5), 255 * (0.28 + 0.72 * Math.max(q * q, j / S_)), 255 * (j / S_)], (j) => j / S_); const top = m.count; for (let k = top - (S_ + 1) * 4; k < top; k++) m.uv[k * 2] = rng() * 0.02 + (i % 17) / 17;
  }
  // обвязка и рунные кольца
  if (rg < 1) tube(m, [-0.50, -0.515, -0.53, -0.545, -0.56, -0.575].map((z) => [0, shaftY(z), z]), (i) => [0.026, 0.036, 0.040, 0.042, 0.044, 0.038][i], seg, [5, 0, 190, 0], (i) => i * 0.3);
  const spots = [[-0.545, 0.043], [-0.60, 0.058], [-0.485, 0.030], [-0.43, 0.026], [0.52, 0.0235], [0.58, 0.0225]];
  for (let i = 0; i < Math.min(spots.length, 1 + rg); i++) { torus(m, spots[i][0], spots[i][1], 0.006, fine ? 28 : 14, [2, gold(rg), 255, 0], 1.6); if (rg > 0) { const z = spots[i][0], R = spots[i][1] + 0.0065, o = m.count, sg = fine ? 32 : 14; for (let k = 0; k <= sg; k++) for (let j = 0; j < 2; j++) { const an = k / sg * 6.2832; m.vert([Math.cos(an) * R, shaftY(z) + Math.sin(an) * R, z + (j ? 0.011 : -0.011)], [Math.cos(an), Math.sin(an), 0], [k / sg, j], [4, gold(rg), 255, 0]); } for (let k = 0; k < sg; k++) { const q = o + k * 2; m.tri(q, q + 2, q + 1); m.tri(q + 1, q + 2, q + 3); } } }
  // стремена: петли, затем кованые опоры, с третьего уровня — крылышки-рули
  for (const s of [1, -1]) {
    const zf = -0.30, y = shaftY(zf), P = [[0, y - 0.01, zf + 0.10], [s * 0.05, y - 0.07, zf + 0.06], [s * 0.085, y - 0.155, zf], [s * 0.135, y - 0.170, zf - 0.02]]; tube(m, P, () => 0.0065 + st * 0.0006, fine ? 7 : 4, [st < 1 ? 5 : 2, gold(st), 230, 0]);
    if (st > 0) { const o = m.count; for (const [x, z] of [[0.045, 0.05], [0.150, 0.05], [0.150, -0.06], [0.045, -0.06]]) m.vert([s * x, y - 0.172, zf + z], [0, 1, 0], [x * 9, z * 9], [2, gold(st), 210, 0]); m.tri(o, o + 1, o + 2); m.tri(o, o + 2, o + 3); m.tri(o, o + 2, o + 1); m.tri(o, o + 3, o + 2); }
    if (st > 2) { const o = m.count, k = 0.10 + (st - 2) * 0.035, W_ = [[0.02, 0.0, -0.36], [k, 0.035, -0.47], [k * 1.35, 0.06, -0.62], [k * 0.75, 0.03, -0.54], [0.02, 0.0, -0.50]]; for (const [x, h, z] of W_) m.vert([s * x, shaftY(z) + 0.012 + h, z], V3.norm([-s * 0.3, 1, 0]), [x * 6, z * 6], [2, 1, 240, 0]); for (let i = 1; i < 4; i++) { m.tri(o, o + i, o + i + 1); m.tri(o, o + i + 1, o + i); } }
  }
  return m.build();
}
const broomCache = {};
const broomFor = (up, fine) => { const k = up.join('') + (fine ? 'f' : ''); return broomCache[k] || (broomCache[k] = buildBroom(up, fine)); };

/* ---------- Плащ: ткань на точках и связях ---------- */
class Cape {
  constructor(nx, ny, seed) {
    const n = nx * ny; this.nx = nx; this.ny = ny; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.n = new Float32Array(n * 3); this.v = new Float32Array(n * 8); this.seed = seed * 7.3; this.acc = 0; this.fresh = true;
    this.len = 1.16; this.dy = this.len / (ny - 1); this.wx = []; for (let j = 0; j < ny; j++) this.wx.push((0.33 + 0.70 * Math.pow(j / (ny - 1), 0.75)) / (nx - 1));
    const I = []; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; I.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = (j * nx + i) * 8; this.v[o + 6] = i / (nx - 1); this.v[o + 7] = j / (ny - 1); }
    this.buf = buffer(this.v, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); this.m = vao([{ loc: 0, buf: this.buf, n: 3, stride: 32, off: 0 }, { loc: 1, buf: this.buf, n: 3, stride: 32, off: 12 }, { loc: 2, buf: this.buf, n: 2, stride: 32, off: 24 }], new Uint16Array(I));
  }
  free() { gl.deleteBuffer(this.buf); gl.deleteBuffer(this.m.ib); gl.deleteVertexArray(this.m.v); }
  anchor(i, pose) { // линия плеч в пространстве фигуры
    const u = i / (this.nx - 1) * 2 - 1, k = 1 - u * u, y = 0.795 + 0.035 * k, z = 0.045 - 0.135 * k, a = pose[0] * 0.95, c = Math.cos(a), s = Math.sin(a), Y = y - 0.36, Z = z + 0.12; return [0.165 * u - pose[2] * 0.20, 0.36 + Y * c - Z * s, -0.12 + Y * s + Z * c];
  }
  // A = [x, y, z] — оси фигуры в мире; wind — набегающий поток; всё относительно фигуры
  update(dt, A, wind, t, pose) {
    const { nx, ny, p, q, n } = this, [X, Y, Z] = A, W3 = (v) => [X[0] * v[0] + Y[0] * v[1] + Z[0] * v[2], X[1] * v[0] + Y[1] * v[1] + Z[1] * v[2], X[2] * v[0] + Y[2] * v[1] + Z[2] * v[2]];
    if (this.fresh) { this.fresh = false; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = this.anchor(i, pose), w = W3([a[0] * (1 + 2.0 * j / ny), a[1] + 0.10 * j / ny, a[2] - this.dy * j]), k = (j * nx + i) * 3; for (let c = 0; c < 3; c++) p[k + c] = q[k + c] = w[c]; } this.warm = 40; }
    this.acc = Math.min(this.acc + dt, 0.05); let steps = 0; if (this.warm) { steps = this.warm; this.warm = 0; } while (this.acc > 1 / 90) { this.acc -= 1 / 90; steps++; } const h = 1 / 90, hh = h * h;
    const balls = [[0, 0.44, -0.17, 0.205], [0, 0.60, -0.10, 0.195], [0, 0.76, 0.0, 0.165], [0, 0.95, 0.18, 0.15], [0, 0.30, -0.62, 0.10], [0, 0.30, -0.80, 0.125], [0, 0.29, -0.98, 0.11]].map((b) => [...W3(b), b[3]]), anchors = []; for (let i = 0; i < nx; i++) anchors.push(W3(this.anchor(i, pose)));
    const wl = Math.hypot(...wind);
    for (let s = 0; s < steps; s++) {
      const tt = t - (steps - 1 - s) * h + this.seed; this.normals();
      for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) {
        const k = (j * nx + i) * 3, v = j / (ny - 1), u = i / (nx - 1) - 0.5, g = wl * (0.10 + 0.30 * v), f1 = Math.sin(tt * 11 - v * 7.5 + u * 3.1) + 0.6 * Math.sin(tt * 17.3 - v * 11 - u * 6.5 + 1.7), f2 = Math.sin(tt * 8.1 - v * 5 + 2.2) + 0.5 * Math.sin(tt * 21 - v * 13 + u * 9);
        const wx = wind[0] + (Y[0] * f1 * 0.62 + X[0] * f2 * 0.40) * g, wy = wind[1] + (Y[1] * f1 * 0.62 + X[1] * f2 * 0.40) * g, wz = wind[2] + (Y[2] * f1 * 0.62 + X[2] * f2 * 0.40) * g, vx = (p[k] - q[k]) / h, vy = (p[k + 1] - q[k + 1]) / h, vz = (p[k + 2] - q[k + 2]) / h, rx = wx - vx, ry = wy - vy, rz = wz - vz, d = rx * n[k] + ry * n[k + 1] + rz * n[k + 2], press = 3.4 * d, skin = 1.5;
        const ax = n[k] * press + rx * skin, ay = n[k + 1] * press + ry * skin - 7, az = n[k + 2] * press + rz * skin;
        for (let c = 0; c < 3; c++) { const a = c === 0 ? ax : c === 1 ? ay : az, o = p[k + c]; p[k + c] = o + (o - q[k + c]) * 0.985 + a * hh; q[k + c] = o; }
      }
      for (let it = 0; it < 5; it++) {
        for (let i = 0; i < nx; i++) for (let c = 0; c < 3; c++) p[i * 3 + c] = q[i * 3 + c] = anchors[i][c];
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * nx + i; if (i < nx - 1 && j) this.link(a, a + 1, this.wx[j], 1); if (j < ny - 1) { this.link(a, a + nx, this.dy, 1); if (i < nx - 1) { const w = (this.wx[j] + this.wx[j + 1]) / 2, r = Math.sqrt(w * w + this.dy * this.dy); this.link(a, a + nx + 1, r, 0.35); this.link(a + 1, a + nx, r, 0.35); } } if (j < ny - 2) this.link(a, a + 2 * nx, this.dy * 2, 0.12); }
        for (let k = nx * 3; k < p.length; k += 3) for (const b of balls) { const dx = p[k] - b[0], dy = p[k + 1] - b[1], dz = p[k + 2] - b[2], l = dx * dx + dy * dy + dz * dz; if (l < b[3] * b[3]) { const e = b[3] / Math.sqrt(l + 1e-9); p[k] = b[0] + dx * e; p[k + 1] = b[1] + dy * e; p[k + 2] = b[2] + dz * e; } }
      }
    }
    this.normals(); for (let i = 0, k = 0, o = 0; i < nx * ny; i++, k += 3, o += 8) { this.v[o] = p[k]; this.v[o + 1] = p[k + 1]; this.v[o + 2] = p[k + 2]; this.v[o + 3] = n[k]; this.v[o + 4] = n[k + 1]; this.v[o + 5] = n[k + 2]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.v);
  }
  link(a, b, rest, k) { const p = this.p, i = a * 3, j = b * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9, pin = a < this.nx, e = (l - rest) / l * k, wa = pin ? 0 : 0.5, wb = pin ? 1 : 0.5; p[i] += dx * e * wa; p[i + 1] += dy * e * wa; p[i + 2] += dz * e * wa; p[j] -= dx * e * wb; p[j + 1] -= dy * e * wb; p[j + 2] -= dz * e * wb; }
  normals() {
    const { nx, ny, p, n } = this;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = (j * nx + Math.min(i + 1, nx - 1)) * 3, b = (j * nx + Math.max(i - 1, 0)) * 3, c = (Math.min(j + 1, ny - 1) * nx + i) * 3, d = (Math.max(j - 1, 0) * nx + i) * 3, ux = p[a] - p[b], uy = p[a + 1] - p[b + 1], uz = p[a + 2] - p[b + 2], vx = p[c] - p[d], vy = p[c + 1] - p[d + 1], vz = p[c + 2] - p[d + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.sqrt(x * x + y * y + z * z) || 1, k = (j * nx + i) * 3; n[k] = x / l; n[k + 1] = y / l; n[k + 2] = z / l; }
  }
}

/* ---------- Гонщик на сцене ---------- */
const RID = { m: {}, crest: [] };
class Flyer {
  constructor(house, body, up, mine) { this.house = house; this.body = body; this.up = up; this.mine = mine; this.cape = mine ? new Cape(13, 17, house + 1) : new Cape(8, 10, house * 3 + (body === 'f' ? 1 : 2)); this.pose = [0, 0, 0, 0]; this.M = M4.make(); this.pos = [0, 0, 0]; this.A = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; this.glow = 0; this.fly = [1, 0, 0, 0]; this.flash = [0, 0, 0, 0]; }
  /* pos — центр фигуры (кулаки чуть ниже), f — вперёд, u — вверх; o: { dt, t, speed, side, lift, boost, look, lean, tilt } */
  place(pos, f, u, o) {
    const x = V3.norm(V3.cross(u, f)), y = V3.cross(f, x); this.A = [x, y, f]; const S_ = RIDER_SCALE, at = V3.add(V3.add(pos, y, -0.52 * S_), f, -0.02 * S_); this.pos = at; this.c = pos; M4.frame(this.M, at, x, y, f, S_);
    const k = Math.min(1, o.dt * 7), P = this.pose; P[0] += ((o.lean || 0) - P[0]) * k; P[1] += ((o.look || 0) - P[1]) * k; P[2] += ((o.tilt || 0) - P[2]) * k; P[3] = o.t; this.glow += ((o.boost || 0) - this.glow) * Math.min(1, o.dt * 6); this.fly = [0.5 + 1.2 * this.glow, (o.side || 0) * 0.5, (o.lift || 0) * 0.4, o.t];
    const v = Math.min(17, 4 + o.speed * 0.17) * (1 + 0.25 * this.glow), w = [0, 1, 2].map((i) => -f[i] * v + x[i] * (o.side || 0) * 5 - y[i] * (o.lift || 0) * 4 + y[i] * 0.9); this.near = o.near !== false; if (this.near) this.cape.update(o.dt, this.A, w, o.t, P); else this.cape.fresh = true;
  }
}
const bodyJob = {}, loadBody = (k) => bodyJob[k] || (bodyJob[k] = readBody(k).catch((e) => { delete bodyJob[k]; throw e; }));
const bodyOf = (b) => RID.m['rider_' + b] || RID.m[b === 'f' ? 'rider_m' : 'rider_f']; // пока второй гонщик в пути, все летят в облике первого
async function readBody(k) {
    const J = RID.info, A = 'assets/models/', [b, c, n] = await Promise.all([loadBin(A + k + '.bin.gz'), loadImage(A + k + '.webp'), loadImage(A + k + '_nrm.webp')]), j = J[k], v = j.v, src = new Uint8Array(b), out = new Uint8Array(v * 16);
    for (let i = 0; i < v; i++) { const d = i * 16; for (let q = 0; q < 6; q++) out[d + q] = src[i * 6 + q]; out[d + 6] = src[v * 6 + i * 2]; out[d + 7] = src[v * 6 + i * 2 + 1]; out[d + 8] = src[v * 8 + i * 2]; for (let q = 0; q < 4; q++) out[d + 12 + q] = src[v * 10 + i * 4 + q]; }
    const all = j.lod.reduce((x, y) => x + y, 0), idx = j.wide ? new Uint32Array(b.slice(v * 14, v * 14 + all * 4)) : new Uint16Array(b.slice(v * 14, v * 14 + all * 2)), buf = buffer(out), U = gl.UNSIGNED_SHORT;
    RID.m[k] = { m: vao([{ loc: 0, buf, n: 3, type: U, norm: true, stride: 16, off: 0 }, { loc: 1, buf, n: 2, type: gl.BYTE, norm: true, stride: 16, off: 6 }, { loc: 3, buf, n: 4, type: gl.UNSIGNED_BYTE, norm: true, stride: 16, off: 8 }, { loc: 2, buf, n: 2, type: U, norm: true, stride: 16, off: 12 }], idx), lod: j.lod, lo: j.lo, span: j.hi.map((h, i) => h - j.lo[i]), c: texImage(c), n: texImage(n) };
}
async function loadRiders(mine) { RID.info = await loadJSON('assets/models/models.json'); await Promise.all([loadBody('rider_' + mine), ...HOUSES.map(async (h, i) => { RID.crest[i] = texImage(await loadImage('assets/ui/' + h.id + '.webp')); })]); }
const loadDragon = () => loadBody('dragon'); // нужен только шестой гонке: едет в фоне
function riderPrograms() {
  PR.rider = program('гонщик', V_RIDER, F_RIDER); PR.gear = program('метла', V_GEAR, F_GEAR); PR.cape = program('плащ', V_CAPE, F_CAPE); PR.dragon = program('дракон', V_DRAGON, F_DRAGON);
  PR.riderD = program('гонщик, тень', V_RIDER, F_NONE); PR.gearD = program('метла, тень', V_GEAR, F_NONE); PR.capeD = program('плащ, тень', V_CAPE, F_NONE);
}
const lodCut = (R, l) => [R.lod[l], R.lod.slice(0, l).reduce((a, b) => a + b, 0)];
function drawFlyers(list, cam, mirror) {
  const seen = list.filter((f) => !f.hidden && ballSeen(f.c[0], f.c[1], f.c[2], 3)); if (!seen.length) return; const cull = 0; state(true, true, '', cull);
  const D = (f) => Math.hypot(f.c[0] - cam[0], f.c[1] - Math.abs(cam[1]), f.c[2] - cam[2]); use(PR.rider);
  for (const f of seen) { const R = bodyOf(f.body), d = D(f), l = mirror ? 2 : d < 9 ? 0 : d < 26 ? 1 : 2, [n, first] = lodCut(R, l); bind2D('tA', R.c); bind2D('tB', R.n); set(PR.rider, { uLo: R.lo, uSpan: R.span, uM: f.M, uPose: f.pose, uCloth: HOUSE_RGB[f.house], uMine: f.mine ? 1 : 0, uGlow: f.flash }); draw(R.m, n, first); }
  use(PR.gear); for (const f of seen) { const d = D(f); set(PR.gear, { uM: f.M, uFly: f.fly, uMagic: [...HOUSE_GLOW[f.house], f.glow], uLvl: f.up[0], uMine: f.mine ? 1 : 0 }); draw(broomFor(f.up, f.mine && d < 12 && !mirror)); }
  use(PR.cape); for (const f of seen) if (f.near) { bind2D('tA', RID.crest[f.house]); set(PR.cape, { uAt: [...f.pos, RIDER_SCALE], uCloth: HOUSE_RGB[f.house], uTrim: HOUSE_TRIM[f.house], uMagic: [...HOUSE_GLOW[f.house], f.glow], uMine: f.mine ? 1 : 0 }); draw(f.cape.m); }
}
/* Тень игрока на самом себе: небольшая карта вокруг фигуры */
function selfShadow(f) {
  const Z = Q.tier > 0 ? 1024 : 512; if (!RID.sh) RID.sh = target(Z, Z, { fmt: null, depth: 'shadow' }); const dir = W.sun, r = V3.norm(V3.cross([0, 1, 0], dir)), u = V3.cross(dir, r), fw = dir.map((v) => -v), V = M4.view(M4.make(), f.c, r, u, fw), P = M4.ortho(M4.make(), 2.1, 2.1, -4, 4), m = M4.mul(M4.make(), P, V), d = frame.data, keep = d.slice(0, 16);
  d.set(m, FO.selfm); d.set([1, 1 / Z, 0, 0], FO.selfi); d.set(m, 0); pushFrame(); into(RID.sh); state(true, true, '', 0); gl.clear(gl.DEPTH_BUFFER_BIT); const R = bodyOf(f.body), [n, first] = lodCut(R, 1);
  use(PR.riderD, { uLo: R.lo, uSpan: R.span, uM: f.M, uPose: f.pose }); draw(R.m, n, first); use(PR.gearD, { uM: f.M, uFly: f.fly }); draw(broomFor(f.up, false)); use(PR.capeD, { uAt: [...f.pos, RIDER_SCALE] }); draw(f.cape.m); d.set(keep, 0);
}
function drawDragon(D, cam, mirror) { // D: { M, c, flap:[фаза, размах, изгиб, 0], heat }
  if (!D || !ballSeen(D.c[0], D.c[1], D.c[2], 24)) return; const R = RID.m.dragon, [n, first] = lodCut(R, mirror || V3.len(V3.sub(D.c, cam)) > 160 ? 1 : 0); state(true, true, '', 0); bind2D('tA', R.c); bind2D('tB', R.n); use(PR.dragon, { uLo: R.lo, uSpan: R.span, uM: D.M, uFlap: D.flap, uHeat: D.heat }); draw(R.m, n, first);
}
