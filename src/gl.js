/* Тонкий слой над WebGL2: программы, буферы, текстуры, цели рендера, матрицы и загрузка ассетов.
   Никаких библиотек: всё, что нужно рендеру игры, — в этом файле. */

let gl = null;
const CAPS = { msaa: 0, aniso: 0, linearFloat: false, parallel: null };

/* ---------- Матрицы (по столбцам) и векторы ---------- */
const M4 = {
  make: () => new Float32Array(16),
  ident(o) { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; },
  mul(o, a, b) {
    for (let c = 0; c < 4; c++) {
      const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3];
      for (let r = 0; r < 4; r++) M4.t[c * 4 + r] = a[r] * x + a[r + 4] * y + a[r + 8] * z + a[r + 12] * w;
    }
    o.set(M4.t); return o;
  },
  t: new Float32Array(16),
  persp(o, tanY, aspect, n, f) { o.fill(0); o[0] = 1 / (tanY * aspect); o[5] = 1 / tanY; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; },
  ortho(o, w, h, n, f) { o.fill(0); o[0] = 1 / w; o[5] = 1 / h; o[10] = 2 / (n - f); o[14] = (f + n) / (n - f); o[15] = 1; return o; }, // w, h — половины рамки
  // камера из осей: r вправо, u вверх, f вперёд
  view(o, p, r, u, f) {
    o[0] = r[0]; o[4] = r[1]; o[8] = r[2]; o[12] = -V3.dot(r, p);
    o[1] = u[0]; o[5] = u[1]; o[9] = u[2]; o[13] = -V3.dot(u, p);
    o[2] = -f[0]; o[6] = -f[1]; o[10] = -f[2]; o[14] = V3.dot(f, p);
    o[3] = o[7] = o[11] = 0; o[15] = 1; return o;
  },
  // объект из осей: x вправо, y вверх, z вперёд, масштаб s
  frame(o, p, x, y, z, s) {
    s = s === undefined ? 1 : s;
    o[0] = x[0] * s; o[1] = x[1] * s; o[2] = x[2] * s; o[3] = 0; o[4] = y[0] * s; o[5] = y[1] * s; o[6] = y[2] * s; o[7] = 0;
    o[8] = z[0] * s; o[9] = z[1] * s; o[10] = z[2] * s; o[11] = 0; o[12] = p[0]; o[13] = p[1]; o[14] = p[2]; o[15] = 1; return o;
  },
  inv(o, m) {
    const a = m, b = [];
    const s0 = a[0] * a[5] - a[1] * a[4], s1 = a[0] * a[6] - a[2] * a[4], s2 = a[0] * a[7] - a[3] * a[4], s3 = a[1] * a[6] - a[2] * a[5], s4 = a[1] * a[7] - a[3] * a[5], s5 = a[2] * a[7] - a[3] * a[6];
    const c5 = a[10] * a[15] - a[11] * a[14], c4 = a[9] * a[15] - a[11] * a[13], c3 = a[9] * a[14] - a[10] * a[13], c2 = a[8] * a[15] - a[11] * a[12], c1 = a[8] * a[14] - a[10] * a[12], c0 = a[8] * a[13] - a[9] * a[12];
    const d = 1 / (s0 * c5 - s1 * c4 + s2 * c3 + s3 * c2 - s4 * c1 + s5 * c0);
    b[0] = a[5] * c5 - a[6] * c4 + a[7] * c3; b[1] = -a[1] * c5 + a[2] * c4 - a[3] * c3; b[2] = a[13] * s5 - a[14] * s4 + a[15] * s3; b[3] = -a[9] * s5 + a[10] * s4 - a[11] * s3;
    b[4] = -a[4] * c5 + a[6] * c2 - a[7] * c1; b[5] = a[0] * c5 - a[2] * c2 + a[3] * c1; b[6] = -a[12] * s5 + a[14] * s2 - a[15] * s1; b[7] = a[8] * s5 - a[10] * s2 + a[11] * s1;
    b[8] = a[4] * c4 - a[5] * c2 + a[7] * c0; b[9] = -a[0] * c4 + a[1] * c2 - a[3] * c0; b[10] = a[12] * s4 - a[13] * s2 + a[15] * s0; b[11] = -a[8] * s4 + a[9] * s2 - a[11] * s0;
    b[12] = -a[4] * c3 + a[5] * c1 - a[6] * c0; b[13] = a[0] * c3 - a[1] * c1 + a[2] * c0; b[14] = -a[12] * s3 + a[13] * s1 - a[14] * s0; b[15] = a[8] * s3 - a[9] * s1 + a[10] * s0;
    for (let i = 0; i < 16; i++) o[i] = b[i] * d;
    return o;
  },
};
const V3 = {
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  add: (a, b, k) => [a[0] + b[0] * (k === undefined ? 1 : k), a[1] + b[1] * (k === undefined ? 1 : k), a[2] + b[2] * (k === undefined ? 1 : k)],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
};

