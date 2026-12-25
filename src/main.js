/* Witchwind — главный цикл: экраны, ввод, шаг физики, качество, отладочный хук. */
'use strict';

const cv = $('cv'), T0 = performance.now(), KEY = 'witchwind.v1';
function log(kind, name, info) { console.log('[game] ' + JSON.stringify({ t: +((performance.now() - T0) / 1000).toFixed(3), kind, name, info: info === undefined ? '' : String(info) })); }

/* ---------- Сохранение ---------- */
const EXTRA = { sound: 1, music: 1, sens: 1, gfx: -1, met: 0 };
const readSave = () => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* хранилище закрыто */ } return Object.assign(newSave(), EXTRA, s && s.v === 1 ? s : {}); };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(G.save)); } catch (e) { /* играем без сохранения */ } };

const G = { screen: 'load', back: 'title', save: null, show: null, stand: null, next: 0, free: false, res: null, part: 0, fresh: -1, acc: 0, timeScale: 1, devScale: 1, paused: false, ready: false, bot: null, god: false, flyT: 0, shotT: 0, cine: 0, black: 0, endAt: 0, slow: 0 };
G.save = readSave();

/* ---------- Качество ---------- */
const TIERS = [
  { tier: 0, tex: 512, treeNear: 45, treeFar: 1500, lod: 0.62, reflect: 0.28, shadow: 1024, msaa: 1, dpr: 1, grass: null },
  { tier: 1, tex: 512, treeNear: 72, treeFar: 2300, lod: 0.80, reflect: 0.36, shadow: 1024, msaa: 4, dpr: 1.5, grass: [84, 36, 11] },
  { tier: 2, tex: 1024, treeNear: 105, treeFar: 3200, lod: 1, reflect: 0.5, shadow: 2048, msaa: 4, dpr: 2, grass: [150, 54, 14] },
];
const PHONE = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent), GFX = { scale: 1, avg: 16, n: 0, tier: 2, soft: 0, probe: null, lock: false };
function pickTier() { const s = G.save.gfx; GFX.tier = s >= 0 ? s : PHONE ? 1 : 2; Object.assign(Q, TIERS[GFX.tier]); }
/* Кадр не успевает — сначала убавляем разрешение, потом дальность и отражения */
function adapt(ms) {
  if (G.save.gfx === 2 && !PHONE || GFX.lock) return; GFX.avg += (Math.min(ms, 80) - GFX.avg) * 0.04; if (++GFX.n < 70) return; const a = GFX.avg, was = GFX.probe; GFX.probe = null;
  if (was && Math.abs(a - 33) < 2.6 && a > was.ms * 0.92) { GFX.scale = was.scale; GFX.lock = true; fit(true); log('event', 'gfx', 'экран держит 30 кадров, разрешение возвращено'); return; } // энергосбережение: дело не в видеокарте
  if (a > 23 && GFX.scale > 0.56) { GFX.probe = { ms: a, scale: GFX.scale }; GFX.scale = Math.max(0.55, GFX.scale * 0.86); GFX.n = 0; GFX.avg = 18; fit(true); log('event', 'gfx', 'scale=' + GFX.scale.toFixed(2)); }
  else if (a > 27 && GFX.soft < 2) { GFX.soft++; Q.grass = null; Q.treeNear *= 0.6; Q.treeFar *= 0.7; Q.lod *= 0.8; if (GFX.soft === 2) { Q.msaa = 1; Q.reflect = 0.22; } POST.w = 0; GFX.n = 0; GFX.avg = 18; fit(true); log('event', 'gfx', 'soft=' + GFX.soft); }
  else if (a < 14 && GFX.scale < 1 && !GFX.soft) { GFX.scale = Math.min(1, GFX.scale * 1.08); GFX.n = 0; GFX.avg = 17; fit(true); }
}

/* ---------- Кадр в окне: портрет, на широком экране — «телефон» ---------- */
const FIT = { w: 0, h: 0, s: 0 };
function fit(force) {
  const vw = window.innerWidth, vh = window.innerHeight, desk = vw > 520 && vw > vh * 0.62; let w = desk ? clamp(vh * 0.94 * 0.485, 300, 470) : Math.min(vw, 470), h = desk ? Math.min(vh * 0.94, w * 2.12) : vh; w = Math.round(w); h = Math.round(h);
  const d = Math.min(window.devicePixelRatio || 1, Q.dpr) * GFX.scale; if (!force && FIT.w === w && FIT.h === h && FIT.s === d) return; FIT.w = w; FIT.h = h; FIT.s = d;
  const f = $('frame'); f.style.width = w + 'px'; f.style.height = h + 'px'; f.classList.toggle('desk', desk); document.documentElement.style.fontSize = w / 24.375 + 'px'; SC.aspect = w / h;
  if (!G.ready) return; const pw = Math.max(2, Math.round(w * d)), ph = Math.max(2, Math.round(h * d)); if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; } resizePost(pw, ph); G.dirty = true;
}
window.addEventListener('resize', () => fit()); window.addEventListener('orientationchange', () => setTimeout(fit, 200)); setInterval(() => fit(), 800);

