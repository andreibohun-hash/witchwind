/* Сцена: кадр целиком, показ гонки (события ядра → эффекты и звук), камеры погони, витрины и пролётов. */

const SC = { time: 0, flash: 0, shake: 0, kick: 0, tan: 0.76, vp: M4.make(), vpm: M4.make(), p: M4.make(), v: M4.make(), mir: M4.ident(M4.make()), aspect: 390 / 844 }; SC.mir[5] = -1;
function aimFrame(vp, e, time) { const f = frame.data; f.set(vp, FO.vp); M4.inv(f.subarray(16, 32), vp); f[32] = e[0]; f[33] = e[1]; f[34] = e[2]; f[35] = time; setPlanes(vp); }
/* Кадр. v: { eye, f, u, tan, time, dt, fly: [Flyer], me: Flyer|null, show, blur, ca, vig, van, rain, ev, crowd } */
function renderFrame(v) {
  const f = frame.data, L = W.look, F = v.f, Rt = V3.norm(V3.cross(F, v.u)), U = V3.cross(Rt, F), eye = v.eye, asp = SC.aspect, t = v.tan; M4.persp(SC.p, t, asp, 0.3, 16000); M4.view(SC.v, eye, Rt, U, F); M4.mul(SC.vp, SC.p, SC.v);
  STAT.calls = STAT.tris = 0; pickShadows(eye); f[FO.sunc + 3] = SC.flash; const fly = v.fly || [];
  for (let i = 0; i < 8; i++) { const q = fly[i]; if (q && !q.hidden) f.set([q.c[0], q.c[1], q.c[2], 0.55], FO.blob + i * 4); else f.set([0, 0, 0, 0], FO.blob + i * 4); }
  if (v.me && Q.tier > 0) { f.set(SC.vp, 0); bindWorld(); bindTex(UNITS.tSelf, gl.TEXTURE_2D, null); selfShadow(v.me); } else f.set([0, 0, 0, 0], FO.selfi); if (RID.sh) bindTex(UNITS.tSelf, gl.TEXTURE_2D, RID.sh.depth);
  // отражение в воде — тот же мир, перевёрнутый
  let refl = null; aimFrame(SC.vp, eye, v.time);
  if (eye[1] > 0 && Q.reflect > 0 && waterSeen(eye)) {
    M4.mul(SC.vpm, SC.vp, SC.mir); const e = [eye[0], -eye[1], eye[2]]; aimFrame(SC.vpm, e, v.time); f.set([1, 0.02, 1, L.swell], FO.clip); f.set([POST.refl.w, POST.refl.h, t * asp, t], FO.view); bindWorld(); pushFrame(); into(POST.refl); state(true, true, '', 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    drawFlyers(fly, e, true); if (v.show) v.show.props(e, true); drawLand(e, true); drawKits(e, true); drawTrees(e, true); drawSky(true); refl = POST.refl.tex;
  }
  aimFrame(SC.vp, eye, v.time); f.set([0, -1e4, 0, L.swell], FO.clip); f.set([POST.w, POST.h, t * asp, t], FO.view); bindWorld(); pushFrame(); into(POST.main); state(true, true, '', 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
  drawFlyers(fly, eye); if (v.show) { v.show.props(eye, false); drawDragon(v.show.dragon, eye); } drawKits(eye); drawLand(eye); drawTrees(eye); drawGrass(eye, F, t, asp, v.show ? 1 : 1.6); drawWater(eye, refl); drawSky();
  if (POST.main.out) resolve(POST.main); if (L.clouds) drawClouds(L.clouds);
  overlay(); bindTex(UNITS.tD, gl.TEXTURE_2D, POST.color.depth); if (v.show) v.show.glow(eye); flushRibbons(); drawPuffs(eye); if (v.show) v.show.glass(eye); drawAir(W.id, v.vel || [0, 0, 0], v.streak || 1);
  const s = W.sun, m = SC.vp, q = [0, 1, 2, 3].map((k) => m[k] * (eye[0] + s[0] * 1e4) + m[k + 4] * (eye[1] + s[1] * 1e4) + m[k + 8] * (eye[2] + s[2] * 1e4) + m[k + 12]), vis = q[3] > 0 ? clamp(V3.dot(s, F) * 2.2 - 0.4, 0, 1) : 0;
  finish({ sun: [q[0] / q[3] * 0.5 + 0.5, q[1] / q[3] * 0.5 + 0.5, vis], time: v.time, dt: v.dt, blur: v.blur || 0, ca: v.ca || 0, vig: v.vig, van: v.van, rain: v.rain || 0, ev: v.ev || 1, flash: [0.8, 0.9, 1, SC.flash * 0.06] }, cv.width, cv.height);
}

/* ---------- Место в мире по координатам трассы ---------- */
const ss = newSample();
function spot(T, d, x, y) { // → { p, r, u, t }
  sample(T, d, ss); const t = V3.norm([ss.tx, ss.ty, ss.tz]), r = V3.norm([ss.rx, 0, ss.rz]), u = V3.cross(r, t); return { p: [ss.px + r[0] * x + u[0] * y, ss.py + u[1] * y, ss.pz + r[2] * x + u[2] * y], r, u, t, w: ss.w, h: ss.h, k: ss.k, y0: ss.py };
}
const at3 = (s, x, y, z) => [s.p[0] + s.r[0] * x + s.u[0] * y + s.t[0] * z, s.p[1] + s.u[1] * y + s.t[1] * z, s.p[2] + s.r[2] * x + s.u[2] * y + s.t[2] * z];
const seek = (L, d) => { let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m].d < d) a = m + 1; else b = m; } return a; };
const ORB_RGB = { bolt: [1.6, 0.7, 2.6], shield: [0.5, 1.3, 2.6], gust: [2.6, 1.5, 0.5] };
const floorAt = (x, z) => Math.max(0, groundAt(x, z));