/* ---------- Программы ---------- */
// Имя сэмплера → блок текстур. До 15 — общие на кадр, с 16 — свои у каждого материала.
const UNITS = { tH: 0, tHf: 1, tN: 2, tNf: 3, tM: 4, tMf: 5, tLandC: 6, tLandN: 7, tKitC: 8, tKitN: 9, tSky: 10, tEnv: 11, tSunH: 12, tShadow: 13, tSelf: 14, tNoise: 15, tA: 16, tB: 17, tC: 18, tD: 19, tE: 20, tU: 21 };
const programs = [];
function program(name, vs, fs) {
  const p = gl.createProgram(), P = { name, p, u: null };
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; };
  P.vs = sh(gl.VERTEX_SHADER, vs); P.fs = sh(gl.FRAGMENT_SHADER, fs); P.src = [vs, fs];
  gl.linkProgram(p); programs.push(P);
  return P;
}
function finishProgram(P) {
  const p = P.p;
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const log = [P.vs, P.fs].map((s, i) => {
      const t = gl.getShaderInfoLog(s); if (!t || gl.getShaderParameter(s, gl.COMPILE_STATUS)) return '';
      const lines = P.src[i].split('\n'); return t.replace(/ERROR: 0:(\d+)/g, (m, n) => m + '  «' + (lines[n - 1] || '').trim().slice(0, 160) + '»').split('\n').slice(0, 3).join('\n');
    }).join('\n');
    throw new Error('Шейдер ' + P.name + ':\n' + (log.trim() || gl.getProgramInfoLog(p)));
  }
  P.u = {}; gl.useProgram(p);
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ''), loc = gl.getUniformLocation(p, a.name);
    if (!loc) continue; // из блока Frame
    if (UNITS[nm] !== undefined) { gl.uniform1i(loc, UNITS[nm]); continue; }
    const arr = a.size > 1, t = a.type;
    P.u[nm] = t === gl.FLOAT ? (arr ? (v) => gl.uniform1fv(loc, v) : (v) => gl.uniform1f(loc, v)) : t === gl.FLOAT_VEC2 ? (v) => gl.uniform2fv(loc, v) : t === gl.FLOAT_VEC3 ? (v) => gl.uniform3fv(loc, v) : t === gl.FLOAT_VEC4 ? (v) => gl.uniform4fv(loc, v)
      : t === gl.FLOAT_MAT4 ? (v) => gl.uniformMatrix4fv(loc, false, v) : (v) => gl.uniform1i(loc, v);
  }
  const b = gl.getUniformBlockIndex(p, 'Frame'); if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
  P.src = null;
}
let current = null;
function use(P, vals) {
  if (!P.u) finishProgram(P);
  if (current !== P) { gl.useProgram(P.p); current = P; }
  if (vals) set(P, vals);
  return P;
}
function set(P, vals) { for (const k in vals) { const f = P.u[k]; if (f) f(vals[k]); } }