/* ---------- Ввод: палец ведёт метлу, взмах — бочка, тап или кнопка — рывок ---------- */
const IN = { dx: 0, dy: 0, roll: 0, boost: false, id: null, x: 0, y: 0, sx: 0, sy: 0, t: 0, hist: [], mute: 0, keys: {} };
const inRace = () => G.screen === 'race' && G.show && !G.paused;
$('frame').addEventListener('pointerdown', (e) => {
  SND.init(); if (e.target.closest('button')) return; if (G.screen === 'intro') { UI.act.start(); return; } if (IN.id !== null) return; IN.id = e.pointerId; IN.x = IN.sx = e.clientX; IN.y = IN.sy = e.clientY; IN.t = performance.now(); IN.hist = [[IN.t, e.clientX, e.clientY]]; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* указатель уже отпущен */ }
});
window.addEventListener('pointermove', (e) => {
  if (e.pointerId !== IN.id) return; const w = FIT.w, now = performance.now(), dx = (e.clientX - IN.x) / w, dy = (e.clientY - IN.y) / w; IN.x = e.clientX; IN.y = e.clientY;
  if (G.stand && (G.screen === 'rider' || G.screen === 'shop')) { G.stand.user += dx * 3; return; } if (!inRace()) return;
  IN.hist.push([now, e.clientX, e.clientY]); while (IN.hist.length > 2 && now - IN.hist[0][0] > 120) IN.hist.shift(); const h = IN.hist[0], fx = (e.clientX - h[1]) / w, fy = (e.clientY - h[2]) / w, ft = Math.max(16, now - h[0]) / 1000;
  if (now > IN.mute && Math.abs(fx) > 0.17 && Math.abs(fx) / ft > 2.4 && Math.abs(fx) > 1.7 * Math.abs(fy)) { IN.roll = fx > 0 ? 1 : -1; IN.mute = now + 420; IN.dx = 0; IN.hist = [[now, e.clientX, e.clientY]]; log('input', 'swipe', IN.roll); return; }
  const k = now < IN.mute - 220 ? 0.15 : 1; IN.dx += dx * k * G.save.sens; IN.dy -= dy * k * G.save.sens;
});
const lift = (e) => { if (e.pointerId !== IN.id) return; IN.id = null; if (e.type === 'pointercancel' || !inRace()) return; const g = G.show.g; if (performance.now() - IN.t < 230 && Math.hypot(e.clientX - IN.sx, e.clientY - IN.sy) < 10 && (g.me.meter >= 1 || g.t < 0)) { IN.boost = true; log('input', 'tap'); } };
window.addEventListener('pointerup', lift); window.addEventListener('pointercancel', lift);
$('btnBoost').addEventListener('pointerdown', (e) => { e.preventDefault(); SND.init(); if (inRace()) { IN.boost = true; log('input', 'boost'); } });
$('btnPause').addEventListener('click', () => { if (inRace()) go('pause'); });
document.addEventListener('keydown', (e) => {
  if (e.repeat) return; SND.init(); IN.keys[e.code] = true; const k = e.code;
  if (inRace()) { if (k === 'Space') { IN.boost = true; e.preventDefault(); } if (k === 'KeyQ') IN.roll = -1; if (k === 'KeyE') IN.roll = 1; if (k === 'Escape' || k === 'KeyP') go('pause'); }
  else if (G.screen === 'pause' && (k === 'Escape' || k === 'KeyP')) UI.act.resume(); else if (k === 'Enter' || k === 'Space') { const b = document.querySelector('.scr.on .btn'); if (b && !(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.a)) { b.click(); e.preventDefault(); } }
});
document.addEventListener('keyup', (e) => { IN.keys[e.code] = false; }); window.addEventListener('blur', () => { IN.keys = {}; }); document.addEventListener('contextmenu', (e) => e.preventDefault());
function keysMove(dt) { const K = IN.keys, x = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0), y = (K.ArrowUp || K.KeyW ? 1 : 0) - (K.ArrowDown || K.KeyS ? 1 : 0); IN.dx += x * dt * 0.62; IN.dy += y * dt * 0.55; }
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (inRace() && !G.bot) go('pause'); SND.sleep(true); } else SND.sleep(false); log('event', document.hidden ? 'pause' : 'resume'); });
const buzz = (v) => { try { if (navigator.vibrate && G.save.sound) navigator.vibrate(v); } catch (e) { /* не везде есть */ } };

