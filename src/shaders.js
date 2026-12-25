/* Шейдеры мира: рельеф, лес, постройки, вода, небо и предрасчёты. Общие куски — FRAME (данные кадра), LIGHT (свет и туман). */

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow; precision highp sampler2DArrayShadow; precision highp usampler2D; precision highp samplerCube;
`;

/* ---------- Данные кадра и карта высот ---------- */
const FRAME = `
#define PI 3.14159265
layout(std140) uniform Frame {
  mat4 uVP, uIVP;
  vec4 uCam;    // место камеры, w — время
  vec4 uSun;    // направление НА солнце, w — ночь 0…1 (окна и лампы)
  vec4 uSunC;   // освещённость солнцем, w — вспышка молнии
  vec4 uSH[9];  // небо, сферические гармоники
  vec4 uFogA;   // плотность у земли, спад с высотой, уровень, воздушная дымка
  vec4 uFogB;   // оттенок дымки, w — предел
  vec4 uSky;    // cos и sin поворота панорамы, яркость неба, сырость
  vec4 uWN, uWF;// карты высот ближняя и дальняя: низ, размах, сторона, N
  vec4 uClip;   // отсечение отражения: знак, уровень; z — 1 в проходе отражения; w — волнение
  vec4 uView;   // ширина и высота цели, тангенсы половин угла
  mat4 uShM[2]; // тени построек
  vec4 uShI;    // слои этих теней (−1 — нет), z — шаг текселя
  mat4 uSelfM;  // тень самого игрока
  vec4 uSelfI;  // x — включена, y — шаг текселя
  vec4 uBlob[8];// гонщики: место и радиус пятна тени
};
const mat2 ROT = mat2(.8, .6, -.6, .8);
float hash1(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;
const HEIGHT = `
uniform usampler2D tH, tHf;
float hMap(usampler2D t, vec4 w, vec2 p) {
  vec2 q = (p / w.z + .5) * w.w - .5; vec2 b = floor(q), f = q - b; ivec2 i = ivec2(b), m = ivec2(int(w.w) - 1);
  vec4 h = vec4(texelFetch(t, clamp(i, ivec2(0), m), 0).r, texelFetch(t, clamp(i + ivec2(1, 0), ivec2(0), m), 0).r, texelFetch(t, clamp(i + ivec2(0, 1), ivec2(0), m), 0).r, texelFetch(t, clamp(i + ivec2(1, 1), ivec2(0), m), 0).r);
  return w.x + w.y * mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y) / 65535.;
}
bool isNear(vec2 p) { return max(abs(p.x), abs(p.y)) < uWN.z * .5; }
float ground(vec2 p) { return isNear(p) ? hMap(tH, uWN, p) : hMap(tHf, uWF, p); }
`;

/* ---------- Свет, тени, туман ---------- */
const LIGHT = `
uniform samplerCube tEnv; uniform sampler2D tSunH; uniform sampler2DArrayShadow tShadow;
vec3 pano(vec3 d) { return vec3(d.x * uSky.x + d.z * uSky.y, d.y, d.z * uSky.x - d.x * uSky.y); } // мир → панорама
vec3 irr(vec3 w) { // рассеянный свет неба, уже делён на пи
  vec3 n = pano(w);
  vec3 e = uSH[0].rgb * .282095 + .6667 * .488603 * (uSH[1].rgb * n.y + uSH[2].rgb * n.z + uSH[3].rgb * n.x)
    + .25 * (1.092548 * (uSH[4].rgb * n.x * n.y + uSH[5].rgb * n.y * n.z + uSH[7].rgb * n.x * n.z) + .315392 * uSH[6].rgb * (3. * n.z * n.z - 1.) + .546274 * uSH[8].rgb * (n.x * n.x - n.y * n.y));
  return max(e, vec3(.004)) * uSky.z * (1. + uSunC.w * 3.);
}
vec3 env(vec3 r, float rough) { return textureLod(tEnv, r, rough * 5.5).rgb * (1. + uSunC.w * 2.); }
vec3 fogColor(vec3 d) { d.y = max(d.y, .02); vec3 c = mix(textureLod(tEnv, d, 4.6).rgb, textureLod(tEnv, d, 2.6).rgb, .35); return c * uFogB.rgb * (1. + uSunC.w * 2.); }
float fogAmount(vec3 p) {
  vec3 v = p - uCam.xyz; float L = length(v), k = uFogA.y, a = exp(-max(uCam.y - uFogA.z, -4. / max(k, 1e-4)) * k), b = exp(-max(p.y - uFogA.z, -4. / max(k, 1e-4)) * k), dy = (p.y - uCam.y) * k;
  float g = uFogA.x * L * (abs(dy) > .01 ? (a - b) / dy : a) + uFogA.w * L;
  return min(1. - exp(-g), uFogB.w);
}
vec3 fog(vec3 c, vec3 p) { return mix(c, fogColor(normalize(p - uCam.xyz)), fogAmount(p)); }
float landVis(vec3 p) { // тень гор и леса: высота, ниже которой солнца нет
  vec2 u = p.xz / uWN.z + .5; if (max(abs(u.x - .5), abs(u.y - .5)) > .499) return 1.;
  float s = texture(tSunH, u).r; return smoothstep(-2.6, .6, p.y - s);
}
float kitVis(vec3 p, vec3 n) {
  float v = 1.; vec3 po = p + n * (.32 + .95 * (1. - clamp(dot(n, uSun.xyz), 0., 1.)));
  for (int i = 0; i < 2; i++) {
    float l = i == 0 ? uShI.x : uShI.y; if (l < 0.) continue;
    vec3 q = (uShM[i] * vec4(po, 1.)).xyz * .5 + .5;
    if (min(min(q.x, q.y), min(1. - q.x, 1. - q.y)) < .004 || q.z > 1.) continue;
    float s = 0., h = uShI.z * 1.1;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) s += texture(tShadow, vec4(q.xy + vec2(x, y) * h, l, q.z - .0006));
    v = min(v, s / 9.);
  }
  return v;
}
float blobVis(vec3 p) { // мягкие тени гонщиков вдоль луча солнца
  float v = 1.;
  for (int i = 0; i < 8; i++) { vec3 d = uBlob[i].xyz - p; float t = dot(d, uSun.xyz); if (t < .4 || t > 90. || uBlob[i].w <= 0.) continue; vec3 o = d - uSun.xyz * t; float r = uBlob[i].w + t * .035; v *= 1. - .62 * exp(-dot(o, o) / (r * r)) * exp(-t * .02); }
  return v;
}
float edgeOn(vec3 n, vec3 v) { return clamp(1. - dot(n, v), 0., 1.); } // 0 в лоб, 1 вскользь
float D_ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d + 1e-6); }
/* Полный свет: f0 — отражение в лоб, vis — видимость солнца, ao — затенение неба */
vec3 lit(vec3 alb, vec3 n, vec3 p, float rough, vec3 f0, float metal, float vis, float ao) {
  vec3 v = normalize(uCam.xyz - p); float nv = max(dot(n, v), .02), nl = dot(n, uSun.xyz);
  vec3 h = normalize(v + uSun.xyz), r = reflect(-v, n); float nh = clamp(dot(n, h), 0., 1.), vh = clamp(dot(v, h), 0., 1.), a = max(rough * rough, .02); nv = min(nv, 1.);
  vec3 F = f0 + (1. - f0) * pow(1. - vh, 5.), Fa = f0 + (max(vec3(1. - rough), f0) - f0) * pow(1. - nv, 5.);
  float k = a * .5, G = 1. / ((max(nl, 0.) * (1. - k) + k) * (nv * (1. - k) + k) * 4.);
  vec3 sun = uSunC.rgb * max(nl, 0.) * vis;
  float hor = clamp(1. + r.y * 1.6, 0., 1.), so = clamp(pow(nv + ao, exp2(-16. * rough - 1.)) - 1. + ao, 0., 1.);
  return alb * (1. - metal) * (sun / PI + irr(n) * ao) + sun * D_ggx(nh, a) * G * F + env(r, rough) * Fa * so * hor;
}
vec3 octN(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void clipAll(vec3 p) { if (uClip.x * p.y < uClip.y) discard; }
`;

/* ---------- Рельеф ---------- */
const V_LAND = HEAD + FRAME + HEIGHT + `
layout(location = 0) in uvec4 aG;    // узел сетки 0…32, z — юбка
layout(location = 4) in vec4 aI;     // угол плитки, сторона, начало морфа
out vec3 vP;
void main() {
  vec2 g = vec2(aG.xy); float c = aI.z / 32.; vec2 p = aI.xy + g * c;
  vec2 hp = p; float d = distance(vec3(p.x, ground(p), p.y), uCam.xyz), m = clamp((d - aI.w * .72) / (aI.w * .24), 0., 1.);
  p -= fract(g * .5) * 2. * c * m;
  float y = ground(p) - float(aG.z) * aI.z * .06;
  vP = vec3(p.x, y, p.y); gl_Position = uVP * vec4(vP, 1.);
}`;
const LAND_TEX = `
uniform sampler2D tN, tNf, tM, tMf, tNoise; uniform sampler2DArray tLandC, tLandN;
uniform float uRep[8]; uniform vec3 uTint[8];
vec4 landN(vec2 p) { return isNear(p) ? texture(tN, p / uWN.z + .5) : texture(tNf, p / uWF.z + .5); }
vec3 macro(vec2 p) { return isNear(p) ? texture(tM, p / uWN.z + .5).rgb : texture(tMf, p / uWF.z + .5).rgb; }
`;
const F_LAND = HEAD + FRAME + HEIGHT + LIGHT + LAND_TEX + `
in vec3 vP; out vec4 o;
uniform float uHigh;
void addTop(int l, float w, vec3 p, float far, vec4 dx, vec4 dy, inout vec3 c, inout vec3 nn) {
  float r = 1. / uRep[l]; vec2 u = p.xz * r; vec3 a = textureGrad(tLandC, vec3(u, l), dx.xz * r, dy.xz * r).rgb; vec3 n = textureGrad(tLandN, vec3(u, l), dx.xz * r, dy.xz * r).rgb;
  if (uHigh > .5 && far > .02) { float q = r * .173; vec2 u2 = ROT * p.xz * q; vec3 a2 = textureGrad(tLandC, vec3(u2, l), ROT * dx.xz * q, ROT * dy.xz * q).rgb; a = mix(a, a2, far * .62); }
  c += a * uTint[l] * w; nn += vec3(n.xy * 2. - 1., n.z) * w;
}
void addSide(int l, float w, vec3 p, vec3 N, vec4 dx, vec4 dy, inout vec3 c, inout vec3 nw, inout float rg) {
  float r = 1. / uRep[l]; vec2 b = pow(abs(N.xz), vec2(4.)); b /= b.x + b.y;
  if (b.x > .04) { vec2 u = vec2(p.z, -p.y) * r; vec2 gx = vec2(dx.z, -dx.y) * r, gy = vec2(dy.z, -dy.y) * r; c += textureGrad(tLandC, vec3(u, l), gx, gy).rgb * uTint[l] * w * b.x; vec3 n = textureGrad(tLandN, vec3(u, l), gx, gy).rgb; nw += vec3(0., n.y * 2. - 1., n.x * 2. - 1.) * w * b.x; rg += n.z * w * b.x; }
  if (b.y > .04) { vec2 u = vec2(p.x, -p.y) * r; vec2 gx = vec2(dx.x, -dx.y) * r, gy = vec2(dy.x, -dy.y) * r; c += textureGrad(tLandC, vec3(u, l), gx, gy).rgb * uTint[l] * w * b.y; vec3 n = textureGrad(tLandN, vec3(u, l), gx, gy).rgb; nw += vec3(n.x * 2. - 1., n.y * 2. - 1., 0.) * w * b.y; rg += n.z * w * b.y; }
}
void main() {
  clipAll(vP);
  vec4 nm = landN(vP.xz); vec3 N; N.xz = nm.xy * 2. - 1.; N.y = sqrt(max(1. - dot(N.xz, N.xz), .02)); vec3 mac = macro(vP.xz); float dist = distance(vP, uCam.xyz);
  vec3 q1 = texture(tNoise, vP.xz * .0023).rgb, q2 = texture(tNoise, ROT * vP.xz * .019).rgb, q3 = texture(tNoise, vP.xz * .13).rgb;
  float sl = N.y + (q2.g - .5) * .14 + (nm.z - .5) * .2, y = vP.y;
  float cliff = smoothstep(.82, .70, sl), hi = smoothstep(260., 460., y + (q1.r - .5) * 190.), stony = smoothstep(.94, .84, sl) * (1. - cliff);
  float snow = smoothstep(430., 560., y + (q1.g - .5) * 200. + (q2.g - .5) * 60.) * smoothstep(.60, .80, sl), shore = smoothstep(3.6, .9, y + (q2.r - .5) * 3.4), bed = smoothstep(.62, .86, mac.r + (q3.g - .5) * .2) * step(y, 260.);
  float wood = smoothstep(.18, .52, mac.b + (q3.g - .5) * .26 + (q2.r - .5) * .2), dry = smoothstep(.42, .72, q1.r * .75 + q2.r * .35 + hi * .45);
  float w[8]; float flat_ = (1. - cliff) * (1. - snow), low = flat_ * (1. - max(shore, bed * .7));
  w[0] = low * (1. - wood) * (1. - dry) * (1. - max(stony, hi) * .85); w[1] = low * (1. - wood) * dry * (1. - max(stony, hi) * .85); w[2] = low * wood; w[3] = low * (1. - wood) * max(stony, hi) * .85;
  float two = smoothstep(.35, .65, q1.g); w[4] = cliff * two; w[5] = cliff * (1. - two); w[6] = flat_ * max(shore, bed * .7); w[7] = snow * (1. - cliff * .8);
  float ar = smoothstep(1.12, .96, length((vP.xz - vec2(-770., 40.)) / vec2(96., 50.))); if (ar > 0.) { for (int i = 0; i < 8; i++) w[i] *= 1. - ar; float g = smoothstep(.40, .62, q2.r * .6 + q1.g * .5); w[0] += ar * (.35 + .65 * g); w[1] += ar * .65 * (1. - g); } // поле арены: стриженая трава с проплешинами
  // берём три главных слоя: четвёртый вычитаем, чтобы не было швов
  int id[4]; float v[4]; for (int i = 0; i < 4; i++) { id[i] = 0; v[i] = -1.; }
  for (int i = 0; i < 8; i++) { float x = w[i]; int k = i; for (int j = 0; j < 4; j++) if (x > v[j]) { float a = v[j]; int b = id[j]; v[j] = x; id[j] = k; x = a; k = b; } }
  float s4 = max(v[3], 0.), sum = 0.; for (int i = 0; i < 3; i++) { v[i] = max(v[i] - s4, 0.); sum += v[i]; }
  vec4 dx = vec4(dFdx(vP), 0.), dy = vec4(dFdy(vP), 0.); float far = smoothstep(25., 260., dist);
  vec3 c = vec3(0.), nt = vec3(0.), ns = vec3(0.); float rs = 0., side = 0.;
  for (int i = 0; i < 3; i++) { float x = v[i] / sum; if (x < .015) continue; if (id[i] == 4 || id[i] == 5) { addSide(id[i], x, vP, N, dx, dy, c, ns, rs); side += x; } else addTop(id[i], x, vP, far, dx, dy, c, nt); }
  float rough = clamp(nt.z + rs, .3, 1.);
  vec3 n = normalize(N + vec3(nt.x, 0., -nt.y) * .9 + ns * 1.1);
  c *= .74 + .52 * q1.r * .6 + .32 * q2.g * .7; c *= .80 + .40 * nm.z; // крупные пятна, светлые гребни
  float wet = max(smoothstep(1.4, .1, y), uSky.w * .7) * (1. - snow); c *= mix(1., .52, wet); rough = mix(rough, .32, wet);
  float ao = mac.g * mix(1., .55, wood * step(dist, 1e5)) * (.72 + .28 * nm.z * 2. * .5);
  float vis = landVis(vP + N * .4); if (isNear(vP.xz)) vis = min(vis, kitVis(vP, N)); vis *= blobVis(vP);
  vec3 col = lit(c, n, vP, rough, vec3(.03), 0., vis, ao);
  o = vec4(fog(col, vP), 1.);
}`;

/* ---------- Постройки ---------- */
const V_KIT = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec2 aN; layout(location = 2) in vec2 aU; layout(location = 3) in uvec4 aC;
uniform vec3 uLo, uSpan; uniform mat4 uM;
out vec3 vP, vN; out vec2 vU; out vec2 vL; flat out ivec2 vM;
vec3 octN(vec2 e) { vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.); return normalize(n); }
void main() { vec4 p = uM * vec4(uLo + aP * uSpan, 1.); vP = p.xyz; vN = mat3(uM) * octN(aN); vU = aU * 64.; vL = vec2(aC.zw) / 255.; vM = ivec2(aC.xy); gl_Position = uVP * p; }`;
const KIT_SURF = `
uniform sampler2DArray tKitC, tKitN; uniform vec3 uHouse[4];
mat3 frameUV(vec3 p, vec3 n, vec2 u) { vec3 a = dFdx(p), b = dFdy(p); vec2 c = dFdx(u), d = dFdy(u); vec3 x = cross(b, n), y = cross(n, a); vec3 t = x * c.x + y * d.x, s = x * c.y + y * d.y; float m = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-12)); return mat3(t * m, s * m, n); }
const vec3 LAMP = vec3(1., .52, .20);
`;
const F_KIT = HEAD + FRAME + LIGHT + KIT_SURF + `
in vec3 vP, vN; in vec2 vU, vL; flat in ivec2 vM; out vec4 o; uniform sampler2D tNoise;
void main() {
  clipAll(vP);
  vec3 n = normalize(vN), v = normalize(uCam.xyz - vP); if (dot(n, v) < 0. && vM.x == 9) n = -n;
  vec3 c = vec3(.1), f0 = vec3(.035), em = vec3(0.); float rough = .85, metal = 0., ao = vL.x; int m = vM.x;
  float lamp = vL.y * vL.y * 4.;
  if (m < 10) {
    vec3 t = vec3(vU.x, -vU.y, m); c = texture(tKitC, t).rgb; vec3 q = texture(tKitN, t).rgb; rough = clamp(q.z, .25, 1.); mat3 T = frameUV(vP, n, vU); n = normalize(T * vec3((q.xy * 2. - 1.) * 1.1, 1.));
    if (m == 9 && vM.y > 0) { c = uHouse[(vM.y - 1) & 3] * (.55 + .7 * c.r); rough = .8; }
    else { vec2 g = vP.xz * .06 + vP.y * vec2(.021, .043); float s = texture(tNoise, g).g, s2 = texture(tNoise, vec2(vP.x + vP.z, vP.y * .25) * .05).r; c *= (.62 + .62 * s) * (.8 + .4 * s2); if (m <= 2) c = mix(c, c * vec3(.62, .72, .45), smoothstep(.55, .8, s2) * .45 * smoothstep(.2, .9, ao)); }
  } else if (m == 14) { c = vec3(.09, .085, .08); rough = .42; metal = .7; f0 = vec3(.25); }
  else { // стекло: ночью светится тёплым, днём отражает небо
    float lt = float(vM.y - 1) / 250.; f0 = vec3(.06); rough = .12;
    if (vM.y == 252) { vec2 d = vU - 50.; float r = length(d), a = atan(d.x, d.y), k = smoothstep(.02, .0, abs(fract(a / 6.2832 * 12.) - .5) - .46) * step(.8, r) * step(r, .95); float h1 = smoothstep(.05, .0, abs(d.x * .5 - d.y * .87)) * step(r, .55) * step(0., d.x * .87 + d.y * .5), h2 = smoothstep(.035, .0, abs(d.x)) * step(r, .8) * step(0., d.y); c = mix(vec3(.75, .68, .5), vec3(.05), max(k, max(h1, h2))); em = c * vec3(1., .8, .5) * (.25 + 1.6 * uSun.w); rough = .4; }
    else { vec2 g = abs(fract(vU * vec2(2.2, 1.5)) - .5); float lead = smoothstep(.47, .49, max(g.x, g.y)); c = mix(vec3(.03, .035, .04), vec3(.02), lead); float fl = .85 + .15 * sin(uCam.w * 3. + float(vM.y) * 1.7) ; em = vec3(1., .56, .22) * lt * (1. - lead * .9) * mix(.55, 5.2, uSun.w) * fl; if (vM.y == 254) em = vec3(1., .75, .45) * 9.; }
  }
  em += c * LAMP * lamp * mix(.22, 2.6, uSun.w);
  float wet = uSky.w * .8; rough = mix(rough, rough * .45, wet * max(n.y, .3)); c *= mix(1., .62, wet);
  float vis = kitVis(vP, normalize(vN)) * landVis(vP + vec3(0., 3., 0.));
  o = vec4(fog(lit(c, n, vP, rough, mix(f0, c, metal), metal, vis, ao) + em, vP), 1.);
}`;
const V_DEPTH = HEAD + `
layout(location = 0) in vec3 aP; uniform vec3 uLo, uSpan; uniform mat4 uL; void main() { gl_Position = uL * vec4(uLo + aP * uSpan, 1.); }`;
const F_NONE = HEAD + `void main() {}`;

/* ---------- Лес: дальние деревья ---------- */
const V_IMP = HEAD + FRAME + `
layout(location = 4) in float aPage;  // страница по 64 дерева
uniform sampler2D tA; uniform vec3 uImp[3]; uniform vec4 uFade; // х — где начинается импостор, у — где он полный, z — дальность, w — рост
out vec3 vP; out vec2 vU; out vec3 vR, vUp, vF; out float vK; out float vD;
void main() {
  int id = int(aPage) * 64 + gl_InstanceID % 64; vec4 T = texelFetch(tA, ivec2(id & 511, id >> 9), 0);
  gl_Position = vec4(2., 2., 2., 1.); vP = vec3(0.); vU = vec2(0.); vR = vUp = vF = vec3(0.); vK = 0.; vD = 0.;
  int k = int(T.w); float s = (T.w - float(k)) * 4.; if (s < .05) return;
  int sp = k & 3; float yaw = float(k >> 2) / 64. * 2. * PI; vec3 m = uImp[sp], c = T.xyz + vec3(0., m.x * .5 * s, 0.), to = uCam.xyz - c; float d = length(to);
  if (d < uFade.x || d > uFade.z) return; to /= d; vD = clamp((d - uFade.x) / (uFade.y - uFade.x), 0., 1.);
  float th = atan(to.x, to.z) - yaw, el = to.y; int er = el < .25 ? 0 : el < .68 ? 1 : 2; float az = th / (2. * PI) * 8. + float((id * 7) & 15) / 15. * .5 - .25; int a = int(floor(az + .5)) & 7;
  vec3 r = normalize(vec3(to.z, 0., -to.x)), u = cross(to, r); vec2 q = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1 & 1));
  vec2 h = vec2(m.z * 160. / 272., m.z) * s; vP = c + r * (q.x * 2. - 1.) * h.x + u * (q.y * 2. - 1.) * h.y;
  vU = (vec2(float(a), float(sp * 3 + er)) + clamp(vec2(q.x, 1. - q.y), vec2(.004), vec2(.996))) / vec2(8., 9.); vR = r; vUp = u; vF = to; vK = float((id * 13) & 31) / 31.;
  gl_Position = uVP * vec4(vP, 1.);
}`;
const LEAF = `
vec3 leafLight(vec3 alb, vec3 n, vec3 p, float vis, float ao) { // хвоя: мягкий свет, просвет против солнца
  vec3 v = normalize(uCam.xyz - p); float nl = dot(n, uSun.xyz), w = clamp((nl + .35) / 1.35, 0., 1.), back = pow(max(dot(-v, uSun.xyz), 0.), 5.) * .8 + max(-nl, 0.) * .22;
  float sp = pow(max(dot(n, normalize(v + uSun.xyz)), 0.), 22.) * .05;
  return alb * (uSunC.rgb * vis * (w * w + back * vec3(.70, .72, .34)) / PI + irr(n) * ao) + uSunC.rgb * vis * sp;
}`;
const F_IMP = HEAD + FRAME + LIGHT + LEAF + `
in vec3 vP; in vec2 vU; in vec3 vR, vUp, vF; in float vK, vD; out vec4 o; uniform sampler2D tB, tC; uniform float uCut;
void main() {
  clipAll(vP);
  vec4 d = texture(tC, vU); float lod = clamp(textureSize(tC, 0).x > 0 ? log2(max(length(dFdx(vU)), length(dFdy(vU))) * 1280.) : 0., 0., 6.), a = clamp((d.g * (1. + lod * .22) - .42) * 2.4 + .5, 0., 1.);
  float h = hash1(gl_FragCoord.xy); if (vD < 1. && h > vD) discard;
  if (uCut > .5) { if (a < .5) discard; a = 1.; } else if (a < .06) discard;
  vec2 nn = d.rb * 2. - 1.; vec3 n = normalize(vR * nn.x + vUp * nn.y + vF * sqrt(max(1. - dot(nn, nn), .05)) + vec3(0., .25, 0.));
  vec3 c = texture(tB, vU).rgb; c = pow(c, vec3(2.2)) * mix(vec3(.56, .62, .92), vec3(.92, .80, .86), vK);
  float up = clamp((vP.y - uCam.y) * 0. + n.y * .5 + .5, 0., 1.);
  o = vec4(fog(leafLight(c, n, vP, landVis(vP), .35 + .65 * up), vP), a);
}`;
/* Ближние деревья: ствол и лапы карточками */
const V_TREE = HEAD + FRAME + `
layout(location = 0) in vec3 aP; layout(location = 1) in vec3 aN; layout(location = 2) in vec2 aU; layout(location = 3) in vec4 aC; layout(location = 4) in float aId;
uniform sampler2D tA; uniform vec4 uFade; out vec3 vP, vN; out vec2 vU; out vec3 vC; out float vD;
void main() {
  int id = int(aId); vec4 T = texelFetch(tA, ivec2(id & 511, id >> 9), 0); int k = int(T.w); float s = (T.w - float(k)) * 4., y = float(k >> 2) / 64. * 2. * PI, c = cos(y), q = sin(y);
  mat3 R = mat3(c, 0., -q, 0., 1., 0., q, 0., c); vec3 l = aP * s; float sw = aC.w / 255.; vec3 p = R * l + T.xyz;
  float t = uCam.w * 1.7 + float(id) * .7; p += (vec3(sin(t), sin(t * 1.7 + aP.x) * .4, cos(t * .8)) * .05 + vec3(sin(t * .6), 0., cos(t * .5)) * .02 * aP.y) * sw * s * (1. + 2. * uSky.w);
  vP = p; vN = R * aN; vU = aU; vC = aC.xyz / 255.; vD = 1. - clamp((distance(uCam.xyz, T.xyz + vec3(0., 5., 0.)) - uFade.x) / (uFade.y - uFade.x), 0., 1.);
  gl_Position = uVP * vec4(p, 1.);
}`;
const F_TREE = HEAD + FRAME + LIGHT + LEAF + KIT_SURF + `
in vec3 vP, vN; in vec2 vU; in vec3 vC; in float vD; out vec4 o; uniform sampler2D tB, tC; uniform float uCut;
void main() {
  float h = hash1(gl_FragCoord.xy); if (vD < 1. && 1. - h > vD) discard;
  vec3 n = normalize(vN), v = normalize(uCam.xyz - vP); float vis = landVis(vP + vec3(0., 1., 0.));
  if (vC.x < .5) { // лапа
    vec4 d = texture(tC, vU); float a = clamp((d.g - .40) * 2.6 + .5, 0., 1.); if (uCut > .5) { if (a < .5) discard; a = 1.; } else if (a < .06) discard;
    float f = gl_FrontFacing ? 1. : -1.; mat3 T = frameUV(vP, n * f, vec2(vU.x, -vU.y)); vec2 q = d.rb * 2. - 1.; vec3 m = normalize(T * vec3(q.x, q.y, 1.1)); m = normalize(m + vec3(0., .35, 0.));
    vec3 c = pow(texture(tB, vU).rgb, vec3(2.2)) * vec3(.46, .45, .56); o = vec4(fog(leafLight(c, m, vP, vis, vC.z), vP), a);
  } else { vec3 t = vec3(vU.x, -vU.y, 8.), c = texture(tKitC, t).rgb, q = texture(tKitN, t).rgb; mat3 T = frameUV(vP, n, vU); n = normalize(T * vec3((q.xy * 2. - 1.) * 1.3, 1.)); o = vec4(fog(lit(c * .9, n, vP, q.z, vec3(.03), 0., vis, vC.z), vP), 1.); }
}`;

/* ---------- Небо ---------- */
const V_FULL = HEAD + `out vec2 vU; void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); vU = p * .5 + .5; gl_Position = vec4(p, 1., 1.); }`;
const PANO = `
uniform sampler2D tSky;
vec3 panoTex(vec3 n) { float u = atan(-n.x, -n.z) / 6.2831853, v = (90. - degrees(asin(clamp(n.y, -1., 1.)))) / 96.; vec3 c = textureLod(tSky, vec2(fract(u + 1.), min(v, .9985)), 0.).rgb; return 4. * pow(c, vec3(2.2)); }
`;
const F_SKY = HEAD + FRAME + LIGHT + PANO + `
in vec2 vU; out vec4 o; uniform vec4 uDisk; // радиус (cos), яркость, гало, звёзды
void main() {
  vec4 q = uIVP * vec4(vU * 2. - 1., 1., 1.); vec3 d = normalize(q.xyz / q.w - uCam.xyz); vec3 c = panoTex(pano(d)) * uSky.z * (1. + uSunC.w * 3.);
  float s = dot(d, uSun.xyz); vec3 sc = normalize(uSunC.rgb + 1e-3); c += sc * (smoothstep(uDisk.x, uDisk.x + (1. - uDisk.x) * .3, s) * uDisk.y + pow(max(s, 0.), 900.) * uDisk.y * .06 + pow(max(s, 0.), 60.) * uDisk.z);
  if (uDisk.w > 0.) { vec3 g = floor(d * 260.); float r = fract(sin(dot(g, vec3(12.99, 78.23, 37.72))) * 43758.5), tw = .6 + .4 * sin(uCam.w * 3. + r * 90.); vec3 f = fract(d * 260.) - .5; c += vec3(.8, .9, 1.) * step(.9972, r) * smoothstep(.32, .0, length(f)) * tw * uDisk.w * smoothstep(.05, .35, d.y) * (1. - smoothstep(.9, .97, s)); }
  float horizon = smoothstep(.05, -.01, d.y); vec3 f = fogColor(d); c = mix(c, f, horizon * uFogB.w * clamp(uFogA.w * 9000., 0., 1.));
  if (d.y < -.01) c = f; float hf = uFogA.x * exp(-max(uCam.y - uFogA.z, 0.) * uFogA.y) / max(uFogA.y * max(d.y, .004), 1e-4); c = mix(c, f, (1. - exp(-hf)) * uFogB.w);
  o = vec4(c, 0.);
}`;
/* Кубическая карта неба для отражений; низ — земля гонки */
const F_CUBE = HEAD + PANO + `
in vec2 vU; out vec4 o; uniform float uFace; uniform vec4 uRot; uniform vec3 uGround;
void main() {
  vec2 p = vU * 2. - 1.; int f = int(uFace); vec3 d = f == 0 ? vec3(1., -p.y, -p.x) : f == 1 ? vec3(-1., -p.y, p.x) : f == 2 ? vec3(p.x, 1., p.y) : f == 3 ? vec3(p.x, -1., -p.y) : f == 4 ? vec3(p.x, -p.y, 1.) : vec3(-p.x, -p.y, -1.);
  d = normalize(d); vec3 n = vec3(d.x * uRot.x + d.z * uRot.y, max(d.y, .012), d.z * uRot.x - d.x * uRot.y); vec3 c = min(panoTex(normalize(n)) * uRot.z, vec3(6.)); c = mix(c, uGround, smoothstep(.0, -.22, d.y)); o = vec4(c, 1.);
}`;

/* ---------- Предрасчёты на видеокарте ---------- */
const F_NORM = HEAD + `
in vec2 vU; out vec4 o; uniform usampler2D tU; uniform vec4 uW; // низ, размах, сторона, N
float h(ivec2 i) { return float(texelFetch(tU, clamp(i, ivec2(0), ivec2(int(uW.w) - 1)), 0).r) / 65535. * uW.y; }
void main() {
  ivec2 i = ivec2(gl_FragCoord.xy); float c = uW.z / uW.w, a = h(i + ivec2(-1, -1)), b = h(i + ivec2(0, -1)), d = h(i + ivec2(1, -1)), e = h(i + ivec2(-1, 0)), f = h(i), g = h(i + ivec2(1, 0)), k = h(i + ivec2(-1, 1)), l = h(i + ivec2(0, 1)), m = h(i + ivec2(1, 1));
  vec3 n = normalize(vec3(-(d + 2. * g + m - a - 2. * e - k) / (8. * c), 1., -(k + 2. * l + m - a - 2. * b - d) / (8. * c)));
  float lap = (4. * f - b - e - g - l) / c, wide = 0.; for (int y = -3; y <= 3; y += 3) for (int x = -3; x <= 3; x += 3) wide += h(i + ivec2(x, y)); wide = (f - wide / 9.) / (c * 3.);
  o = vec4(n.xz * .5 + .5, clamp(.5 + lap * .35 + wide * .9, 0., 1.), 1.);
}`;
const F_SUNH0 = HEAD + `
in vec2 vU; out vec4 o; uniform usampler2D tU; uniform sampler2D tA; uniform vec4 uW, uStep; // xy — сдвиг uv, z — на сколько спускается луч
float h(ivec2 i) { return float(texelFetch(tU, clamp(i, ivec2(0), ivec2(int(uW.w) - 1)), 0).r) / 65535. * uW.y + uW.x; }
void main() { vec2 u = vU + uStep.xy; if (max(abs(u.x - .5), abs(u.y - .5)) > .5) { o = vec4(-500.); return; } ivec2 i = ivec2(u * uW.w); float t = max(max(h(i), h(i + ivec2(1, 0))), max(h(i + ivec2(0, 1)), h(i + ivec2(1, 1)))); t += 13. * smoothstep(.2, .6, texture(tA, u).b); o = vec4(t - uStep.z); }`;
const F_SUNH = HEAD + `
in vec2 vU; out vec4 o; uniform sampler2D tA; uniform vec4 uStep;
void main() { float a = texture(tA, vU).r; vec2 u = vU + uStep.xy; float b = max(abs(u.x - .5), abs(u.y - .5)) > .5 ? -500. : texture(tA, u).r - uStep.z; o = vec4(max(a, b)); }`;

/* ---------- Вода ---------- */
const WAVES = `
vec3 swell(vec2 p, float t, out vec3 n) { // зыбь: четыре волны, uClip.w — размах в метрах
  vec3 d = vec3(0.); vec2 g = vec2(0.); float A = uClip.w;
  vec4 K = vec4(.105, .17, .26, .41); vec2 D[4] = vec2[4](vec2(.93, .37), vec2(.6, .8), vec2(.98, -.2), vec2(.2, .98)); float a[4] = float[4](.52, .27, .14, .07);
  for (int i = 0; i < 4; i++) { float k = K[i], f = dot(D[i], p) * k - sqrt(9.8 * k) * t + float(i) * 1.7, s = sin(f), c = cos(f), q = a[i] * A; d += vec3(D[i].x * c * q * .8, s * q, D[i].y * c * q * .8); g += D[i] * (k * q * c); }
  n = vec3(-g.x, 1., -g.y); return d;
}`;
const V_WATER = HEAD + FRAME + HEIGHT + WAVES + `
layout(location = 0) in uvec4 aG; layout(location = 4) in vec4 aI; out vec3 vP; out vec2 vQ; out vec3 vS;
void main() { vec2 p = aI.xy + vec2(aG.xy) * aI.z / 32.; vec3 n = vec3(0., 1., 0.), d = vec3(0.); float far = distance(p, uCam.xz); if (uClip.w > .02) { float deep = smoothstep(.2, 6., -ground(p)); d = swell(p, uCam.w, n) * deep * (1. - smoothstep(500., 1500., far)); }
  vQ = p; vS = n; vP = vec3(p.x + d.x, d.y, p.y + d.z); gl_Position = uVP * vec4(vP, 1.); }`;
const F_WATER = HEAD + FRAME + HEIGHT + LIGHT + WAVES + `
in vec3 vP; in vec2 vQ; in vec3 vS; out vec4 o; uniform sampler2D tA, tB, tC, tNoise; uniform sampler2DArray tLandC; uniform vec4 uDeep, uShal; uniform vec2 uCalm; // спокойствие ряби, есть ли отражение
vec2 sl(sampler2D t, vec2 u) { return texture(t, u).rg * 2. - 1.; }
void main() {
  float t = uCam.w, d = distance(vP, uCam.xyz); vec2 p = vQ; vec3 v = normalize(uCam.xyz - vP);
  vec3 sn = vec3(0., 1., 0.); if (uClip.w > .02) { swell(p, t, sn); sn = mix(sn, vec3(0., 1., 0.), smoothstep(400., 1400., d)); }
  vec2 a = sl(tB, p / 41. + vec2(.013, .009) * t) + sl(tB, ROT * p / 67. - vec2(.008, .011) * t), b = sl(tC, p / 11.3 + vec2(-.03, .021) * t) + sl(tC, ROT * p / 5.7 + vec2(.05, .03) * t);
  float gust = .45 + .9 * texture(tNoise, p * .0017 + t * .002).r, near = exp(-d * .006); vec2 s = (a * mix(.055, .085, near) + b * .075 * near) * uCalm.x * gust; vec3 n = normalize(vec3(sn.x + s.x, 1., sn.z + s.y));
  float dep = max(vP.y - ground(p), 0.), nv = max(dot(n, v), .0);
  vec3 f = vec3(.02 + .98 * pow(edgeOn(normalize(mix(n, vec3(0., 1., 0.), .25)), v), 5.) * .96);
  // дно видно на мелководье, глубже — толща воды
  vec2 off = n.xz * min(dep, 3.) * .5; vec3 bot = texture(tLandC, vec3((p + off) / 3.4, 6.)).rgb * vec3(.8, .85, .75); vec3 il = irr(vec3(0., 1., 0.)); float vis = min(landVis(vP + vec3(0., .5, 0.)), kitVis(vP, vec3(0., 1., 0.))); vec3 sun = uSunC.rgb * max(uSun.y, .08) * vis / PI;
  float pathL = dep * (1. + 1. / max(v.y, .25)); vec3 tr = exp(-pathL * uShal.rgb); vec3 body = mix(uDeep.rgb * (il + sun * 1.4), bot * (il + sun) * .8, tr);
  float crest = clamp(vP.y / max(uClip.w, .1), 0., 1.); body += uDeep.rgb * crest * uClip.w * (sun * 2. + il) * .8;
  vec3 r = reflect(-v, n); r.y = abs(r.y) + .01; vec3 sky = env(normalize(r), .08 + .25 * (1. - near)), re = sky;
  if (uCalm.y > .5) { vec2 u = gl_FragCoord.xy / uView.xy; vec2 dd = vec2(n.x * .9 + n.z * .3, n.z) * mix(.20, .035, smoothstep(20., 900., d)); vec4 q = texture(tA, clamp(vec2(u.x + dd.x * .5, u.y + dd.y - sn.x * .02), vec2(.002), vec2(.998))); re = mix(sky, q.rgb, .93 * (1. - smoothstep(.15, .5, uClip.w) * .5)); }
  vec3 h = normalize(v + uSun.xyz); float al = mix(.0035, .02, 1. - near) + .012 * uClip.w; vec3 gl = uSunC.rgb * vis * D_ggx(max(dot(n, h), 0.), sqrt(al)) * .25 * (.02 + .98 * pow(edgeOn(v, h), 5.)) * smoothstep(0., .1, uSun.y + .05);
  vec3 c = mix(body, re, f) + min(gl, vec3(30.));
  // пена: кромка берега и гребни
  float fo = texture(tNoise, p * .09 + s * 1.5 + t * .012).b, fo2 = texture(tNoise, ROT * p * .21 - t * .01).b, wav = .5 + .5 * sin(dep * 5. - t * 1.3 + texture(tNoise, p * .03).r * 9.); float edge = smoothstep(1.1, .05, dep) * (.35 + .65 * wav);
  float cap = smoothstep(.55, 1., vP.y / max(uClip.w * .85, .2) + (fo - .3) * .5) * smoothstep(.15, .6, uClip.w); float foam = clamp(smoothstep(.12, .5, fo + fo2 * .6 + edge * .55 - .45) * edge + cap * (fo * 1.6 + .25), 0., 1.);
  float bv = blobVis(vP); c = mix(c * mix(1., bv, .6), (il * 1.05 + sun * 1.2) * .82 * bv, foam * .9);
  o = vec4(fog(c, vP), 1.);
}`;