/* ---------- Показ гонки ---------- */
class RaceShow {
  constructor(g, opt) {
    this.g = g; this.opt = opt || {}; this.P = g.plan; const R = mulberry32(g.seed * 7 + g.opt.race), lv = g.opt.race + (g.opt.cup || 0) * 2;
    this.fly = g.racers.map((r) => new Flyer(r.house, r.body, r.me ? (g.opt.up || [0, 0, 0, 0]).slice() : [0, 1, 2, 3].map(() => clamp(Math.round(lv * 0.7 + (R() * 2 - 0.8)), 0, 5)), !!r.me));
    this.v = g.racers.map(() => ({ bank: 0, trail: [], wake: 0, f: [0, 0, 1], look: 0 })); this.cam = { x: g.me.x, y: g.me.y, bank: 0, bk: 0, after: 0, eye: [0, 0, 0], f: [0, 0, 1], u: [0, 1, 0], tan: SC.tan }; this.d = g.me.d; this.zaps = []; this.mist = 0; this.gone = new Map(); this.gates = []; this.dragon = null; this.face = 0; this.work = 0; this.last = null;
    const P = this.P, a = spot(P.T, P.start, 0, 0); if (!this.opt.bare) { this.gates.push({ d: P.start, s: a, m: gateFor(Math.min(a.w, 15), a.h) }); if (!P.T.closed) { const b = spot(P.T, P.finish, 0, 0); this.gates.push({ d: P.finish, s: b, m: gateFor(Math.min(b.w, 22), b.h), goal: true }); } else this.gates[0].goal = true; }
    if (g.race.id === 'r3') W.kits.train.at = [1240, 105, -300]; else W.kits.train.at = null;
  }
  free() { for (const f of this.fly) f.cape.free(); for (const q of this.gates) { gl.deleteVertexArray(q.m.v); gl.deleteBuffer(q.m.ib); } for (const q of P_.a) q.life = 0; W.kits.train.at = null; }
  /* Фигуры, шлейфы, постоянные эффекты. rem — недосчитанный физикой хвост времени */
  update(dt, t, rem) {
    const g = this.g, T = g.T, me = g.me; this.t = t; stepPuffs(dt); SC.flash *= Math.exp(-dt * 7); SC.shake *= Math.exp(-dt * 5.5); SC.kick *= Math.exp(-dt * 3.2);
    this.d = me.d + me.v * rem;
    g.racers.forEach((r, i) => {
      const f = this.fly[i], v = this.v[i], idle = g.t < 0 ? 1 : 0, bob = Math.sin(t * 1.9 + i * 1.7) * (idle * 0.16 + 0.05), s = spot(T, r.d + r.v * rem, r.x + r.vx * rem, r.y + r.vy * rem + bob), sp = Math.max(r.v, 26);
      const yaw = clamp(r.vx / sp, -0.6, 0.6) * 0.85 + Math.sin(t * 17) * r.spin * 0.30, pit = clamp(r.vy / sp, -0.5, 0.5) * 0.8 + idle * 0.05, want = clamp(r.vx * 0.055 + s.k * r.v * r.v * 0.014, -1.2, 1.2); v.bank += (want - v.bank) * Math.min(1, dt * 9);
      let a = v.bank + Math.sin(t * 13 + 1) * r.spin * 0.7; if (r.roll > 0) a += r.rollDir * 6.2832 * ease(clamp(1 - r.roll / CFG.rollTime, 0, 1));
      const F = V3.norm(V3.add(V3.add(s.t, s.r, yaw), s.u, pit)), up = V3.norm(V3.add(V3.add([0, 0, 0], s.u, Math.cos(a)), s.r, Math.sin(a))); v.f = F; v.s = s; v.p = s.p;
      const gap = r.d - this.d; f.hidden = !this.opt.wide && (gap < -14 || gap > 520); const nr = Math.abs(gap) < 55;
      f.place(s.p, F, up, { dt, t, speed: r.v, side: clamp(-r.vx * 0.05, -1, 1), lift: clamp(r.vy * 0.05, -1, 1), boost: clamp(r.boostK / 0.36, 0, 1.2), look: clamp(-(s.k * 22 + r.vx * 0.03), -0.7, 0.7) * 0.9, lean: 0.05 + clamp(r.boostK, 0, 0.5) * 0.45, tilt: v.bank * 0.5, near: nr }); f.flash[3] *= Math.exp(-dt * 5);
      // шлейф от хвоста метлы
      const tail = V3.add(V3.add(s.p, F, -1.25), up, -0.12), L = v.trail, h = L[0]; if (!h || Math.hypot(h[0] - tail[0], h[1] - tail[1], h[2] - tail[2]) > 0.9) { L.unshift([tail[0], tail[1], tail[2], Math.min(1, r.boostK / 0.3)]); if (L.length > 30) L.length = 30; } v.tail = tail; if (r.v < 5) L.length = Math.min(L.length, 2);
      if (f.hidden || !nr) return;
      if (r.boostK > 0.08 && P_.rng() < dt * 90) { const c = HOUSE_GLOW[r.house]; puff(2, V3.add(tail, jit3(0.12)), V3.add(V3.add([0, 0, 0], F, r.v * 0.55), jit3(4)), { life: 0.35 + P_.rng() * 0.3, size: 0.022, rgb: c.map((q) => q * 4), len: 0.03, drag: 1.5 }); }
      if (r.spin > 0 && P_.rng() < dt * 40) puff(0, V3.add(s.p, jit3(0.5)), V3.add([0, 0, 0], F, r.v * 0.6), { life: 0.7, size: 0.35, grow: 1.3, rgb: [0.5, 0.5, 0.52], a: 0.35 });
      if (s.p[1] < 5.5 && groundAt(s.p[0], s.p[2]) < -0.4 && r.v > 20) { v.wake += dt * r.v; while (v.wake > 1.1) { v.wake -= 1.1; const k = 1 - s.p[1] / 5.5, b = [s.p[0] - F[0] * 1.5, 0.1, s.p[2] - F[2] * 1.5]; for (const sd of [1, -1]) puff(7, V3.add(b, s.r, sd * 0.3), V3.add(V3.add([0, 2.2 + 3.4 * k * P_.rng(), 0], s.r, sd * (1.5 + 2 * P_.rng())), F, r.v * 0.25), { life: 0.55, size: 0.05 + 0.07 * k, rgb: [1, 1, 1], a: 0.85 * k, up: -9, len: 0.035 }); if (P_.rng() < 0.6) puff(0, b, [0, 0.8, 0], { life: 0.9, size: 0.4, grow: 1.6, rgb: [0.9, 0.95, 1], a: 0.22 * k }); } }
    });
    this.weather(dt); this.beasts(dt);
    for (const z of this.zaps) z.t -= dt; this.zaps = this.zaps.filter((z) => z.t > 0); for (const [k, q] of this.gone) if ((q.t += dt) > 0.5) this.gone.delete(k);
  }
  weather(dt) { // туман клочьями, листья, пар поезда, брызги под смерчами
    const g = this.g, id = g.race.id, T = g.T, d = this.d; this.mist += Math.max(g.me.v, 6) * dt;
    const M = { r2: [15, 0.20, 9], r4: [30, 0.10, 8], r5: [26, 0.13, 10] }[id]; if (id === 'r6' && this.v[0].p && this.v[0].p[1] > 285 && this.v[0].p[1] < 410 && P_.rng() < dt * 22) { const s = spot(T, d + 25 + P_.rng() * 60, jit(13), jit(8)); puff(0, s.p, [jit(1), jit(0.5), jit(1)], { life: 2.4, size: 2.5 + P_.rng() * 4, grow: 0.8, rgb: [1.05, 1.0, 1.0], a: 0.20, spin: 0.3 }); } if (M) while (this.mist > M[0]) { this.mist -= M[0]; const s = spot(T, d + 60 + P_.rng() * 90, jit(20), 0), y = floorAt(s.p[0], s.p[2]) + 2 + P_.rng() * 9; puff(0, [s.p[0], Math.min(y, s.p[1] + 6), s.p[2]], [jit(0.6), 0.1, jit(0.6)], { life: 6, size: M[2] * (0.6 + P_.rng() * 0.7), grow: 0.4, rgb: [1, 1, 1], a: M[1], spin: 0.15 }); }
    if ((id === 'r2' || id === 'r1') && P_.rng() < dt * (id === 'r2' ? 16 : 4)) { const s = spot(T, d + 12 + P_.rng() * 50, jit(9), 4 + jit(6)); if (groundAt(s.p[0], s.p[2]) > 1) puff(5, s.p, [jit(1.4), -0.9, jit(1.4)], { life: 5, size: 0.10 + P_.rng() * 0.07, rgb: [[0.42, 0.20, 0.03], [0.50, 0.30, 0.04], [0.30, 0.10, 0.03]][(P_.rng() * 3) | 0], sway: 5, spin: 7 }); }
    const tr = W.kits.train; if (id === 'r3' && tr.at) { const k = clamp((d - 1240) / 1000, 0, 1), x = lerp(1262, 700, k); tr.at = [x, lerp(95, 104, clamp((x - 800) / 378, 0, 1)), -300]; if (k > 0 && k < 1 && P_.rng() < dt * 34) puff(0, [x + 1.5, tr.at[1] + 5.4, -300], [6 + jit(1), 5, jit(1.2)], { life: 4.5, size: 0.9, grow: 1.5, rgb: [0.95, 0.95, 0.97], a: 0.55, drag: 0.5, up: 0.6 }); }
    for (let i = seek(this.P.obst, d); i < this.P.obst.length; i++) { const o = this.P.obst[i]; if (o.d > d + 170) break; if ((o.kind === 'spout' || o.kind === 'tentacle') && P_.rng() < dt * 26) { const s = spot(T, o.d, obstX(o, g.t), 0), a = P_.rng() * 6.28, R = o.r * 1.1; puff(7, [s.p[0] + Math.cos(a) * R, 0.3, s.p[2] + Math.sin(a) * R], [Math.cos(a) * 5, 5 + P_.rng() * 7, Math.sin(a) * 5], { life: 1, size: 0.12, rgb: [1, 1, 1], a: 0.8, up: -11, len: 0.04 }); if (P_.rng() < 0.35) puff(0, [s.p[0], 1.5, s.p[2]], [Math.cos(a) * 3, 1.5, Math.sin(a) * 3], { life: 1.6, size: 1.6, grow: 2, rgb: [0.9, 0.95, 1], a: 0.35 }); } }
  }
  beasts(dt) { // дракон рассвета: летит впереди, разворачивается и дышит огнём
    const g = this.g; if (!g.race.dragon) return; const hot = g.fires.some((z) => z.t > -z.len), z = g.fires[g.fires.length - 1]; this.face += ((hot ? 1 : 0) - this.face) * Math.min(1, dt * 3.4);
    const D = this.dragon || (this.dragon = { M: M4.make(), c: [0, 0, 0], flap: [0, 1, 0, 0], heat: 0, x: 0, on: false }), dd = g.dragonD || this.d + 260; D.x += (((z && hot ? z.x : Math.sin(this.t * 0.5) * 5)) - D.x) * Math.min(1, dt * 1.6);
    const far = clamp((dd - this.d - 90) / 170, 0, 1), s = spot(g.T, dd, D.x, 7.5 + Math.sin(this.t * 0.9) * 1.5 + far * 26); D.flap[0] += dt * (5.2 - this.face * 1.2); D.flap[2] = Math.sin(this.t * 0.6) * 0.3; D.heat += ((z && hot ? (z.t > 0 ? 0.35 : 1) : 0) - D.heat) * Math.min(1, dt * 6);
    const a = this.face * Math.PI, f = V3.norm(V3.add(V3.add(V3.add([0, 0, 0], s.t, Math.cos(a)), s.r, Math.sin(a)), s.u, -0.22 * this.face)), x = V3.norm(V3.cross(V3.norm(V3.add(s.u, s.r, Math.sin(a) * 0.5)), f)), y = V3.cross(f, x); D.c = s.p; M4.frame(D.M, s.p, x, y, f, 1); D.f = f; D.mouth = V3.add(V3.add(s.p, f, 14.6), y, -0.6);
    if (z && z.t <= 0 && z.t > -z.len) { const back = spot(g.T, dd - 40, z.x, -0.5), dir = V3.norm(V3.sub(back.p, D.mouth)), base = V3.add([0, 0, 0], s.t, g.me.v); for (let i = 0; i < Math.min(12, dt * 330); i++) { const sp = 62 + P_.rng() * 22, vv = V3.add(V3.add(base, dir, sp), jit3(4)); puff(4, V3.add(V3.add(D.mouth, vv, P_.rng() * dt), jit3(0.4)), vv, { life: 0.55 + P_.rng() * 0.22, size: 0.8, grow: 6.5, rgb: [1, 1, 1], a: 0.75, spin: 3 }); } if (P_.rng() < dt * 60) puff(2, D.mouth, V3.add(V3.add(base, dir, 60), jit3(16)), { life: 0.9, size: 0.05, rgb: [6, 2.4, 0.5], len: 0.03 }); SC.shake = Math.max(SC.shake, 0.10); }
  }
  /* Камера погони: идёт по трассе за игроком, после финиша облетает его */
  chase(dt) {
    const g = this.g, r = g.me, T = g.T, c = this.cam, d = this.d, k = Math.min(1, dt * 8); c.x += (r.x - c.x) * k; c.y += (r.y - c.y) * Math.min(1, dt * 8); c.x = clamp(c.x, r.x - 0.6, r.x + 0.6); c.y = clamp(c.y, r.y - 1.1, r.y + 1.1); c.bk += (clamp(r.boostK / 0.36, 0, 1.3) - c.bk) * Math.min(1, dt * 5); c.bank += (this.v[0].bank - c.bank) * Math.min(1, dt * 5);
    const back = 5.2 + c.bk * 0.9 + (g.t < 0 ? 0.6 : 0), A = spot(T, d - back, c.x * 0.985, c.y * 0.94 + 1.72), B = spot(T, d + 17, c.x * 0.93, c.y * 0.80 + 0.75); let eye = A.p, look = B.p, up = V3.norm(V3.add(A.u, A.r, Math.sin(c.bank * 0.22)));
    if (r.fin) { c.after += dt; const s = this.v[0], q = ease(clamp(c.after / 2.6, 0, 1)), a = q * 2.5 + Math.max(0, c.after - 1.3) * 0.16, R = 5.2 + q * 0.9, h = lerp(1.72, 0.7, q); eye = V3.add(V3.add(V3.add(s.p, s.s.t, -Math.cos(a) * R), s.s.r, Math.sin(a) * R), [0, 1, 0], h); look = V3.mix(B.p, V3.add(s.p, [0, 1, 0], 0.10 - 0.75 * q - 1.15 * ease(clamp((c.after - 2.8) / 1.2, 0, 1))), ease(clamp(c.after / 0.5, 0, 1))); up = V3.norm(V3.mix(up, [0, 1, 0], q)); }
    eye[1] = Math.max(eye[1], floorAt(eye[0], eye[2]) + 1); const sh = SC.shake * 0.5; if (sh > 0.002) { const t = this.t * 60; eye = V3.add(eye, [Math.sin(t * 1.1) * sh, Math.sin(t * 1.37 + 2) * sh, Math.sin(t * 0.93 + 4) * sh], 0.5); look = V3.add(look, [Math.sin(t * 0.9) * sh, Math.cos(t * 1.2) * sh, 0], 1.4); }
    c.eye = eye; c.f = V3.norm(V3.sub(look, eye)); c.u = up; c.tan = lerp(0.755, 0.93, clamp(c.bk, 0, 1.1)) * (r.fin ? lerp(1, 0.80, ease(clamp(c.after / 2.6, 0, 1))) : 1); return c;
  }
  view(dt, cam) { // собрать описание кадра
    const g = this.g, r = g.me, c = cam || this.chase(dt), sp = clamp((r.v - 40) / 40, 0, 1), s = this.v[0].s; return { eye: c.eye, f: c.f, u: c.u, tan: c.tan, time: this.t, dt, fly: this.fly, me: cam ? null : this.fly[0], show: this, blur: cam || r.fin ? 0 : 0.012 + 0.030 * sp + 0.085 * clamp(c.bk, 0, 1) + SC.kick * 0.06, ca: cam ? 0 : 0.0012 + 0.002 * clamp(c.bk, 0, 1) + SC.kick * 0.003, van: [0.5, 0.56], vig: 0.5, rain: g.race.storm && !cam ? 0.28 : 0, vel: cam ? [0, 0, 0] : V3.add([0, 0, 0], s.t, r.v), streak: 1 + c.bk * 1.4 };
  }
  /* ---------- Предметы в основном проходе ---------- */
  props(cam, mirror) {
    const g = this.g, P = this.P, T = g.T, t = this.t, d0 = this.opt.wide ? this.d - 240 : this.d - 9, far = mirror ? 170 : 470, d1 = this.d + far, M = FX.m, m4 = this.m4 || (this.m4 = M4.make()), eyeY = Math.abs(cam[1]), PRP = PR.prop; state(true, true, '', 0); use(PRP, { uHouse: HOUSES4, uBend: [0, 0, 1, 0], uTone: [1, 1, 1, 1], uMagic: [1, 0.6, 0.2, 1] });
    const D = (p) => Math.hypot(p[0] - cam[0], p[1] - eyeY, p[2] - cam[2]), fade = (d) => clamp((far - d) / 60, 0, 1);
    const put = (mesh, p, x, y, z, sx, sy, sz, tone, magic, bend) => { const m = m4; m[0] = x[0] * sx; m[1] = x[1] * sx; m[2] = x[2] * sx; m[3] = 0; m[4] = y[0] * sy; m[5] = y[1] * sy; m[6] = y[2] * sy; m[7] = 0; m[8] = z[0] * sz; m[9] = z[1] * sz; m[10] = z[2] * sz; m[11] = 0; m[12] = p[0]; m[13] = p[1]; m[14] = p[2]; m[15] = 1; set(PRP, { uM: m, uTone: tone || [1, 1, 1, 1], uMagic: magic || [1, 0.6, 0.2, 1], uBend: bend || [0, 0, 1, 0] }); draw(mesh); };
    // кольца
    if (!mirror) for (let i = seek(P.rings, d0); i < P.rings.length && P.rings[i].d < d1; i++) {
      const q = P.rings[i], s = q.s || (q.s = spot(T, q.d, q.x, q.y)); if (this.gone.has('r' + i) || !ballSeen(s.p[0], s.p[1], s.p[2], 5)) continue; const near = i === g.me.nr, a = t * 0.35 + i, c = Math.cos(a), n = Math.sin(a), dim = q.lost ? 0.1 : 1, pulse = near ? 2.4 + Math.sin(t * 6) * 0.8 : 1.1;
      put(M.ring, s.p, V3.add(V3.add([0, 0, 0], s.r, c), s.u, n), V3.add(V3.add([0, 0, 0], s.r, -n), s.u, c), s.t, 1, 1, 1, [1, 1, 1, fade(D(s.p))], [1, 0.52, 0.14, dim * pulse]);
    }
    // монеты
    if (!mirror && !this.opt.wide) for (let i = seek(P.coins, d0); i < P.coins.length && P.coins[i].d < this.d + 260; i++) { const q = P.coins[i]; if (q.got) continue; const s = q.s || (q.s = spot(T, q.d, q.x, q.y)); if (!ballSeen(s.p[0], s.p[1], s.p[2], 1)) continue; const a = t * 2.6 + q.d * 0.05, x = V3.add(V3.add([0, 0, 0], s.r, Math.cos(a)), s.t, Math.sin(a)), z = V3.add(V3.add([0, 0, 0], s.r, -Math.sin(a)), s.t, Math.cos(a)); put(M.coin, V3.add(s.p, [0, 1, 0], Math.sin(t * 2 + q.d * 0.1) * 0.1), x, s.u, z, 1, 1, 1); }
    // препятствия
    for (let i = seek(P.obst, d0); i < P.obst.length && P.obst[i].d < d1; i++) {
      const o = P.obst[i]; if (o.kind === 'pier' || o.kind === 'ghost' || o.kind === 'spout') continue; const s = o.ax ? spot(T, o.d, obstX(o, g.t), o.y) : o.s || (o.s = spot(T, o.d, o.x, o.y)); if (!o.seed) { o.seed = 1 + ((o.d * 7.13) % 1); o.gy = groundAt(s.p[0], s.p[2]); o.top = s.y0 + s.h + 2 + o.seed * 5; }
      const f = fade(D(s.p)); if (f <= 0) continue; const tone = [1, 1, 1, f], up = [0, 1, 0], ya = o.seed * 40, X = [Math.cos(ya), 0, Math.sin(ya)], Z = [-Math.sin(ya), 0, Math.cos(ya)], seen = (r, y0, y1) => boxSeen(s.p[0] - r, y0, s.p[2] - r, s.p[0] + r, y1, s.p[2] + r);
      const pole = (mesh, H, deep, r, bend) => { const lo = Math.min(o.gy, 0) - deep, need = o.top - lo; if (!seen(r * 3 + (mesh === M.trunk ? 11 : 2), lo, o.top + (mesh === M.trunk ? 18 : 0))) return; const base = need > H ? lo : o.top - H; put(mesh, [s.p[0], base, s.p[2]], X, up, Z, r, need > H ? need / H : 1, r, tone, [0.5, 1, 0.8, 0.5], bend); };
      if (o.kind === 'column') { // руина в озере: капитель или облом наверху, цоколь у воды
        const k = o.r / 0.98, gy = Math.max(o.gy, -0.2); if (seen(o.r * 4, gy - 2, o.top + 2 * k)) { bind2D('tB', W.boughC); bind2D('tC', W.boughD); put(M.column[(o.d | 0) % 4][mirror || D(s.p) > (Q.tier > 1 ? 200 : 120) ? 1 : 0], [s.p[0], o.top, s.p[2]], X, up, Z, k, Math.max(k, (o.top - o.gy + 1) / COL_H), k, tone); if (D(s.p) < 320) put(M.plinth, [s.p[0], gy, s.p[2]], X, up, Z, k, k, k, tone); }
      }
      else if (o.kind === 'trunk') { bind2D('tB', W.boughC); bind2D('tC', W.boughD); pole(M.trunk, 60, 0.6, o.r); } else if (o.kind === 'spire') { // игла: верх у o.top, у земли или воды — осыпь
        const k = o.r / 1.04, gy = Math.max(o.gy, -0.25 * k); if (seen(o.r * 2.6, gy - 2, o.top + 2 * k)) { bind2D('tB', W.boughC); bind2D('tC', W.boughD); put(M.spire[(o.d | 0) % 2][mirror || D(s.p) > (Q.tier > 1 ? 190 : 110) ? 1 : 0], [s.p[0], o.top, s.p[2]], X, up, Z, k, Math.max(k, (o.top - o.gy + 2) / SPIRE_H), k, tone); if (D(s.p) < 260) put(M.scree, [s.p[0], gy, s.p[2]], X, up, Z, k, k, k, tone); }
      } else if (o.kind === 'tentacle') { if (seen(6, -4, o.top + 6)) put(M.tentacle, [s.p[0], Math.min(0, o.top - 34), s.p[2]], s.r, up, V3.add([0, 0, 0], s.t, -1), o.r / 1.0, 1, o.r / 1.0, tone, [0.4, 1, 0.7, 0.25], [2.4, t * 1.6 + o.seed * 9, 40, 0]); }
      else if (o.kind === 'rock') { if (ballSeen(s.p[0], s.p[1], s.p[2], o.r * 1.6)) { const b = Math.sin(t * 0.7 + o.seed * 20) * 0.35, a = t * 0.08 + o.seed * 30; bind2D('tB', W.boughC); bind2D('tC', W.boughD); put(M.rock[(o.d | 0) % 3], V3.add(s.p, up, b), [Math.cos(a), 0, Math.sin(a)], up, [-Math.sin(a), 0, Math.cos(a)], o.r, o.r, o.r, tone, [0.16, 0.62, 1, 1]); } }
      else if (o.kind === 'lamp') { if (ballSeen(s.p[0], s.p[1], s.p[2], 4)) { const b = Math.sin(t * 0.9 + o.seed * 20) * 0.2; put(M.lamp, V3.add(s.p, up, b - 0.4), X, up, Z, o.r / 1.6, o.r / 1.6, o.r / 1.6, tone); } }
      else if (o.kind === 'log') { const tilt = (o.seed - 1.5) * 0.16, x = V3.norm(V3.add(s.r, up, tilt)); put(M.log, s.p, x, V3.norm(V3.add(up, s.r, -tilt)), s.t, 1, o.r, o.r, tone); bind2D('tB', W.boughC); bind2D('tC', W.boughD); for (const sd of [-1, 1]) { const p = at3(s, sd * (s.w + 4.5 + o.seed), 0, 0.6 * sd), gy = groundAt(p[0], p[2]) - 0.6, top = Math.max(s.p[1] + 13, gy + 30); put(M.trunk, [p[0], Math.min(gy, top - 60), p[2]], X, up, Z, 1.15, 1, 1.15, tone); } }
      else if (o.kind === 'rope') put(M.rope, V3.add(s.p, up, -0.15), s.r, up, s.t, 1, 1, 1, tone);
    }
    // ворота
    for (const q of this.gates) for (const lap of T.closed ? [0, 1, 2] : [0]) { const d = q.d + lap * T.len; if (d < d0 - 20 || d > d1 + 200 || !ballSeen(q.s.p[0], q.s.p[1], q.s.p[2], 34)) continue; put(q.m, q.s.p, q.s.r, q.s.u, q.s.t, 1, 1, 1, [1, 1, 1, 1], [1, 0.55, 0.16, 1.2 + 0.5 * Math.sin(t * 2.2)]); break; }
  }
  /* ---------- Свечение ---------- */
  glow(cam) {
    const g = this.g, P = this.P, T = g.T, t = this.t, d = this.d, V = PR.veil, me = g.me, M = FX.m, m4 = this.m4 || (this.m4 = M4.make()); state(false, false, 'a', 0); use(V, { uBend: [0, 0, 1, 0], uK: [0, 0, 0, 0] });
    for (const q of this.gates) if (q.goal) for (const lap of T.closed ? [0, 1, 2] : [0]) { const dd = q.d + lap * T.len; if (lap === 0 && T.closed || dd < d - 8 || dd > d + 420) continue; const s = q.s; M4.frame(m4, s.p, V3.add([0, 0, 0], s.r, Math.min(s.w, 22) + 2.4), V3.add([0, 0, 0], s.u, s.h + 5), s.t); set(V, { uType: 4, uM: m4, uMagic: [2.6, 1.25, 0.35, 0.8] }); draw(M.curtain); break; }
    for (let i = seek(P.obst, d - 8); i < P.obst.length && P.obst[i].d < d + 330; i++) {
      const o = P.obst[i]; if (o.kind === 'lamp') { const s = o.s || (o.s = spot(T, o.d, o.x, o.y)); glow(s.p, 2.9, [2.6, 1.15, 0.32], 0.34); continue; }
      if (o.kind === 'rock' && o.s) { glow(V3.add(o.s.p, [0, 1, 0], Math.sin(t * 0.7 + o.seed * 20) * 0.35 - o.r * 1.12), 2.4, [0.35, 1.3, 2.4], 0.42); continue; }
      if (o.kind === 'spout') { const s = spot(T, o.d, obstX(o, g.t), 0); M4.frame(m4, [s.p[0], -0.5, s.p[2]], [o.r, 0, 0], [0, 1, 0], [0, 0, o.r]); set(V, { uType: 3, uM: m4, uMagic: [1, 1, 1, 0.92], uBend: [5, 0, 90, 0] }); draw(M.spout); }
      if (o.kind === 'ghost') { const s = spot(T, o.d, obstX(o, g.t), o.y + Math.sin(t * 1.7 + o.phase * 9) * 0.25), z = V3.norm(V3.sub([cam[0], s.p[1], cam[2]], s.p)), x = V3.norm(V3.cross([0, 1, 0], z)); M4.frame(m4, V3.add(s.p, [0, 1, 0], 0.5), x, [0, 1, 0], z, o.r * 1.2); set(V, { uType: 2, uM: m4, uMagic: [0.55, 1.5, 1.7, 0.85] }); draw(M.ghost); glow(s.p, 4, [0.25, 0.9, 1.1], 0.30); }
    }
    // путеводная нить: по ней кольца и лучший поворот
    if (!me.fin && !this.opt.wide && g.t > -3) { const L = []; for (let k = 0; k <= 34; k++) { const dd = Math.floor((d + 20) / 5.4) * 5.4 + k * 5.4; if (dd > P.finish - 4) break; const q = P.line(dd), s = spot(T, dd, q.x, q.y); L.push([s.p[0], s.p[1], s.p[2], 0.20 + k * 0.006, 0.60 * Math.min(1, k / 5) * Math.min(1, (34 - k) / 12)]); } ribbon(cam, L, [2.2, 1.15, 0.35], 2, 0); }
    // шлейфы
    g.racers.forEach((r, i) => { const f = this.fly[i], v = this.v[i]; if (f.hidden || v.trail.length < 3) return; const c = HOUSE_GLOW[r.house].map((q) => q * q * 2.2 + 0.05), n = v.trail.length, L = [[...v.tail, 0.05, 0]]; v.trail.forEach((p, k) => { const e = 1 - k / n, m = r.me ? 0.55 : 0.62; L.push([p[0], p[1], p[2], (0.07 + 0.26 * (k / n) + 0.13 * p[3]) * (r.me ? 0.8 : 1), (0.08 + 0.95 * p[3]) * e * e * m]); }); ribbon(cam, L, c, 0, (i * 0.13) % 1); if (r.boostK > 0.06) glow(v.tail, 0.35 + r.boostK * 0.6, c, r.boostK * 1.2); });
    // молнии сфер
    for (const b of g.bolts) { const s = spot(T, b.d === undefined ? me.d : b.d, b.x, b.y), e = spot(T, (b.d || me.d) - 9, b.x, b.y), sd = (t * 25) | 0; zap(cam, s.p, e.p, 0.16, [1.5, 0.7, 2.8], 1.4, sd + b.from, 2); zap(cam, s.p, V3.add(e.p, jit3(1.5)), 0.09, [1.2, 0.8, 2.6], 0.9, sd * 3 + 5, 0); glow(s.p, 2.1, [1.6, 0.7, 2.8], 1.1); glow(s.p, 0.6, [4, 3.4, 5], 1.2); if (P_.rng() < 0.5) puff(2, s.p, V3.add(V3.add([0, 0, 0], s.t, 40), jit3(9)), { life: 0.4, size: 0.02, rgb: [3, 1.6, 5], len: 0.03 }); }
    // удары стихии: круг-предупреждение, затем разряд
    for (const z of g.strikes) if (z.t > 0) { const s = spot(T, z.d, z.x, 0), k = clamp(1 - z.t / 1.5, 0, 1); ribbon(cam, [[s.p[0], 0.2, s.p[2], 0.3 + 0.5 * k, 0.25 + 0.7 * k], [s.p[0], s.p[1] + 8, s.p[2], 0.25 + 0.4 * k, 0.3 + 0.6 * k], [s.p[0], s.p[1] + 60, s.p[2], 0.2, 0]], [0.8, 1.1, 2.4], 2, 0); for (const y of [-3, 0, 3]) { const q = { kind: 3, x: s.p[0], y: s.p[1] + y, z: s.p[2], size: z.r * (1.35 - 0.45 * k), rgb: [0.8, 1.2, 2.6], al: 0.3 + 0.9 * k, life: 1, full: 1, rot: 0, spin: 0, len: 0, tile: 0, ax: 0, ay: 1, az: 0 }; P_.now.push(q); } if (P_.rng() < 0.4 * k) zap(cam, V3.add(s.p, jit3(z.r)), V3.add(s.p, jit3(z.r)), 0.05, [0.9, 1.2, 2.6], 0.9, (t * 30) | 0, 0); }
    for (const z of this.zaps) { const al = clamp(z.t / z.full * 1.6, 0, 1) * (0.6 + 0.4 * Math.sin(z.t * 90)); zap(cam, z.a, z.b, z.w, z.rgb, 1.8 * al, z.seed + ((t * 18) | 0), z.forks); glow(z.b, z.w * 9, z.rgb, al); }
    // огненная полоса дракона
    for (const z of g.fires) if (z.t > 0) { const L = [], k = clamp(1 - z.t / 1.25, 0, 1); for (let i = 0; i <= 10; i++) { const s = spot(T, lerp(g.dragonD - 46, g.dragonD, i / 10), z.x, -1); L.push([...s.p, z.r * 0.75, (0.25 + 0.75 * k) * (0.7 + 0.3 * Math.sin(t * 22))]); } ribbon(cam, L, [3.2, 0.55, 0.10], 2, 0); }
    if (this.dragon && this.dragon.heat > 0.05) glow(this.dragon.mouth, 3 + 5 * this.dragon.heat, [4, 1.3, 0.25], this.dragon.heat * 0.9);
  }
  glass(cam) { // сферы с картинкой и щиты — поверх частиц
    const g = this.g, P = this.P, T = g.T, t = this.t, d = this.d, V = PR.veil, m4 = this.m4; state(false, false, 'a', 0); use(V, { uBend: [0, 0, 1, 0], uK: [1.6, 0, 0, 0] });
    for (let i = seek(P.orbs, d - 6); i < P.orbs.length && P.orbs[i].d < d + 300; i++) { const q = P.orbs[i]; if (i < g.me.no && q.d > d - 4 || this.gone.has('o' + i)) continue; const s = q.s || (q.s = spot(T, q.d, q.x, q.y)); if (!ballSeen(s.p[0], s.p[1], s.p[2], 2.4)) continue; const p = V3.add(s.p, [0, 1, 0], Math.sin(t * 1.8 + i * 2) * 0.16), z = V3.norm(V3.sub(cam, p)), x = V3.norm(V3.cross([0, 1, 0], z)), y = V3.cross(z, x), R = 1.55; M4.frame(m4, p, V3.add([0, 0, 0], x, R), V3.add([0, 0, 0], y, -R), z); bind2D('tA', FX.icon[q.kind]); set(V, { uType: 0, uM: m4, uMagic: [1, 1, 1, clamp((300 - (q.d - d)) / 50, 0, 1)] }); draw(M4 && FX.m.curtain); glow(p, 3.1, ORB_RGB[q.kind], 0.30); }
    g.racers.forEach((r, i) => { if (r.shield <= 0 || this.fly[i].hidden) return; const f = this.fly[i], k = Math.min(1, r.shield * 1.5) * (r.shield < 1.5 ? 0.6 + 0.4 * Math.sin(t * 16) : 1); M4.frame(m4, f.c, [1, 0, 0], [0, 1, 0], [0, 0, 1], r.me ? 1.28 : 1.5); set(V, { uType: 1, uM: m4, uMagic: [0.45, 1.1, 2.4, 0.75 * k * (r.me ? 0.42 : 1)], uK: [0, 0, 0, 0] }); draw(FX.m.ball); });
  }
  /* ---------- События ядра → зрелище ---------- */
  event(e) {
    const g = this.g, T = g.T, i = e.r === undefined ? 0 : e.r, v = this.v[i], f = this.fly[i], r = g.racers[i], me = i === 0, p = v.p || spot(T, r.d, r.x, r.y).p, vel = V3.add([0, 0, 0], v.f, r.v), G = HOUSE_GLOW[r.house], see = !f.hidden;
    const spray = (n, kind, at, sp, o, keep) => { for (let k = 0; k < n; k++) { const q = jit3(1), s = sp * (0.4 + 0.6 * P_.rng()); puff(kind, V3.add(at, q, 0.15), V3.add(V3.add([0, 0, 0], vel, keep === undefined ? 0.85 : keep), q, s), typeof o === 'function' ? o(k) : o); } };
    const wave = (at, n, size, grow, rgb, a, life) => { const q = puff(3, at, V3.add([0, 0, 0], vel, 1), { life: life || 0.4, size, grow, rgb, a: a * (me ? 0.32 : 0.6) }); q.ax = n[0]; q.ay = n[1]; q.az = n[2]; };
    if (e.t === 'go') { for (let k = 0; k < g.racers.length; k++) { const q = this.v[k]; if (q.p) for (let j = 0; j < 7; j++) puff(0, V3.add(V3.add(q.p, q.f, -1.5), jit3(0.5)), V3.add(jit3(2), q.f, -4), { life: 1.1, size: 0.5, grow: 2.2, rgb: [0.9, 0.92, 0.95], a: 0.35, drag: 1.4 }); } SC.kick = 0.6; }
    else if (e.t === 'boost' && see) { wave(p, v.f, 0.6, 9, G.map((c) => c * 2), 1.1); spray(me ? 34 : 14, 2, v.tail || p, 13, () => ({ life: 0.3 + P_.rng() * 0.4, size: 0.03, rgb: G.map((c) => c * 5), len: 0.035, drag: 1.2 }), 0.7); if (me) { SC.kick = 1; SC.shake = Math.max(SC.shake, 0.18); } }
    else if (e.t === 'ring') { const q = this.P.rings[e.n], s = q.s || spot(T, q.d, q.x, q.y); this.gone.set('r' + e.n, { t: 0 }); const k = Math.min(1, 0.4 + e.chain * 0.15); for (let j = 0; j < 30; j++) { const a = j / 30 * 6.2832, n = V3.add(V3.add([0, 0, 0], s.r, Math.cos(a)), s.u, Math.sin(a)); puff(2, V3.add(s.p, n, CFG.ringR), V3.add(V3.add(V3.add([0, 0, 0], vel, 1), n, 2 + P_.rng() * 6), jit3(2.5)), { life: 0.35 + P_.rng() * 0.3, size: 0.028, rgb: [5, 2.7 + k, 0.7], len: 0.018, drag: 1.2 }); } const w = puff(3, V3.add(s.p, s.t, 1.5), V3.add([0, 0, 0], vel, 1.12), { life: 0.26, size: CFG.ringR * 0.92, grow: 6, rgb: [2.6, 1.4, 0.42], a: 0.30 * k }); w.ax = s.t[0]; w.ay = s.t[1]; w.az = s.t[2]; SC.kick = Math.max(SC.kick, 0.25 + 0.1 * Math.min(4, e.chain)); }
    else if (e.t === 'miss') { const q = this.P.rings[e.n]; if (q) q.lost = true; }
    else if (e.t === 'coin') { const s = this.P.coins[e.n].s; if (s) { spray(9, 2, V3.mix(s.p, p, 0.6), 5, () => ({ life: 0.35, size: 0.03, rgb: [5, 3, 0.8], len: 0.03 }), 0.95); puff(1, p, V3.add([0, 0, 0], vel, 1), { life: 0.18, size: 1.1, rgb: [2.2, 1.3, 0.4], a: 0.45 }); } }
    else if (e.t === 'take') { this.gone.set('o' + e.n, { t: 0 }); }
    else if (e.t === 'orb' && see) { const c = ORB_RGB[e.kind]; wave(p, v.f, 0.8, 11, c, 1); spray(me ? 26 : 10, 2, p, 10, () => ({ life: 0.5, size: 0.035, rgb: c.map((x) => x * 2), len: 0.04, drag: 1.5 })); if (e.kind === 'gust') { wave(p, [0, 1, 0], 1.5, 40, [1.8, 1.5, 1.1], 0.8, 0.6); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.28; puff(0, p, V3.add([Math.cos(a) * 26, jit(3), Math.sin(a) * 26], vel, 0.95), { life: 0.5, size: 0.5, grow: 4, rgb: [1, 0.96, 0.88], a: 0.13, drag: 2 }); } } f.flash = [c[0], c[1], c[2], 0.9]; }
    else if (e.t === 'cast' && see) { puff(1, V3.add(p, v.f, 1.4), vel, { life: 0.25, size: 1.6, rgb: [1.6, 0.8, 2.8], a: 1.2 }); }
    else if (e.t === 'dodge' && see) { spray(22, 2, V3.add(p, v.f, 1), 16, () => ({ life: 0.45, size: 0.03, rgb: [3, 1.6, 5], len: 0.05 })); wave(p, v.f, 1, 8, [1.2, 0.7, 2.2], 0.9); }
    else if (e.t === 'block' && see) { wave(p, [0, 1, 0], 1.7, 6, [0.6, 1.4, 2.8], 1.2); spray(26, 2, p, 12, () => ({ life: 0.5, size: 0.035, rgb: [1.2, 2.8, 5.4], len: 0.04 })); if (me) SC.shake = Math.max(SC.shake, 0.3); }
    else if (e.t === 'hit') this.smash(e, p, vel, see, me, spray, wave, f);
    else if (e.t === 'shove' && see) spray(8, 0, p, 5, () => ({ life: 0.6, size: 0.4, grow: 2.4, rgb: [1, 0.97, 0.9], a: 0.3 }));
    else if (e.t === 'near') { spray(12, 2, p, 9, () => ({ life: 0.3, size: 0.02, rgb: [3, 3, 3], len: 0.05 })); }
    else if (e.t === 'bump') { spray(12, 2, p, 8, () => ({ life: 0.35, size: 0.022, rgb: [5, 3, 1.4], len: 0.03 })); SC.shake = Math.max(SC.shake, 0.22); }
    else if (e.t === 'edge' && me) { spray(10, groundAt(p[0], p[2]) > 0.5 ? 5 : 7, p, 5, () => ({ life: 1.1, size: 0.09, rgb: [0.25, 0.26, 0.08], a: 0.9, spin: 8, up: -2, len: 0.02 }), 0.6); }
    else if (e.t === 'strike') { const s = spot(T, e.d, e.x, 0), top = [s.p[0] + jit(50), s.p[1] + 260, s.p[2] + jit(50)]; this.zaps.push({ a: top, b: [s.p[0], 0.3, s.p[2]], w: 0.9, rgb: [1.7, 2.1, 3.6], t: 0.42, full: 0.42, seed: (e.d | 0) + 3, forks: 5 }); SC.flash = 1; const dd = Math.abs(e.d - this.d); SC.shake = Math.max(SC.shake, 0.5 * Math.exp(-dd / 90)); for (let k = 0; k < 14; k++) { const a = P_.rng() * 6.28; puff(7, [s.p[0], 0.4, s.p[2]], [Math.cos(a) * 7, 9 + P_.rng() * 12, Math.sin(a) * 7], { life: 1.1, size: 0.16, rgb: [1.2, 1.3, 1.5], up: -13, len: 0.04 }); } }
    else if (e.t === 'finish') { if (me) { this.party(p, vel); SC.kick = 0.8; } }
  }
  smash(e, p, vel, see, me, spray, wave, f) {
    if (me) { SC.shake = 0.75; SC.kick = 0.9; } if (!see) return; const by = e.by, stone = by === 'column' || by === 'spire' || by === 'rock' || by === 'pier', wood = by === 'trunk' || by === 'log' || by === 'rope';
    if (stone || wood) { spray(12, 0, p, 5, () => ({ life: 1.1, size: 0.5, grow: 2.6, rgb: stone ? [0.55, 0.52, 0.47] : [0.36, 0.28, 0.18], a: 0.55, drag: 1.5 }), 0.35); spray(20, 5, p, 9, () => ({ life: 1.4, size: 0.07 + P_.rng() * 0.09, rgb: stone ? [0.22, 0.21, 0.19] : P_.rng() < 0.5 ? [0.20, 0.13, 0.07] : [0.10, 0.17, 0.05], up: -9, spin: 12 }), 0.45); f.flash = [1.6, 1.5, 1.3, 0.8]; }
    else if (by === 'spout' || by === 'tentacle') { spray(30, 7, p, 12, () => ({ life: 0.9, size: 0.12, rgb: [1, 1, 1], up: -10, len: 0.04 }), 0.4); spray(6, 0, p, 4, () => ({ life: 0.9, size: 0.8, grow: 3, rgb: [0.9, 0.95, 1], a: 0.45 }), 0.4); }
    else if (by === 'fire') { spray(16, 4, p, 6, () => ({ life: 0.55, size: 0.5, grow: 2.6, a: 0.75 }), 0.8); f.flash = [5, 1.6, 0.3, 1]; }
    else if (by === 'ghost') { spray(14, 0, p, 6, () => ({ life: 1, size: 0.5, grow: 2.4, rgb: [0.5, 1.2, 1.4], a: 0.5 }), 0.6); wave(p, [0, 1, 0], 1, 12, [0.5, 1.6, 1.8], 1); f.flash = [0.6, 2, 2.4, 1]; }
    else { spray(30, 2, p, 14, () => ({ life: 0.5, size: 0.035, rgb: by === 'lamp' ? [6, 2.8, 0.8] : [3, 1.8, 5.5], len: 0.045 })); wave(p, [0, 1, 0], 0.8, 12, [1.6, 1, 2.8], 1.1); f.flash = [2.2, 1.4, 4, 1]; if (e.by === 'bolt' || e.by === 'storm') for (let k = 0; k < 3; k++) this.zaps.push({ a: V3.add(p, jit3(1.2)), b: V3.add(p, jit3(1.2)), w: 0.10, rgb: [1.5, 0.9, 3], t: 0.35, full: 0.35, seed: k * 7 + 1, forks: 0 }); }
  }
  burst(at, dl) { const R = P_.rng, c = [[5, 1.2, 0.6], [5, 3.2, 0.8], [0.9, 2.2, 5], [3.4, 1.2, 5], [1, 4.4, 1.6]][(R() * 5) | 0]; for (let k = 0; k < 64; k++) puff(2, at, jit3(17 + R() * 6), { life: 1.2 + R() * 0.8, size: 0.17, rgb: c.map((q) => q * 0.8), len: 0.11, drag: 1.5, up: -5, delay: dl }); puff(1, at, [0, 0, 0], { life: 0.22, size: 7, rgb: c, a: 0.22, delay: dl }); }
  confetti(p) { const R = P_.rng; for (let k = 0; k < 130; k++) puff(6, [p[0] + jit(12), p[1] + 5 + R() * 9, p[2] + jit(12)], [jit(3), -1, jit(3)], { life: 5 + R() * 2, size: 0.07 + R() * 0.05, rgb: [HOUSE_RGB[0].map((x) => x * 3), HOUSE_RGB[1].map((x) => x * 2), HOUSE_RGB[2].map((x) => x * 3), [0.8, 0.5, 0.12]][(R() * 4) | 0], drag: 0.6, up: -1.2, sway: 6, spin: 14, delay: R() * 1.2 }); }
  party(p) { for (let b = 0; b < 9; b++) this.burst([p[0] + jit(55), p[1] + 22 + P_.rng() * 26, p[2] + jit(55)], 0.15 + b * 0.36); this.confetti(p); } // салют и конфетти над ареной
}