/* ---------- Переходы между экранами ---------- */
const dropShow = () => { if (G.show) { G.show.free(); G.show = null; } }, dropStand = () => { if (G.stand) { G.stand.free(); G.stand = null; } };
const STAND_AT = 560; // место витрины: над озером, замок за спиной
let goN = 0;
async function go(name, arg) {
  const from = G.screen, n = ++goN; log('screen', name, arg === undefined ? '' : arg); if (from !== 'load') late();
  if (name === 'pause') { G.paused = true; G.screen = 'pause'; show('pause'); SND.quiet(); return; }
  if (name === 'settings' || name === 'races') { UI.sure = false; if (from !== 'settings' && from !== 'races') G.back = from; G.screen = name; show(name); return; }
  const need = name === 'race' || name === 'intro' ? RACES[G.next].id : name === 'results' ? W.id : name === 'final' ? 'r4' : 'r1'; if (W.id !== need) { G.black = 1; $('black').style.opacity = 1; $('black').className = 'load'; G.wait = true; try { await Promise.all([setLook(need), need === 'r6' ? loadDragon() : 0]); } catch (e) { if (n === goN) { G.wait = false; $('black').className = ''; toast(tr('Не загрузилось. Проверьте сеть и попробуйте снова', 'Loading failed. Check the network and retry')); } return; } if (n !== goN) return; G.wait = false; $('black').className = ''; }
  if (name === 'title') { dropStand(); if (!G.show || !G.attract) { dropShow(); G.attract = true; G.bot = null; G.show = new RaceShow(createRace({ race: 0, seed: 11, up: [2, 3, 2, 3], house: G.save.house, body: G.save.body }), { wide: true }); clearCorridor(G.show.g.T); const g = G.show.g; g.me.auto = true; while (g.me.d < 352) { stepRace(g, CFG.step); g.ev.length = 0; } G.cine = 0; } SND.mode('menu'); }
  if (name === 'rider' || name === 'shop') { dropShow(); G.attract = false; if (!G.stand) { G.stand = new Stand('r1', STAND_AT, G.save.house, G.save.body, G.save.up); clearCorridor(buildTrack('r1')); } G.fresh = -1; SND.mode('menu'); }
  if (name === 'intro') { dropShow(); dropStand(); G.attract = false; G.flyT = 0; clearCorridor(buildTrack(RACES[G.next].id)); SND.mode('menu'); }
  if (name === 'race') { dropShow(); dropStand(); G.attract = false; const s = G.save, seed = 1 + G.next + s.cup * 17 + (G.free ? 400 : 0) + (G.tries || 0) * 6; const g = createRace({ race: G.next, seed, up: s.up.slice(), house: s.house, body: s.body, cup: s.cup }); clearCorridor(g.T); G.show = new RaceShow(g); G.acc = 0; G.timeScale = 1; G.paused = false; G.endAt = 0; G.slow = 0; IN.dx = IN.dy = IN.roll = 0; IN.boost = false; G.lesson = s.met ? 99 : 0; G.lessonT = 0; SND.mode('race'); }
  if (name === 'final') { // ночная арена: игрок впереди, соперники клином за спиной
    dropShow(); dropStand(); G.attract = false; G.party = 0.4; G.flyT = 0; const s = G.save, g = createRace({ race: 0, seed: 5, up: s.up.slice(), house: s.house, body: s.body, cup: s.cup }), L = standings(s).filter((q) => !q.me); clearCorridor(g.T); G.show = new RaceShow(g, { wide: true, bare: true });
    g.t = -1; for (const r of g.racers) { const k = r.me ? 0 : 1 + L.findIndex((q) => q.rid === r.rid), row = Math.ceil(k / 2); r.d = g.plan.finish - row * 3.0; r.x = r.tx = k ? (k % 2 ? 1 : -1) * (0.75 + row * 1.0) : 0; r.y = r.ty = -1.2 + row * 0.5; r.v = r.vx = r.vy = 0; r.fin = 0; } SND.mode('win');
  }
  POST.eyeSet = false; G.screen = name; show(name); G.black = Math.max(G.black, from === 'load' ? 1 : 0.85); if (name === 'race' || name === 'intro') { const nx = RACES[Math.min(5, G.next + 1)].id; setTimeout(() => skyImage(LOOK[nx].sky).catch(() => {}), 4000); }
}
Object.assign(UI.act, {
  play() { SND.play('tap'); const s = G.save; if (!s.met && !s.places.length) return go('rider'); if (s.race > 5) return go('final'); G.free = false; G.next = s.race; go('intro'); },
  rider() { SND.play('tap'); go('rider'); }, shop() { SND.play('tap'); go('shop'); }, settings(v) { SND.play('tap'); go('settings'); if (v) G.back = v; }, races() { SND.play('tap'); go('races'); },
  house(v) { G.save.house = +v; store(); G.stand.set(G.save.house, G.save.body, G.save.up); G.stand.spark = 1; SND.play('ring', +v * 2); SCR.rider(); }, body(v) { G.save.body = v; store(); G.stand.set(G.save.house, v, G.save.up); SND.play('tap'); SCR.rider(); },
  riderOk() { SND.play('tap'); store(); const s = G.save; if (!s.met && !s.places.length) { G.free = false; G.next = s.race; go('intro'); } else go('title'); },
  start() { if (G.screen !== 'intro') return; SND.play('tap'); go('race'); }, resume() { SND.play('tap'); G.paused = false; G.screen = 'race'; show('race'); POST.eyeSet = false; }, restart() { SND.play('tap'); go('race'); }, quit() { SND.play('tap'); G.paused = false; go('title'); },
  back() { SND.play('tap'); store(); const b = G.back; if (b === 'pause' || b === 'race') { G.screen = 'pause'; show('pause'); } else go(b === 'load' ? 'title' : b); }, home() { SND.play('tap'); go('title'); },
  set(v) { const [k, x] = v.split('='); G.save[k] = +x; store(); SND.mute(!G.save.sound); SND.setMusic(!!G.save.music); if (k === 'gfx') { GFX.scale = 1; GFX.soft = 0; GFX.probe = null; GFX.lock = false; pickTier(); late(); W.shadow && (Q.shadow = W.shadowSize || Q.shadow); POST.w = 0; fit(true); } SND.play('tap'); SCR.settings(); },
  unlock() { G.save.unlockAll = true; store(); log('event', 'cheat', 'unlockAll=true'); toast(tr('Все уровни открыты', 'All levels unlocked')); show(G.screen); }, relock() { G.save.unlockAll = false; store(); log('event', 'cheat', 'unlockAll=false'); show(G.screen); },
  wipe() { if (!UI.sure) { UI.sure = true; SCR.settings(); return; } UI.sure = false; const s = G.save; G.save = Object.assign(newSave(), EXTRA, { sound: s.sound, music: s.music, gfx: s.gfx, sens: s.sens }); store(); toast(tr('Прогресс сброшен', 'Progress reset')); go('title'); G.attract = false; },
  free(v) { const i = +v, s = G.save; if (!(s.unlockAll || i <= s.race || s.cups.length)) { SND.play('no'); toast(tr('Сначала пройдите гонку ', 'Finish race ') + i); return; } SND.play('tap'); G.next = i; G.free = i !== s.race; go('intro'); },
  after() { SND.play('tap'); if (!G.free && G.save.race > 5) go('final'); else { if (G.free) G.free = false; go('shop'); } }, again() { SND.play('tap'); G.free = true; G.tries = (G.tries || 0) + 1; go('race'); },
  fly() { SND.play('tap'); G.free = false; G.next = Math.min(5, G.save.race); go('intro'); }, cup() { SND.play('tap'); go('final'); }, newcup() { SND.play('tap'); nextCup(G.save); store(); go('shop'); },
  buy(v, el) { const k = +v, s = G.save, same = G.part === k; G.part = k; if (buy(s, k)) { store(); G.fresh = k; G.stand.f.up = s.up.slice(); G.stand.forge(k); SND.play('buy'); buzz(18); log('event', 'upgrade', PARTS[k].id + '=' + s.up[k]); } else { G.fresh = -1; if (cost(s, k) && same) { SND.play('no'); toast(tr('Не хватает ', 'You need ') + (cost(s, k) - s.coins) + tr(' монет', ' more coins')); } else SND.play('tap'); } SCR.shop(); if (G.fresh < 0 && cost(s, k) && same) { const b = $('shop').querySelectorAll('.part')[k]; b.classList.add('no'); } },
  dev() { const d = $('dev'); d.classList.toggle('on'); drawDev(); }, devSpeed(v) { G.devScale = +v; drawDev(); }, devGod() { G.god = !G.god; drawDev(); }, devBot() { G.bot = G.bot ? null : createBot('pro', 3); if (G.show && !G.attract) G.show.g.me.auto = false; drawDev(); }, devCoins() { G.save.coins += 500; store(); if (SCR[G.screen]) SCR[G.screen](); }, devWin() { const g = G.show && !G.attract && G.show.g; if (g) g.me.d = g.plan.finish - 120; },
});
function drawDev() { const b = (a, t, on) => `<button data-a="${a}">${on ? '● ' : ''}${t}</button>`; $('dev').innerHTML = [0.5, 1, 2, 4].map((s) => b('devSpeed:' + s, '×' + s, G.devScale === s)).join('') + b('devGod', 'бессмертие', G.god) + b('devBot', 'автобот', !!G.bot) + b('devCoins', '+500 монет') + b('devWin', 'к финишу') + '<pre id="devStat"></pre>'; }

