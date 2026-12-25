/* Постобработка: сведение MSAA, море облаков, блум, лучи солнца, смаз скорости, дождь на стекле, плёнка (AgX) и цветокоррекция гонки. */

const DEPTH = `
uniform highp sampler2D tD; // глубина кадра
float farDepth(vec2 u) { float z = texture(tD, u).r; vec4 q = uIVP * vec4(u * 2. - 1., z * 2. - 1., 1.); return z >= 1. ? 1e5 : distance(q.xyz / q.w, uCam.xyz); }
`;
/* Море облаков: слой с рельефной кромкой, по которому шагает луч */
const F_CLOUD = HEAD + FRAME + LIGHT + DEPTH + `
in vec2 vU; out vec4 o; uniform sampler2D tNoise; uniform vec4 uSea; // уровень, размах, толщина, шагов
float puff(vec2 p, float lod) {
  float t = uCam.w * .0016, a = textureLod(tNoise, p / 2900. + t, lod * .4).r, b = textureLod(tNoise, ROT * p / 1150. - t, lod * .7).g, c = textureLod(tNoise, p / 410. + t * 3., lod).g, d = textureLod(tNoise, ROT * p / 130. - t * 5., lod).g;
  return clamp(a * 1.15 - .28, 0., 1.) * .55 + smoothstep(.15, .95, b) * .55 + (c - .5) * .30 + (d - .5) * .11;
}
void main() {
  vec4 q = uIVP * vec4(vU * 2. - 1., 1., 1.); vec3 d = normalize(q.xyz / q.w - uCam.xyz), e = uCam.xyz; float far = farDepth(vU), top = uSea.x + uSea.y, bot = uSea.x - uSea.z, t = 0., end = min(far, 9000.);
  if (e.y > top) { if (d.y > -.002) { o = vec4(0.); return; } t = (e.y - top) / -d.y; } else if (e.y < bot) { if (d.y < .002) { o = vec4(0.); return; } t = (bot - e.y) / d.y; }
  if (t > end) { o = vec4(0.); return; } float edge = smoothstep(8600., 2600., t);
  float a = 0., n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); vec3 c = vec3(0.); float g = max(dot(d, uSun.xyz), 0.), ph = .35 + 1.5 * pow(g, 6.) + 2.6 * pow(g, 40.); vec3 amb = irr(vec3(0., 1., 0.)) * 1.05, sun = uSunC.rgb / PI; int N = int(uSea.w); t += n * 6.;
  for (int i = 0; i < N; i++) {
    vec3 p = e + d * t; if (t > end || a > .985 || (d.y > 0. && p.y > top) || (d.y < 0. && p.y < bot)) break;
    float lod = clamp(log2(t / 260.), 0., 4.), h = uSea.x + uSea.y * puff(p.xz, lod), gap = p.y - h, st = clamp(gap * .55, 5. + t * .012, 90. + t * .08);
    if (gap < 0.) {
      float dn = clamp(-gap / 26., 0., 1.) * smoothstep(bot, bot + 30., p.y) * .055 * (.10 + 1.5 * smoothstep(.34, .74, textureLod(tNoise, p.xz / 170. + p.y * vec2(.0062, -.0047), lod).g)); st = 7. + t * .011;
      vec3 l = p + uSun.xyz * 34., l2 = p + uSun.xyz * 130.; float o1 = max(uSea.x + uSea.y * puff(l.xz, lod) - l.y, 0.), o2 = max(uSea.x + uSea.y * puff(l2.xz, lod + 1.) - l2.y, 0.), sh = exp(-o1 * .075 - o2 * .022), k = 1. - exp(-dn * st); k *= smoothstep(0., 40., end - t + 20.) * smoothstep(9., 34., t);
      float lo = clamp((p.y - bot) / (top - bot), 0., 1.); vec3 s = sun * sh * ph * 1.25 + amb * mix(.42, .86, lo) * (.55 + .45 * exp(-o1 * .03)); s = fog(s, p); c += (1. - a) * k * s; a += (1. - a) * k;
    }
    t += st;
  }
  o = vec4(c, a) * edge;
}`;
const F_LAY = HEAD + `in vec2 vU; out vec4 o; uniform sampler2D tA; void main() { o = texture(tA, vU); }`;
const F_DOWN = HEAD + `
in vec2 vU; out vec4 o; uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 d) { vec3 c = min(texture(tA, vU + d * uPx).rgb, vec3(40.)); return uFirst > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .35) : c; }
void main() { vec3 c = s(vec2(0.)) * .25 + (s(vec2(-1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)) + s(vec2(1.))) * .125 + (s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.)) + s(vec2(0., 2.))) * .0625; o = vec4(c, 1.); }`;
const F_UP = HEAD + `
in vec2 vU; out vec4 o; uniform sampler2D tA; uniform vec2 uPx; uniform float uK;
vec3 s(vec2 d) { return texture(tA, vU + d * uPx).rgb; }
void main() { vec3 c = s(vec2(0.)) * 4. + (s(vec2(1., 0.)) + s(vec2(-1., 0.)) + s(vec2(0., 1.)) + s(vec2(0., -1.))) * 2. + s(vec2(1.)) + s(vec2(-1.)) + s(vec2(1., -1.)) + s(vec2(-1., 1.)); o = vec4(c / 16. * uK, 1.); }`;
const F_RAY0 = HEAD + `
in vec2 vU; out vec4 o; uniform sampler2D tA; uniform vec4 uS;
vec3 src(vec2 u) { vec4 c = texture(tA, u); vec2 d = (u - uS.xy) * vec2(uS.z, 1.); return min(c.rgb, vec3(7.)) * (1. - clamp(c.a, 0., 1.)) * exp(-dot(d, d) * 5.); }
void main() { // у кромки источник размыт вдоль неё: солнце за кадром не тянет через экран резкий силуэт
  vec2 e = smoothstep(vec2(.12), vec2(.01), min(vU, 1. - vU)); if (max(e.x, e.y) < .01) { o = vec4(src(vU), 1.); return; }
  vec3 s = vec3(0.); float w = 0.; for (int i = -5; i <= 5; i++) { float f = float(i) / 5., k = 1.05 - f * f; s += src(clamp(vU + vec2(e.y * .22, e.x * .17) * f, .002, .998)) * k; w += k; } o = vec4(s / w, 1.);
}`;
const F_RAY = HEAD + `
in vec2 vU; out vec4 o; uniform sampler2D tA; uniform vec4 uS; uniform float uStep;
void main() { vec2 d = (uS.xy - vU) * uStep; const float n = .5; vec3 c = vec3(0.); float w = 0.; for (int i = 0; i < 9; i++) { float k = 1. - smoothstep(0., 1., (float(i) + .5) / 9.); c += texture(tA, vU + d * (float(i) + n)).rgb * k; w += k; } o = vec4(c / w, 1.); }`;
/* Глаз привыкает к свету: средняя яркость кадра плавно тянется к текущей */
const F_ADAPT = HEAD + `
in vec2 vU; out vec4 o; uniform sampler2D tA, tB; uniform float uRate;
void main() { float s = 0., w = 0.; for (int y = 0; y < 8; y++) for (int x = 0; x < 5; x++) { vec2 u = (vec2(x, y) + .5) / vec2(5., 8.); vec3 c = textureLod(tA, u, 0.).rgb; float k = 1.2 - abs(u.y - .45); s += log(max(dot(c, vec3(.2126, .7152, .0722)), 1e-3)) * k; w += k; } float l = s / w, p = texelFetch(tB, ivec2(0), 0).r; o = vec4(mix(p, l, uRate), 0., 0., 1.); }`;
const F_FINAL = HEAD + `
in vec2 vU; out vec4 o; uniform sampler2D tA, tB, tC, tD, tNoise; uniform vec4 uEye; uniform vec4 uG, uFxA, uFxB, uVan; uniform vec3 uTintC, uShad; uniform vec4 uFlash;
// uEye: привыкание — опорная яркость, сила, от, до
// uG: экспозиция, насыщенность, контраст, блум · uFxA: смаз, аберрация, виньетка, время · uFxB: лучи, дождь, соотношение сторон, холод
vec3 agx(vec3 v) {
  v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * v;
  v = clamp((log2(max(v, 1e-7)) + 12.47393) / 16.5, 0., 1.); vec3 x = v * v, y = x * x; return 15.5 * y * x - 40.14 * y * v + 31.96 * y - 6.868 * x * v + .4298 * x + .1191 * v - .00232;
}
vec3 agxOut(vec3 v) { return mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * v; }
vec3 h3(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
vec2 rain(vec2 u, float t) { // капли на стекле: сдвиг картинки
  vec2 r = vec2(0.); for (int l = 0; l < 3; l++) { float s = 7. + float(l) * 6.; vec2 g = u * vec2(s, s / uFxB.z * 1.0); vec2 c = floor(g); vec3 h = h3(c + float(l) * 17.); float life = fract(t * (.35 + .4 * h.z) + h.x), z = .30 * (1. - life) * (.4 + h.y); vec2 q = fract(g) - .5 - (h.xy - .5) * .6; q.y += life * life * .5; float d = length(q * vec2(1., .8)); r += normalize(q + 1e-4) * smoothstep(z, z * .4, d) * step(.72, h.z) * d * .16; } return r;
}
void main() {
  vec2 u = vU; if (uFxB.y > 0.) u += rain(vU, uFxA.w) * uFxB.y; vec2 d = u - uVan.xy; float r = length(d * vec2(uFxB.z, 1.)); vec3 c; float am = uFxA.x * smoothstep(.10, .75, r), n = h3(gl_FragCoord.xy + 17.3).x;
  if (am > .002) { c = vec3(0.); vec3 sum = vec3(0.); float sp = min(uFxA.y * 110., .5); for (int i = 0; i < 12; i++) { float k = (float(i) + .25 + .5 * n) / 12.; vec3 w = 1. + sp * (1. - 2. * k) * vec3(1., .1, -1.); c += texture(tA, u - d * k * am).rgb * w; sum += w; } c /= sum; } else c = texture(tA, u).rgb;
  vec3 b = texture(tB, u).rgb; c = mix(c, b, uG.w) + max(b - .9, 0.) * uG.w * .6; c += texture(tC, u).rgb * uFxB.x; c += uFlash.rgb * uFlash.a;
  c *= uG.x * clamp(pow(uEye.x / exp(texelFetch(tD, ivec2(0), 0).r), uEye.y), uEye.z, uEye.w); float l0 = dot(c, vec3(.2126, .7152, .0722)); c *= mix(uShad, uTintC, smoothstep(.0, .55, l0 / (l0 + .35)));
  c = agx(c); c = clamp(c, 0., 1.); c = mix(c, c * c * (3. - 2. * c), uG.z); float l = dot(c, vec3(.2126, .7152, .0722)); c = l + (c - l) * uG.y; c = agxOut(c);
  float v = dot((vU - .5) * vec2(uFxB.z * 1.15, .92), (vU - .5) * vec2(uFxB.z * 1.15, .92)); c *= 1. - uFxA.z * smoothstep(.04, .42, v);
  vec3 g = h3(gl_FragCoord.xy + fract(uFxA.w) * 91.7) - .5; c += g * (.030 * (1. - l) + .004); o = vec4(clamp(c, 0., 1.), 1.);
}`;