/* ---------- Витрина: гонщик парит на месте, камера ходит вокруг (выбор героя, мастерская, титул) ---------- */
class Stand {
  constructor(id, d, house, body, up) { const T = buildTrack(id); this.s = spot(T, d, 0, 0); this.f = null; this.set(house, body, up); this.cam = null; this.t = 0; this.yaw = 0; this.user = 0; this.spark = 0; }
  set(house, body, up) { if (this.f) this.f.cape.free(); this.f = new Flyer(house, body, up.slice(), true); }
  free() { this.f.cape.free(); for (const q of P_.a) q.life = 0; }
  /* C: { yaw, h, dist, at:[вдоль, вверх], tan, dy } — ракурс; переходы сглажены */
  view(dt, t, C) {
    this.t = t; stepPuffs(dt); SC.flash = SC.shake = 0; const s = this.s, c = this.cam || (this.cam = { ...C }); for (const k of ['yaw', 'h', 'dist', 'tan', 'a', 'b', 'dy', 'dx']) c[k] += (C[k] - c[k]) * Math.min(1, dt * 4.5);
    const bob = Math.sin(t * 1.3) * 0.07, p = V3.add(s.p, [0, 1, 0], bob), sw = Math.sin(t * 0.8) * 0.07, up = V3.norm(V3.add([0, 1, 0], s.r, sw)), F = V3.norm([s.t[0], 0.05, s.t[2]]); this.p = p;
    this.f.place(p, F, up, { dt, t, speed: 26, side: sw * 3, lift: 0, boost: this.spark, look: Math.sin(t * 0.5) * 0.25, lean: 0, tilt: sw, near: true }); this.spark *= Math.exp(-dt * 2.2); this.f.flash[3] *= Math.exp(-dt * 3);
    const a = c.yaw + this.user, r = [s.t[2], 0, -s.t[0]], at = V3.add(V3.add(p, F, c.a), [0, 1, 0], c.b), dir = V3.norm(V3.add(V3.add([0, c.h, 0], F, Math.cos(a)), r, Math.sin(a))), eye = V3.add(at, dir, c.dist); eye[1] = Math.max(eye[1], floorAt(eye[0], eye[2]) + 0.8); const look = V3.add(V3.add(at, [0, 1, 0], -c.dy * c.dist), V3.norm(V3.cross(dir, [0, 1, 0])), c.dx * c.dist);
    return { eye, f: V3.norm(V3.sub(look, eye)), u: [0, 1, 0], tan: c.tan, time: t, dt, fly: [this.f], me: this.f, show: null, vig: 0.55, vel: [0, 0, 0] };
  }
  forge(k) { // вспышка улучшения у нужной детали
    const F = this.f.A[2], at = V3.add(this.f.pos, F, [0.75, -1.05, -0.62, -0.38][k] * RIDER_SCALE); at[1] += (k === 3 ? 0.14 : 0.30) * RIDER_SCALE; for (let i = 0; i < 46; i++) puff(2, V3.add(at, jit3(0.12)), jit3(1.2 + P_.rng() * 2.6), { life: 0.5 + P_.rng() * 0.7, size: 0.012, rgb: [6, 3.4, 1], len: 0.05, drag: 2.4, up: -1.5 }); for (let i = 0; i < 2; i++) { const q = puff(3, at, [0, 0, 0], { life: 0.5, size: 0.12, grow: 1.9 + i, rgb: [3, 1.7, 0.5], a: 1.1, delay: i * 0.1 }); q.ax = F[0]; q.ay = F[1]; q.az = F[2]; } puff(1, at, [0, 0, 0], { life: 0.5, size: 0.7, rgb: [4, 2.2, 0.7], a: 1 }); this.spark = 1; this.f.flash = [3, 1.8, 0.6, 0.35];
  }
}
/* Пролёт над трассой для заставки гонки: три плана по нескольку секунд */
function flyover(id, t, dt) {
  const T = buildTrack(id), R = RACES.find((r) => r.id === id), shots = FLYOVER[id], n = shots.length, k = Math.floor(t / 4.2) % n, u = (t % 4.2) / 4.2, [d, side, up, ahead] = shots[k], a = spot(T, d + u * 85, side, up), b = spot(T, d + u * 85 + 60, side * 0.2, up * 0.35 + ahead); a.p[1] = Math.max(a.p[1], floorAt(a.p[0], a.p[2]) + 3); return { eye: a.p, f: V3.norm(V3.sub(b.p, a.p)), u: [0, 1, 0], tan: 0.72, time: SC.time, dt, fly: [], me: null, show: null, vig: 0.6, vel: V3.add([0, 0, 0], a.t, 20), fade: Math.min(1, u * 6, (1 - u) * 6) };
}
const FLYOVER = { r1: [[330, 6, 7, 0], [820, -5, 10, 2], [2600, 6, 8, 0]], r2: [[1500, -6, 9, 0], [2700, 5, 7, 0], [2060, 6, 8, 0]], r3: [[1450, 7, 7, 2], [900, -6, 8, 0], [3500, 6, 8, 0]], r4: [[1430, 5, 5, 2], [1000, -6, 9, 0], [1700, 5, 4, 0]], r5: [[1050, 5, 5, 1], [1880, -5, 5, 0], [2650, 5, 6, 0]], r6: [[500, 8, 9, 0], [1500, -7, 10, 0], [2600, 7, 9, 0]] };