/* ---------- Уроки первой гонки ---------- */
const LESSONS = [
  [(g) => g.t > 0.6, () => tr('Ведите пальцем — метла летит за ним', 'Drag anywhere — the broom follows'), 4500],
  [(g) => g.plan.rings[0].d - g.me.d < 90, () => tr('Летите сквозь кольца: они заряжают рывок', 'Fly through the rings: they charge your boost'), 4500],
  [(g) => g.me.meter >= 1 && g.t > 9 && g.me.boost <= 0, () => tr('Рывок готов. Жмите кнопку или коснитесь экрана', 'Boost is ready. Press the button or tap'), 4500],
  [(g) => g.plan.orbs[g.me.no] && g.plan.orbs[g.me.no].d - g.me.d < 120, () => tr('Сферы: фиолетовая бьёт переднего, синяя — щит, янтарная — порыв', 'Orbs: violet strikes the rider ahead, blue shields, amber is a gust'), 5000],
  [(g) => g.t > 24, () => tr('Резкий взмах вбок — «бочка». Она спасает от молний', 'Flick sideways to barrel roll. It dodges bolts'), 4500],
];
function lessons(g) { if (G.lesson < LESSONS.length && g.t > G.lessonT) { const [ok, txt, ms] = LESSONS[G.lesson]; if (ok(g)) { tip(txt(), ms); G.lesson++; G.lessonT = g.t + ms / 1000 + 0.6; } } }