const POST = { main: null, bloom: [], ray: [], w: 0, h: 0, eye: null, eyeSet: false };
function postPrograms() {
  PR.cloud = program('облака', V_FULL, F_CLOUD); PR.lay = program('наложение', V_FULL, F_LAY); PR.down = program('блум вниз', V_FULL, F_DOWN); PR.up = program('блум вверх', V_FULL, F_UP); PR.ray0 = program('лучи 0', V_FULL, F_RAY0); PR.ray = program('лучи', V_FULL, F_RAY); PR.adapt = program('привыкание', V_FULL, F_ADAPT); PR.final = program('плёнка', V_FULL, F_FINAL);
}
/* Цели под размер кадра. Меняются при повороте экрана и подстройке разрешения. */
function resizePost(w, h) {
  if (POST.w === w && POST.h === h) return; POST.w = w; POST.h = h;
  for (const t of [POST.main, POST.refl, POST.cloudT].concat(POST.bloom, POST.ray)) freeTarget(t); if (POST.fbC) gl.deleteFramebuffer(POST.fbC);
  const fmt = gl.RGBA16F, s = Math.min(Q.msaa, CAPS.msaa); POST.main = s > 1 ? msaaTarget(w, h, s, fmt) : null; CAPS.samples = POST.main ? s : 1;
  if (!POST.main) { POST.main = target(w, h, { fmt, depth: 'tex' }); POST.main.out = null; }
  POST.color = POST.main.out || POST.main; POST.fbC = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, POST.fbC); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, POST.color.tex, 0);
  POST.refl = target(Math.max(8, w * Q.reflect | 0), Math.max(8, h * Q.reflect | 0), { fmt, depth: true }); POST.cloudT = target(Math.max(8, w >> 1), Math.max(8, h >> 1), { fmt });
  POST.bloom = []; for (let i = 0, a = w >> 1, b = h >> 1; i < 6; i++, a >>= 1, b >>= 1) POST.bloom.push(target(Math.max(2, a), Math.max(2, b), { fmt }));
  POST.ray = [0, 1].map(() => target(Math.max(2, w >> 2), Math.max(2, h >> 2), { fmt }));
}
const overlay = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, POST.fbC); gl.viewport(0, 0, POST.w, POST.h); }; // рисовать поверх сведённого кадра
function drawClouds(level) {
  state(false, false, ''); into(POST.cloudT); bindTex(UNITS.tD, gl.TEXTURE_2D, POST.color.depth); use(PR.cloud, { uSea: [level, 118, 34, Q.tier > 0 ? 54 : 28] }); fullscreen();
  overlay(); state(false, false, 'a'); bind2D('tA', POST.cloudT.tex); use(PR.lay); fullscreen();
}
/* p: { van:[x,y], blur, ca, vig, time, sun:[x,y,видимость], rain, flash:[r,g,b,a] } */
function finish(p, cw, ch) {
  const B = POST.bloom, G = W.look.grade; state(false, false, ''); let src = POST.color.tex, sw = POST.w, sh = POST.h; use(PR.down);
  B.forEach((t, i) => { into(t); bind2D('tA', src); set(PR.down, { uPx: [1 / sw, 1 / sh], uFirst: i ? 0 : 1 }); fullscreen(); src = t.tex; sw = t.w; sh = t.h; });
  state(false, false, '+'); use(PR.up); for (let i = B.length - 1; i > 0; i--) { into(B[i - 1]); bind2D('tA', B[i].tex); set(PR.up, { uPx: [1 / B[i].w, 1 / B[i].h], uK: 0.92 }); fullscreen(); } state(false, false, '');
  if (!POST.eye) POST.eye = [0, 1].map(() => target(1, 1, { fmt: gl.RGBA16F, nearest: true }));
  into(POST.eye[1]); bind2D('tA', B[5].tex); bind2D('tB', POST.eye[0].tex); use(PR.adapt, { uRate: POST.eyeSet ? Math.min(1, (p.dt || 0.016) * 1.6) : 1 }); fullscreen(); POST.eye.reverse(); POST.eyeSet = true;
  const asp = POST.w / POST.h; let rays = p.sun ? G.rays * p.sun[2] : 0;
  if (rays > 0.01) { const S_ = [p.sun[0], p.sun[1], asp, 0]; into(POST.ray[0]); bind2D('tA', POST.color.tex); use(PR.ray0, { uS: S_ }); fullscreen(); use(PR.ray, { uS: S_ }); into(POST.ray[1]); bind2D('tA', POST.ray[0].tex); set(PR.ray, { uStep: 0.018 }); fullscreen(); into(POST.ray[0]); bind2D('tA', POST.ray[1].tex); set(PR.ray, { uStep: 0.108 }); fullscreen(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); bind2D('tA', POST.color.tex); bind2D('tB', B[0].tex); bind2D('tC', POST.ray[0].tex); bind2D('tD', POST.eye[0].tex);
  use(PR.final, { uEye: G.eye || [0.30, 0.5, 0.8, 1.9], uG: [G.ev * (p.ev || 1), G.sat * 1.3, 0.38 + (G.con - 1) * 2.6, G.bloom], uFxA: [p.blur || 0, p.ca || 0, p.vig === undefined ? 0.5 : p.vig, p.time || 0], uFxB: [rays * 0.5, p.rain || 0, asp, 0], uVan: [p.van ? p.van[0] : 0.5, p.van ? p.van[1] : 0.5, 0, 0], uTintC: G.tint, uShad: G.shad, uFlash: p.flash || [0, 0, 0, 0] }); fullscreen();
}