/* ---------- Геометрия ---------- */
function buffer(data, target, usage) { const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(target || gl.ARRAY_BUFFER, b); gl.bufferData(target || gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); return b; }
/* attrs: [{ loc, buf, n, type, norm, int, stride, off, div }]; index — типизированный массив или буфер */
function vao(attrs, index) {
  const v = gl.createVertexArray(), m = { v, count: 0, type: 0, ib: null };
  let ib = null;
  if (index) { ib = index instanceof WebGLBuffer ? index : buffer(index, gl.ELEMENT_ARRAY_BUFFER); m.count = index.length || 0; m.type = index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT; m.ib = ib; }
  gl.bindVertexArray(v);
  for (const a of attrs) {
    gl.bindBuffer(gl.ARRAY_BUFFER, a.buf); gl.enableVertexAttribArray(a.loc);
    if (a.int) gl.vertexAttribIPointer(a.loc, a.n, a.type, a.stride || 0, a.off || 0); else gl.vertexAttribPointer(a.loc, a.n, a.type || gl.FLOAT, !!a.norm, a.stride || 0, a.off || 0);
    if (a.div) gl.vertexAttribDivisor(a.loc, a.div);
  }
  if (ib) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bindVertexArray(null);
  return m;
}
const STAT = { calls: 0, tris: 0 };
function draw(m, count, first, instances) {
  gl.bindVertexArray(m.v); const n = count === undefined ? m.count : count, bytes = m.type === gl.UNSIGNED_INT ? 4 : 2;
  STAT.calls++; STAT.tris += n / 3 * (instances || 1);
  if (instances !== undefined) { if (instances > 0) gl.drawElementsInstanced(gl.TRIANGLES, n, m.type, (first || 0) * bytes, instances); } else gl.drawElements(gl.TRIANGLES, n, m.type, (first || 0) * bytes);
}
let emptyVao = null;
function fullscreen() { if (!emptyVao) emptyVao = gl.createVertexArray(); gl.bindVertexArray(emptyVao); gl.drawArrays(gl.TRIANGLES, 0, 3); STAT.calls++; }
/* Сборка мешей из кода: вершины {p, n, uv, c}, где c — четыре байта на усмотрение шейдера */
class Mesher {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, uv, c) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]); this.c.push(c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : 255, c ? c[3] : 0); return this.count - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  grid(nu, nv, f) { // f(u, v) → [p, n, uv, c]; если n нет — посчитается
    const o = this.count;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const r = f(i / nu, j / nv); this.vert(r[0], r[1] || [0, 0, 0], r[2] || [i / nu, j / nv], r[3]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; this.i.push(a, b, d, a, d, c); }
    return o;
  }
  smooth(from, to) { // нормали по граням для вершин [from, to)
    const { p, n, i } = this; to = to === undefined ? this.count : to; from = from || 0;
    for (let k = from * 3; k < to * 3; k++) n[k] = 0;
    for (let t = 0; t < i.length; t += 3) {
      const [a, b, c] = [i[t] * 3, i[t + 1] * 3, i[t + 2] * 3]; if (i[t] < from || i[t] >= to) continue;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const k of [a, b, c]) { n[k] += x; n[k + 1] += y; n[k + 2] += z; }
    }
    for (let k = from * 3; k < to * 3; k += 3) { const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= l; n[k + 1] /= l; n[k + 2] /= l; }
    return this;
  }
  build(extra) {
    const n = this.count, d = new DataView(new ArrayBuffer(n * 36));
    for (let k = 0; k < n; k++) {
      const o = k * 36; for (let j = 0; j < 3; j++) { d.setFloat32(o + j * 4, this.p[k * 3 + j], true); d.setFloat32(o + 12 + j * 4, this.n[k * 3 + j], true); }
      d.setFloat32(o + 24, this.uv[k * 2], true); d.setFloat32(o + 28, this.uv[k * 2 + 1], true); for (let j = 0; j < 4; j++) d.setUint8(o + 32 + j, Math.max(0, Math.min(255, this.c[k * 4 + j])));
    }
    const b = buffer(d.buffer), S = 36;
    return vao([{ loc: 0, buf: b, n: 3, stride: S, off: 0 }, { loc: 1, buf: b, n: 3, stride: S, off: 12 }, { loc: 2, buf: b, n: 2, stride: S, off: 24 }, { loc: 3, buf: b, n: 4, type: gl.UNSIGNED_BYTE, stride: S, off: 32 }].concat(extra || []), n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i));
  }
}