/* ---------- События гонки → надписи, звук, показ ---------- */
let coinRow = 0, coinAt = 0, sayPlace = 0;
function onEvent(g, e) {
  const S = G.show, me = (e.r === undefined ? 0 : e.r) === 0, r = g.racers[e.r || 0], gap = Math.abs(r.d - g.me.d), px = me ? 0 : clamp((r.x - g.me.x) / 8, -0.9, 0.9), vol = me ? 1 : clamp(1 - gap / 90, 0, 1) * 0.6; S.event(e); if (G.attract) return; const T = e.t;
  if (T === 'count') { count(e.n); SND.play('count'); } else if (T === 'go') { count(tr('Вперёд!', 'Go!')); $('cnt').style.fontSize = '4.6rem'; setTimeout(() => { $('cnt').textContent = ''; $('cnt').style.fontSize = ''; }, 800); SND.play('go'); buzz(30); }
  else if (T === 'perfect') { $('cnt').textContent = ''; say(tr('Идеальный старт', 'Perfect start'), 'gold', 1300); SND.play('boost'); } else if (T === 'early') { say(tr('Рано!', 'Too early!'), 'bad sm', 900); SND.play('empty'); }
  else if (T === 'boost') { if (vol > 0.05) SND.play('boost', vol, px); if (me) buzz(20); } else if (T === 'empty') { SND.play('empty'); if (!UI.told || performance.now() > UI.told) { UI.told = performance.now() + 9000; tip(tr('Рывок не заряжен: летите сквозь кольца', 'No charge yet: fly through rings'), 1900); } }
  else if (T === 'ring') { SND.play('ring', e.chain + (g.ringN = (g.ringN || 0) % 3)); if (e.chain >= 3) say('×' + e.chain, 'gold', 700); buzz(8); }
  else if (T === 'coin') { const n = performance.now(); coinRow = n - coinAt < 700 ? Math.min(8, coinRow + 1) : 0; coinAt = n; SND.play('coin', Math.pow(2, coinRow / 12)); }
  else if (T === 'orb') { if (vol > 0.1) SND.play(e.kind, vol, px); if (me) say({ bolt: tr('Молния', 'Bolt'), shield: tr('Щит', 'Shield'), gust: tr('Порыв', 'Gust') }[e.kind], 'vio sm', 900); }
  else if (T === 'warn') { SND.play('warn'); buzz([30, 40, 30]); if (!UI.rolled) tip(tr('Молния! Резко смахните вбок', 'Bolt! Flick sideways'), 1600); }
  else if (T === 'roll' && me) { SND.play('roll', 1, e.dir); UI.rolled = true; } else if (T === 'dodge') { if (me) { say(tr('Увернулись!', 'Dodged!'), 'vio', 1000); SND.play('dodge'); } }
  else if (T === 'hit') { if (vol > 0.1) SND.play('hit', vol, px); if (me) { buzz(70); say(tr('Удар!', 'Hit!'), 'bad', 800); } } else if (T === 'block') { if (vol > 0.1) SND.play('block', vol, px); if (me) say(tr('Щит выдержал', 'Shield held'), 'vio sm', 900); }
  else if (T === 'near') { say(tr('Впритирку', 'Close shave'), 'gold sm', 700); SND.play('near', 1, 0.4); } else if (T === 'bump') { SND.play('bump'); buzz(15); } else if (T === 'edge' && me) SND.play('edge');
  else if (T === 'charge') { SND.play('charge'); if (!UI.sSeen) { UI.sSeen = true; tip(tr('Луч света — сюда ударит молния. Уходите в сторону', 'Lightning strikes where the light falls. Steer away'), 3500); } } else if (T === 'strike') SND.play('thunder', clamp(1.1 - Math.abs(e.d - g.me.d) / 260, 0.35, 1), clamp((e.x - g.me.x) / 10, -0.8, 0.8));
  else if (T === 'inhale') { SND.play('roar'); if (!UI.fSeen) { UI.fSeen = true; tip(tr('Дракон набирает огонь. Уходите с красной полосы', 'The dragon inhales. Leave the red lane'), 3200); } } else if (T === 'fire') SND.play('fire');
  else if (T === 'lap') { say(tr('Последний круг', 'Final lap'), 'gold', 1500); SND.play('lap'); }
  else if (T === 'place') { const n = performance.now(); if (e.to < e.from) { if (n > sayPlace) { SND.play('up', (8 - e.to) % 5); sayPlace = n + 500; if (e.to <= 3 && g.t > 5) say(e.to === 1 ? tr('Вы первые!', 'You lead!') : nth(e.to) + tr(' место', ' place'), 'sm', 900); } } else if (n > sayPlace) { SND.play('down'); sayPlace = n + 700; } }
  else if (T === 'finish' && me) { SND.play('finish', e.place); for (let i = 0; i < 6; i++) setTimeout(() => SND.play('firework'), 300 + i * 420); g.me.auto = true; G.slow = performance.now() + 1100; say(e.place === 1 ? tr('Победа!', 'Victory!') : nth(e.place) + tr(' место', ' place'), 'gold', 2600); buzz([40, 60, 80]); tip(''); }
  else if (T === 'over') { G.res = settle(G.save, g); if (G.free) G.res.table.forEach((q) => { q.points = 0; }); G.save.met = 1; store(); log('event', 'reward', 'place=' + G.res.place + ' coins=' + (G.res.prize + G.res.coins)); G.screen = 'results'; show('results'); SND.mode('menu'); }
}

/* ---------- Один тик игры ---------- */
function advance(dt) { // dt — секунды игрового времени
  const S = G.show; if (!S) return; const g = S.g; keysMove(dt); g.input.dx += IN.dx; g.input.dy += IN.dy; if (IN.roll) g.input.roll = IN.roll; if (IN.boost) g.input.boost = true; IN.dx = IN.dy = IN.roll = 0; IN.boost = false;
  G.acc += dt; let n = 0; while (G.acc >= CFG.step && n++ < 60) { G.acc -= CFG.step; if (G.bot && !G.attract && !g.me.fin) G.bot(g, CFG.step); if (G.god) g.me.immune = Math.max(g.me.immune, 0.1); stepRace(g, CFG.step); if (g.ev.length) { const L = g.ev.slice(); g.ev.length = 0; for (const e of L) onEvent(g, e); } } if (n >= 60) G.acc = 0;
  S.update(dt, SC.time, G.acc);
  if (!G.attract) { for (const r of g.racers) if (!r.me) { const s = Math.sign(r.d - g.me.d); if (r.side && s !== r.side && Math.abs(r.x - g.me.x) < 7 && g.t > 3) SND.play('pass', clamp(1.2 - Math.abs(r.x - g.me.x) / 7, 0.2, 1), clamp((r.x - g.me.x) / 5, -0.9, 0.9)); r.side = s; } }
}
/* Титул: гонка идёт сама, камера снимает её с разных сторон */
function cineCam(dt) {
  const S = G.show, g = S.g; G.cine += dt; const k = Math.floor(G.cine / 7.5) % 3, u = (G.cine % 7.5) / 7.5, v = S.v[0], s = v.s, p = v.p, P = (a, b, c) => V3.add(V3.add(V3.add(p, s.t, a), s.r, b), [0, 1, 0], c); let eye, look, tan = 0.62;
  if (k === 0) { eye = P(8.5 - u * 3, 3.6 - u * 2, 0.8 - u * 0.9); look = P(-3, -0.4, 0.35); } else if (k === 1) { eye = P(-9 + u * 3, -4 + u * 2, 2.6); look = P(12, 1, 0.2); tan = 0.7; } else { eye = P(3.5 - u * 5, -7.5 + u * 2, -0.6 + u); look = P(1.5, 0, 0.3); }
  eye[1] = Math.max(eye[1], floorAt(eye[0], eye[2]) + 1.2); if (g.me.fin || g.t > 95) G.attract = false; return { eye, f: V3.norm(V3.sub(look, eye)), u: [0, 1, 0], tan, black: Math.min(1, u * 9, (1 - u) * 9) };
}
/* Финал: камера медленно ходит перед победителем, за спиной салют */
function finale(dt) {
  const S = G.show; G.flyT += dt; S.update(dt, SC.time, 0); const v = S.v[0], s = v.s, p = v.p, a = 0.12 + Math.sin(G.flyT * 0.30) * 0.38, R = 6.1, out = V3.norm(V3.add(V3.add([0, 0, 0], s.t, Math.cos(a)), s.r, Math.sin(a))), eye = V3.add(V3.add(p, out, R), [0, 1, 0], -0.55), side = V3.norm(V3.cross(out, [0, 1, 0]));
  G.party -= dt; if (G.party <= 0) { G.party = 0.75 + P_.rng() * 0.5; const at = V3.add(V3.add(V3.add(p, out, -48 - P_.rng() * 40), side, jit(26)), [0, 1, 0], 12 + P_.rng() * 20); S.burst(at, 0); if (P_.rng() < 0.5) S.burst(V3.add(at, jit3(14)), 0.25); if (P_.rng() < 0.35) S.confetti(p); SC.flash = 0.22; SND.play('firework'); }
  const look = V3.add(p, [0, 1, 0], -1.02), c = S.view(dt, { eye, f: V3.norm(V3.sub(look, eye)), u: [0, 1, 0], tan: 0.62 }); c.me = S.fly[0]; c.ev = 1.35; for (const f of S.fly) f.flash = [0.17, 0.095, 0.036, 0.55]; return c;
}
const PART_CAM = [ // ракурсы мастерской: древко, прутья, кольца, стремена
  { yaw: -0.85, h: 0.10, dist: 3.0, a: 0.50, b: -0.05, tan: 0.62, dy: 0.20, dx: 0 }, { yaw: -2.20, h: 0.16, dist: 3.0, a: -0.95, b: -0.15, tan: 0.62, dy: 0.20, dx: 0 },
  { yaw: -1.85, h: 0.18, dist: 2.6, a: -0.62, b: -0.12, tan: 0.62, dy: 0.20, dx: 0 }, { yaw: -1.35, h: -0.02, dist: 2.8, a: -0.35, b: -0.32, tan: 0.62, dy: 0.20, dx: 0 },
];
const HERO_CAM = { yaw: 0.62, h: 0.03, dist: 3.5, a: 0.05, b: 0.18, tan: 0.62, dy: 0.12, dx: 0 };