/* ---------- Текстуры ---------- */
function bindTex(unit, target, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t); }
const bind2D = (name, t) => bindTex(UNITS[name], gl.TEXTURE_2D, t);
function texParams(target, o) {
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, o.nearest ? gl.NEAREST : o.mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(target, gl.TEXTURE_MAG_FILTER, o.nearest ? gl.NEAREST : gl.LINEAR);
  const w = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(target, gl.TEXTURE_WRAP_S, o.wrapS || w); gl.texParameteri(target, gl.TEXTURE_WRAP_T, w);
  if (o.mips && o.aniso && CAPS.aniso) gl.texParameterf(target, CAPS.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, CAPS.maxAniso));
}
function texImage(img, o) {
  o = Object.assign({ mips: true, repeat: false, aniso: 8, srgb: false }, o); const t = gl.createTexture(), T = gl.TEXTURE_2D; bindTex(31, T, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(T, 0, o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); if (o.mips) gl.generateMipmap(T); texParams(T, o);
  return t;
}
function texData(w, h, ifmt, fmt, type, data, o) { const t = gl.createTexture(), T = gl.TEXTURE_2D; bindTex(31, T, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(T, 0, ifmt, w, h, 0, fmt, type, data); if (o && o.mips) gl.generateMipmap(T); texParams(T, o || {}); return t; }
function texArray(size, imgs, srgb) { // imgs — картинки либо число пустых слоёв
  const t = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY, n = imgs.length || imgs; bindTex(31, T, t); gl.texStorage3D(T, Math.floor(Math.log2(size)) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, size, size, n);
  if (imgs.length) { imgs.forEach((im, i) => texLayer(t, size, i, im)); texMips(t); } return t;
}
function texLayer(t, size, i, im) {
  const T = gl.TEXTURE_2D_ARRAY; bindTex(31, T, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texSubImage3D(T, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); if (im.close) im.close();
}
function texMips(t) { const T = gl.TEXTURE_2D_ARRAY; bindTex(31, T, t); gl.generateMipmap(T); texParams(T, { mips: true, repeat: true, aniso: 8 }); }

/* ---------- Цели рендера ---------- */
function target(w, h, o) { // o: { fmt, depth: 'tex' | 'shadow' | true, mips, nearest }
  o = o || {}; const t = { w, h, tex: null, depth: null, fb: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
  if (o.fmt !== null) {
    const f = o.fmt || gl.RGBA16F; t.tex = gl.createTexture(); bindTex(31, gl.TEXTURE_2D, t.tex);
    const lv = o.mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1; gl.texStorage2D(gl.TEXTURE_2D, lv, f, w, h); texParams(gl.TEXTURE_2D, o);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  } else { gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); }
  if (o.depth === 'tex' || o.depth === 'shadow') {
    t.depth = gl.createTexture(); bindTex(31, gl.TEXTURE_2D, t.depth); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); const s = o.depth === 'shadow';
    texParams(gl.TEXTURE_2D, { nearest: !s }); if (s) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t.depth, 0);
  } else if (o.depth) { t.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rb); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return t;
}
function msaaTarget(w, h, samples, fmt) { // многовыборочная цель + обычная, в которую сводим
  const t = { w, h, samples, fb: gl.createFramebuffer(), rb: gl.createRenderbuffer(), rd: gl.createRenderbuffer(), out: target(w, h, { fmt, depth: 'tex' }) };
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
  gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t.rb);
  gl.bindRenderbuffer(gl.RENDERBUFFER, t.rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rd);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) { freeTarget(t); return null; }
  return t;
}
function resolve(t) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.out.fb); gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
function freeTarget(t) { if (!t) return; if (t.out) freeTarget(t.out); for (const k of ['rb', 'rd']) if (t[k]) gl.deleteRenderbuffer(t[k]); for (const k of ['tex', 'depth']) if (t[k]) gl.deleteTexture(t[k]); gl.deleteFramebuffer(t.fb); }
function into(t, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null); gl.viewport(0, 0, w || t.w, h || t.h); }