function render(dt) {
  SC.time += dt; let v = null; const scr = G.screen === 'settings' || G.screen === 'races' ? G.back : G.screen;
  if (scr === 'intro') { G.flyT += dt; v = flyover(RACES[G.next].id, G.flyT, dt); G.black = Math.max(G.black, 1 - v.fade); }
  else if (G.stand && (scr === 'rider' || scr === 'shop')) { const C = scr === 'shop' ? PART_CAM[G.part] : HERO_CAM; if (IN.id === null) G.stand.user *= Math.exp(-dt * 1.2); v = G.stand.view(dt, SC.time, C); }
  else if (scr === 'final' && G.show) v = finale(dt);
  else if (G.show) {
    advance(dt); if (G.attract) { const c = cineCam(dt); G.show.cam.eye = c.eye; v = G.show.view(dt, c); v.me = G.show.fly[0]; G.black = Math.max(G.black, 1 - c.black); if (!G.attract && G.screen === 'title') { dropShow(); go('title'); return; } } else v = G.show.view(dt);
  }
  if (!v) return; const g = G.show && G.show.g, prog = g ? (g.me.d - g.plan.start) / (g.plan.finish - g.plan.start) : 0, near = v.eye ? clamp(1 - (Math.hypot(v.eye[0] + 770, v.eye[2] - 40) - 80) / 320, 0, 1) : 0; W.joy = 0.35 + 0.65 * (g && !G.attract && prog > 0.96 ? 1 : 0); renderFrame(v);
  if (g && !G.attract && (scr === 'race' || scr === 'results' || scr === 'final')) { const m = g.me; SND.tick(m.v / 62, clamp(m.boostK / 0.36, 0, 1), m.edge, near * W.joy, scr === 'race' ? clamp(prog * 0.8 + (m.place <= 3 ? 0.2 : 0), 0, 1) : 0); } else SND.tick(0.22, 0, 0, near * 0.4, 0);
  if (scr === 'race' && g && G.screen === 'race') { hud(g, dt); lessons(g); }
}

/* ---------- Цикл: rAF и сторож; скрытая вкладка не копит время ---------- */
let lastT = 0, lastDraw = 0;
function frameLoop(now) {
  const real = Math.min(0.1, Math.max(0, (now - lastT) / 1000)); lastT = now; if (!G.ready) return; const ms = now - lastDraw; lastDraw = now; if (G.black > 0 && !G.wait) { G.black = Math.max(0, G.black - real * 2.6); $('black').style.opacity = clamp(G.black, 0, 1); }
  if (G.manual || (G.paused && !G.dirty)) return; G.dirty = false; const slow = G.slow && now < G.slow ? 0.35 : 1; if (!document.hidden && ms > 3) adapt(ms); STAT.ms = ms; const t0 = performance.now(); try { render(G.paused ? 0 : real * G.timeScale * G.devScale * slow); } catch (e) { fail(e); throw e; } STAT.js = performance.now() - t0; const D = $('devStat'); if (D && $('dev').classList.contains('on')) D.textContent = `${GFX.avg.toFixed(1)} мс · js ${STAT.js.toFixed(1)}\nвызовов ${STAT.calls} · ${(STAT.tris / 1000) | 0}k\nмасштаб ${GFX.scale.toFixed(2)} · ступень ${Q.tier}`;
}
const raf = (now) => { requestAnimationFrame(raf); frameLoop(now); };
setInterval(() => { const n = performance.now(); if (n - lastT > 140 && !document.hidden) frameLoop(n); }, 40);

function fail(e) { if (G.dead) return; G.dead = true; G.ready = false; console.error(e); show('load'); $('loadTxt').textContent = tr('Не получилось запустить: ', 'Could not start: ') + (e && e.message ? e.message : e) + tr('. Коснитесь, чтобы попробовать снова', '. Tap to retry'); setTimeout(() => document.addEventListener('pointerdown', () => location.reload(), true), 500); }

/* ---------- Отладочный хук ---------- */
window.WITCHWIND = {
  G, SC, W, Q, GFX, STAT, IN,
  state() { const g = G.show && G.show.g; return { screen: G.screen, ready: G.ready, race: g ? g.race.id : null, t: g ? +g.t.toFixed(2) : 0, d: g ? Math.round(g.me.d) : 0, finish: g ? Math.round(g.plan.finish) : 0, place: g ? g.me.place : 0, v: g ? +g.me.v.toFixed(1) : 0, meter: g ? +g.me.meter.toFixed(2) : 0, coins: g ? g.coins : 0, rings: g ? g.ringsHit : 0, fin: g ? g.me.fin : 0, over: g ? g.over : false, save: JSON.parse(JSON.stringify(G.save)), ms: +GFX.avg.toFixed(1), scale: GFX.scale, calls: STAT.calls, tris: STAT.tris | 0, look: W.id }; },
  async play(n) { G.next = clamp((n || 1) - 1, 0, 5); G.free = G.next !== G.save.race; await go('race'); return this.state(); },
  async goto(s) { if (s === 'results' && !G.res) { await this.play(1); this.drive(200); } else await go(s); return G.screen; },
  bot(kind) { G.bot = kind === false ? null : createBot(kind || 'pro', 3); return !!G.bot; },
  drive(sec, dt) { const h = dt || 1 / 30, was = G.manual; G.manual = true; for (let t = 0; t < sec && !G.dead; t += h) { if (t + h * 2 >= sec) { POST.eyeSet = false; render(h); } else { SC.time += h; if (G.show && G.screen !== 'intro') { advance(h); G.show.chase(h); } } if (G.screen === 'results') break; } G.manual = was; return this.state(); },
  hold(on) { G.manual = on !== false; }, step(dt) { render(dt === undefined ? 1 / 60 : dt); return this.state(); },
  god(on) { G.god = on !== false; }, speed(x) { G.devScale = x || 1; }, unlockAll(on) { G.save.unlockAll = on !== false; store(); show(G.screen); return G.save.unlockAll; }, reset() { try { localStorage.removeItem(KEY); } catch (e) { /* нет хранилища */ } location.reload(); },
};

/* Всё, без чего титул обошёлся: второй гонщик, плотные текстуры, дракон. Повторный вызов докачивает то, что сорвалось */
const late = async () => { for (const k of ['rider_f', 'rider_m']) await loadBody(k).catch(() => {}); await sharpen(); loadDragon().catch(() => {}); };

/* ---------- Старт ---------- */
(async () => {
  pickTier(); fit(); $('loadTxt').textContent = tr('Ветер просыпается…', 'The wind is waking…'); let k0 = 0, k1 = 0; const bar = () => { $('loadBar').style.transform = `scaleX(${0.9 * k0 + 0.1 * k1})`; };
  if (location.hash === '#unlock') { G.save.unlockAll = true; store(); } if (location.hash === '#dev') { $('dev').classList.add('on'); drawDev(); }
  initGL(cv); worldPrograms(); postPrograms(); riderPrograms(); fxPrograms(); (GOT.on = () => { k0 = Math.min(1, GOT.now / GOT.all); bar(); })();
  cv.addEventListener('webglcontextlost', (e) => { // видеокарта отобрала кадр: прогресс сохранён, один раз в минуту перезагружаемся сами
    e.preventDefault(); let ago = 1e9; try { ago = Date.now() - (+sessionStorage.getItem('witchwind.lost') || 0); sessionStorage.setItem('witchwind.lost', Date.now()); } catch (x) { ago = 0; }
    if (ago > 60000) { G.ready = false; location.reload(); } else fail(new Error(tr('видеокарта сбросила кадр', 'graphics context lost')));
  });
  await Promise.all([loadWorld(), loadRiders(G.save.body), loadFx(), skyImage('r1')]); GOT.on = null; k0 = 1; await compileAll((k) => { k1 = k; bar(); }); bakeNormals(); G.ready = true; fit(true); SND.mute(!G.save.sound); SND.setMusic(!!G.save.music); await setLook('r1');
  setTimeout(late, 700); const h = location.hash.slice(1), m = h.match(/^r([1-6])$/); await (m ? WITCHWIND.play(+m[1]) : go(['rider', 'shop', 'races', 'settings', 'intro', 'final'].includes(h) ? h : 'title')); lastT = performance.now(); requestAnimationFrame(raf); log('event', 'boot', `${((performance.now() - T0) / 1000).toFixed(1)} с, ${CAPS.name}`);
})().catch(fail);