/* ---------- Состояние ---------- */
const S = { depth: null, write: null, blend: null, cull: null, a2c: null };
function state(depth, write, blend, cull, a2c) { // blend: '' | 'a' альфа (премультиплай) | '+' сложение | '*' умножение
  if (S.depth !== depth) { depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST); S.depth = depth; }
  if (S.write !== write) { gl.depthMask(write); S.write = write; }
  blend = blend || ''; if (S.blend !== blend) {
    if (!blend) gl.disable(gl.BLEND); else { gl.enable(gl.BLEND); if (blend === 'a') gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); else if (blend === '+') gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); else gl.blendFuncSeparate(gl.ZERO, gl.SRC_COLOR, gl.ZERO, gl.ONE); }
    S.blend = blend;
  }
  cull = cull || 0; if (S.cull !== cull) { if (!cull) gl.disable(gl.CULL_FACE); else { gl.enable(gl.CULL_FACE); gl.cullFace(cull > 0 ? gl.BACK : gl.FRONT); } S.cull = cull; }
  a2c = !!a2c; if (S.a2c !== a2c) { a2c ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); S.a2c = a2c; }
}

function initGL(canvas) {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('Нужен WebGL2');
  const full = gl.getExtension('EXT_color_buffer_float'), half = full || gl.getExtension('EXT_color_buffer_half_float');
  if (!half) throw new Error('Видеокарта не умеет HDR-цели (EXT_color_buffer_float)');
  gl.getExtension('OES_texture_float_linear'); CAPS.aniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (CAPS.aniso) CAPS.maxAniso = gl.getParameter(CAPS.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
  CAPS.parallel = gl.getExtension('KHR_parallel_shader_compile'); CAPS.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES); CAPS.msaa = s && s.length ? Math.max(...s) : 0;
  const d = gl.getExtension('WEBGL_debug_renderer_info'); CAPS.name = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '';
  gl.clearColor(0, 0, 0, 0); gl.depthFunc(gl.LEQUAL);
  return gl;
}
/* Дождаться параллельной сборки шейдеров, не вешая вкладку */
async function compileAll(onStep) {
  const left = new Set(programs.filter((P) => !P.u)); const total = left.size || 1;
  while (left.size) {
    for (const P of [...left]) if (!CAPS.parallel || gl.getProgramParameter(P.p, CAPS.parallel.COMPLETION_STATUS_KHR)) { finishProgram(P); left.delete(P); if (!CAPS.parallel) break; }
    current = null; if (onStep) onStep(1 - left.size / total); await new Promise((r) => setTimeout(r, 12));
  }
}

/* ---------- Загрузка ассетов ---------- */
/* Скачать и прочитать; обрыв посреди файла — тоже повод повторить. Первая попытка берёт то, что уже качает страница (EARLY в index.html) */
async function load(url, read) {
  let err; for (let k = 0; k < 4; k++) {
    if (k) await new Promise((r) => setTimeout(r, 300 * k));
    try { const early = !k && typeof EARLY === 'object' && EARLY[url]; if (early) delete EARLY[url]; const r = early ? await early : await fetch(url); if (r && r.ok) return await read(r); err = r ? r.status : 'сеть'; } catch (e) { err = e; }
  } throw new Error('Не загрузился ' + url + ': ' + err);
}
const loadBin = (url) => load(url, (r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
const loadJSON = (url) => load(url, (r) => r.json());
const bitmap = (blob) => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const loadImage = (url) => load(url, async (r) => bitmap(await r.blob()));
/* Составляющая из разностей с предыдущей вершиной (зигзаг, байтовые плоскости — tools/meshpack.py) → out[at + i·step]; вернёт, где кончилась */
function unDelta(a, o, n, planes, out, at, step) {
  let s = 0; for (let i = 0; i < n; i++) { let z = a[o + i] | a[o + n + i] << 8; if (planes > 2) z |= a[o + 2 * n + i] << 16; s += (z >> 1) ^ -(z & 1); out[at + i * step] = s; } return o + n * planes;
}
