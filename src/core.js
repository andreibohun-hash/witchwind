/* Witchwind — правила гонки, соперники, экономика кубка и боты.
   Чистая логика без DOM и рендера: этот же файл исполняют игра, sim.mjs и test.mjs (см. core-load.mjs).
   Трассы (TRACKS) лежат в src/tracks.js — их собирает tools/world/tracks.py. */

/* ЯДРО */

/* ---------- Все числа баланса ---------- */
const CFG = {
  step: 1 / 120,        // шаг физики, с
  countdown: 3.2,       // отсчёт до старта, с

  // скорость
  base: 46,             // крейсерская скорость без прокачки, м/с
  accel: 0.95,          // как быстро скорость догоняет цель (1/с)
  decel: 0.55,          // как быстро спадает лишняя скорость после рывка (1/с)
  slope: 0.42,          // вниз быстрее, вверх медленнее: доля скорости на единицу уклона
  slopeMax: 1.24,       // больше этого пикирование не даёт
  slopeMin: 0.88,       // меньше этого подъём не отнимает
  edge: 0.68,           // множитель скорости, если скрести по краю коридора
  edgeFrom: 0.93,       // с какой доли коридора начинается край

  // управление
  dragX: 52,            // метров цели за провод пальцем на ширину кадра
  dragY: 40,            // то же по высоте
  spring: 40,           // жёсткость, с которой метла идёт за пальцем
  drift: 0.17,          // снос наружу в повороте: доля центробежного ускорения

  // бочка
  rollTime: 0.44,       // длительность, с
  rollShift: 8,         // сдвиг в сторону, м
  rollCool: 0.35,       // пауза между бочками, с

  // рывок
  boostMul: 0.36,       // прибавка к скорости
  boostTime: 2.2,       // длительность, с
  segs: 3,              // делений в запасе
  startSegs: 1,         // запас на старте
  ringGain: 0.2,        // делений за кольцо
  nearGain: 0.2,        // делений за пролёт впритирку
  draftGain: 0.14,      // делений в секунду в воздушной яме за соперником
  dodgeGain: 0.35,      // делений за увёрнутое заклинание
  perfectFrom: -0.34,   // окно идеального старта, с (0 — сигнал)
  perfectTo: 0.24,
  perfectTime: 1.4,     // бесплатный рывок за идеальный старт, с

  // предметы
  ringR: 4.2,           // радиус кольца, м
  coinR: 3.1,           // радиус подбора монеты, м
  orbR: 3.4,            // радиус подбора сферы, м
  shieldTime: 9,        // щит, с
  gustTime: 1.7,        // порыв, с
  gustMul: 0.3,         // прибавка скорости порыва
  gustR: 26,            // радиус, в котором порыв расталкивает соперников, м
  boltRange: 170,       // дальность молнии, м
  boltSpeed: 62,        // скорость молнии относительно цели, м/с
  boltWarn: 0.95,       // за сколько секунд до попадания игрок видит тревогу

  // удары и близость
  body: 0.75,           // радиус гонщика, м
  nearR: 1.5,           // зазор «впритирку», м
  hitKeep: 0.46,        // какую долю скорости оставляет удар
  hitTime: 1.0,         // сколько длится потеря управления, с
  immune: 1.5,          // неуязвимость после удара, с
  draftFrom: 3, draftTo: 28, draftX: 2.6, draftY: 2.4, // зона воздушной ямы за соперником, м
  draftMul: 0.07,       // прибавка скорости в яме

  // соперники
  bandUp: 0.05,         // резинка: отставшие от игрока летят быстрее, не больше чем на столько
  bandDown: 0.16,       // ушедшие вперёд сбавляют
  bandLen: 230,         // на каком отрыве поправка полная, м
  tailMax: -0.165,       // самый слабый соперник медленнее обычного не больше чем на столько

  // прокачка: прибавка за уровень
  upSpeed: 0.016,       // Древко — скорость
  upAccel: 0.16,        // Прутья — разгон
  upBoost: 0.032,       // Кольца — сила рывка (к boostMul)
  upBoostT: 0.09,       // Кольца — длительность рывка, с
  upSpring: 0.07,       // Стремена — отзывчивость
  upDrift: 0.1,         // Стремена — меньше сноса
  maxLevel: 5,

  // деньги и очки
  costs: [40, 70, 110, 160, 220],
  prizes: [120, 95, 78, 64, 54, 46, 40, 35],
  points: [12, 9, 7, 5, 4, 3, 2, 1],
};

/* ---------- Содержимое ---------- */
const HOUSES = [
  { id: 'boreas', name: 'Борей', en: 'Boreas', wind: 'северный ветер', windEn: 'north wind' },
  { id: 'notus', name: 'Нот', en: 'Notus', wind: 'южный ветер', windEn: 'south wind' },
  { id: 'zephyr', name: 'Зефир', en: 'Zephyr', wind: 'западный ветер', windEn: 'west wind' },
  { id: 'eurus', name: 'Эвр', en: 'Eurus', wind: 'восточный ветер', windEn: 'east wind' },
];
// Соперники: дом, фигура (f/m), мастерство (прибавка к скорости), агрессия (как часто бьёт заклинаниями)
const RIVALS = [
  { name: 'Агата Вейр', en: 'Agatha Weir', house: 0, body: 'f', pace: 0.018, fury: 0.5 },
  { name: 'Освальд Пайк', en: 'Oswald Pike', house: 0, body: 'm', pace: -0.05, fury: 0.3 },
  { name: 'Инга Рёст', en: 'Inga Roest', house: 1, body: 'f', pace: 0.002, fury: 0.9 },
  { name: 'Кассиан Торн', en: 'Cassian Thorn', house: 1, body: 'm', pace: 0.026, fury: 0.8 },
  { name: 'Мирра Фокс', en: 'Mirra Fox', house: 2, body: 'f', pace: 0.008, fury: 0.4 },
  { name: 'Теодор Грач', en: 'Theodore Rook', house: 2, body: 'm', pace: -0.026, fury: 0.6 },
  { name: 'Лиора Дюваль', en: 'Liora Duval', house: 3, body: 'f', pace: -0.066, fury: 0.5 },
  { name: 'Северин Норд', en: 'Severin Nord', house: 3, body: 'm', pace: -0.008, fury: 0.7 },
];
const PARTS = [
  { id: 'shaft', name: 'Древко', en: 'Shaft', does: 'Скорость', doesEn: 'Top speed' },
  { id: 'twigs', name: 'Прутья', en: 'Twigs', does: 'Разгон', doesEn: 'Acceleration' },
  { id: 'rings', name: 'Рунные кольца', en: 'Rune rings', does: 'Сила рывка', doesEn: 'Boost power' },
  { id: 'stirrups', name: 'Стремена', en: 'Stirrups', does: 'Управление', doesEn: 'Handling' },
];
/* Гонки кубка.
   start — где решётка (м от начала трассы); finish — точка мира [x, z], рядом с которой финишная черта; early — на сколько метров раньше неё;
   ai — темп соперников относительно базовой скорости; quick — насколько бодрее вся гонка;
   tail — во сколько раз слабее обычного хвост пелотона: новичку есть кого обогнать;
   plan — ритм дистанции: R кольца, C монеты, O сферы, X препятствия, x одиночное препятствие, . пауза;
   obst — чем занята буква X; set — препятствия, привязанные к месту мира. */
const RACES = [
  { id: 'r1', name: 'Закат над озером', en: 'Sunset over the Lake', start: 64, finish: [-770, 40], ai: 0.985, quick: 1, tail: 3.4,
    plan: 'RC.RCORxCRORCxCRORXCROCRXCRCROCRCRCORC', obst: ['column'] },
  { id: 'r2', name: 'Туманный лес', en: 'The Misted Wood', start: 60, finish: [-770, 40], ai: 1.01, quick: 1.01, tail: 3.4,
    plan: 'RCxRCOXCRXCORXCROXCRXCORXCRXOCRXCRCOR', obst: ['trunk', 'log', 'trunk'] },
  { id: 'r3', name: 'Ущелье виадука', en: 'Viaduct Gorge', start: 60, finish: [-272, 190], early: 110, ai: 1.04, quick: 1.03, tail: 3.2,
    plan: 'RCRxCORXCRO.RCXRCORXCRCORXCROCRXCRCOR', obst: ['spire', 'rope', 'spire'],
    set: [['pier', 1131, -300, 2.7], ['pier', 121, -215, 4.6]] },
  { id: 'r4', name: 'Полночный замок', en: 'Midnight Castle', start: 70, finish: null, ai: 1.075, quick: 0.97, tail: 3.0,
    plan: 'RCXORCXRCOR..CRXCRO', obst: ['ghost', 'lamp', 'ghost'] },
  { id: 'r5', name: 'Шторм', en: 'The Storm', start: 60, finish: [-770, 40], ai: 1.045, quick: 1.04, tail: 2.8,
    plan: 'RCxRCOXRC.ORCxRCCORXCRO.CRxCORCxRCROR', obst: ['spout', 'tentacle', 'spout'], storm: true },
  { id: 'r6', name: 'Рассвет дракона', en: 'Dragon Dawn', start: 60, finish: [-770, 40], ai: 1.09, quick: 1.06, tail: 2.6,
    plan: 'RCXORCRXCROCRXCROXCRCORXCROCRXCROCRCRCOR', obst: ['rock', 'rock'], dragon: [420, 2500] },
];
// Препятствия: pillar — столб во всю высоту, bar — перекладина во всю ширину, ball — шар
const OBST = {
  column: { shape: 'pillar', r: 1.7 },
  trunk: { shape: 'pillar', r: 1.25 },
  log: { shape: 'bar', r: 1.05 },
  spire: { shape: 'pillar', r: 2.4 },
  rope: { shape: 'bar', r: 0.9 },
  pier: { shape: 'pillar', r: 2.7 },
  lamp: { shape: 'ball', r: 1.7 },
  ghost: { shape: 'ball', r: 1.5, moveX: 0.55, period: 3.6 },
  spout: { shape: 'pillar', r: 3, moveX: 0.42, period: 5.2 },
  tentacle: { shape: 'pillar', r: 1.5, moveX: 0.3, period: 2.8 },
  rock: { shape: 'ball', r: 3.6 },
};
const ORBS = ['bolt', 'shield', 'gust'];

/* ---------- Мелочи ---------- */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Плавное качание −1…1 с периодом 1. Без sin: результат обязан совпадать в браузере и в node до бита.
const sway = (t) => { t -= Math.floor(t); return t < 0.5 ? ease(t * 2) * 2 - 1 : 1 - ease(t * 2 - 1) * 2; };

/* ---------- Трасса: B-сплайн, разложенный по длине с шагом 2 м ---------- */
const DS = 2;
const trackCache = {};
function buildTrack(id) {
  if (trackCache[id]) return trackCache[id];
  const src = TRACKS[id], P = src.p, n = P.length, closed = src.closed;
  const at = (i) => {
    if (closed) return P[((i % n) + n) % n];
    if (i < 0) return P[0].map((v, k) => 2 * v - P[1][k]);
    if (i >= n) return P[n - 1].map((v, k) => 2 * v - P[n - 2][k]);
    return P[i];
  };
  // густая развёртка
  const sub = 40, raw = [], segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    for (let j = 0; j < sub + (i === segs - 1 ? 1 : 0); j++) {
      const t = j / sub, t2 = t * t, t3 = t2 * t;
      const wa = (1 - 3 * t + 3 * t2 - t3) / 6, wb = (3 * t3 - 6 * t2 + 4) / 6, wc = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6, wd = t3 / 6;
      raw.push(a.map((_, k) => a[k] * wa + b[k] * wb + c[k] * wc + d[k] * wd));
    }
  }
  const acc = [0];
  for (let i = 1; i < raw.length; i++) {
    const a = raw[i - 1], b = raw[i];
    acc.push(acc[i - 1] + Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2));
  }
  const len = acc[acc.length - 1], m = Math.floor(len / DS) + (closed ? 0 : 1);
  const T = { id, len, m, closed, laps: src.laps };
  for (const k of ['px', 'py', 'pz', 'tx', 'ty', 'tz', 'rx', 'rz', 'k', 'w', 'h', 'ix']) T[k] = new Float64Array(m);
  const step = closed ? len / m : DS;
  T.ds = step;
  for (let i = 0, j = 0; i < m; i++) {
    const s = i * step;
    while (j < acc.length - 2 && acc[j + 1] < s) j++;
    const f = (s - acc[j]) / (acc[j + 1] - acc[j] || 1), a = raw[j], b = raw[j + 1];
    T.px[i] = lerp(a[0], b[0], f); T.py[i] = lerp(a[1], b[1], f); T.pz[i] = lerp(a[2], b[2], f);
    T.w[i] = lerp(a[3], b[3], f); T.h[i] = lerp(a[4], b[4], f);
  }
  const id2 = (i) => (closed ? (i + m) % m : clamp(i, 0, m - 1));
  for (let i = 0; i < m; i++) {
    const a = id2(i - 1), b = id2(i + 1);
    const dx = T.px[b] - T.px[a], dy = T.py[b] - T.py[a], dz = T.pz[b] - T.pz[a];
    const l = Math.sqrt(dx * dx + dy * dy + dz * dz), g = Math.sqrt(dx * dx + dz * dz);
    T.tx[i] = dx / l; T.ty[i] = dy / l; T.tz[i] = dz / l;
    T.rx[i] = -dz / g; T.rz[i] = dx / g; // вправо по ходу
  }
  for (let i = 0; i < m; i++) { // кривизна: > 0 — поворот направо
    const a = id2(i - 2), b = id2(i + 2), span = (closed ? 4 : b - a) * step;
    const ga = Math.sqrt(T.tx[a] ** 2 + T.tz[a] ** 2), gb = Math.sqrt(T.tx[b] ** 2 + T.tz[b] ** 2);
    const ax = T.tx[a] / ga, az = T.tz[a] / ga, bx = T.tx[b] / gb, bz = T.tz[b] / gb;
    T.k[i] = (ax * bz - az * bx) / span;
  }
  // внутренняя бровка поворота, сглаженная: по ней идут кольца и соперники
  let cur = Float64Array.from(T.k, (k, i) => clamp(k * 900, -1, 1) * 0.62);
  for (let pass = 0; pass < 3; pass++) {
    const out = new Float64Array(m), r = 22;
    let sum = 0;
    for (let i = -r; i <= r; i++) sum += cur[id2(i)];
    for (let i = 0; i < m; i++) { out[i] = sum / (2 * r + 1); sum += cur[id2(i + r + 1)] - cur[id2(i - r)]; }
    cur = out;
  }
  T.ix = cur;
  return (trackCache[id] = T);
}
// Снимок трассы на дистанции d (круги учтены). out переиспользуется.
function sample(T, d, out) {
  let u = d / T.ds;
  if (T.closed) { u %= T.m; if (u < 0) u += T.m; } else u = clamp(u, 0, T.m - 1.001);
  const i = Math.floor(u), f = u - i, j = T.closed ? (i + 1) % T.m : i + 1, e = 1 - f;
  out.px = T.px[i] * e + T.px[j] * f; out.py = T.py[i] * e + T.py[j] * f; out.pz = T.pz[i] * e + T.pz[j] * f;
  out.tx = T.tx[i] * e + T.tx[j] * f; out.ty = T.ty[i] * e + T.ty[j] * f; out.tz = T.tz[i] * e + T.tz[j] * f;
  out.rx = T.rx[i] * e + T.rx[j] * f; out.rz = T.rz[i] * e + T.rz[j] * f;
  out.k = T.k[i] * e + T.k[j] * f; out.w = T.w[i] * e + T.w[j] * f; out.h = T.h[i] * e + T.h[j] * f; out.ix = T.ix[i] * e + T.ix[j] * f;
  return out;
}
const newSample = () => ({ px: 0, py: 0, pz: 0, tx: 0, ty: 0, tz: 0, rx: 0, rz: 0, k: 0, w: 0, h: 0, ix: 0 });
function nearestS(T, x, z, from) { // ближайшая к точке мира дистанция, не раньше from
  let best = 1e9, bi = 0;
  for (let i = Math.floor(from / T.ds); i < T.m; i++) { const q = (T.px[i] - x) ** 2 + (T.pz[i] - z) ** 2; if (q < best) { best = q; bi = i; } }
  return bi * T.ds;
}

/* ---------- Раскладка гонки: кольца, монеты, сферы, препятствия ---------- */
function planRace(index, seed) {
  const R = RACES[index], T = buildTrack(R.id), rng = mulberry32(seed * 977 + index * 131 + 7), S = newSample();
  const start = R.start;
  const finish = T.closed ? start + T.laps * T.len : nearestS(T, R.finish[0], R.finish[1], T.len * 0.7) - (R.early || 0);
  // изгиб хорошей линии на прямых
  const cell = 105, knots = Math.ceil(finish / cell) + 4, nx = [], ny = [];
  for (let i = 0; i < knots; i++) { nx.push((i % 2 ? 1 : -1) * (0.18 + 0.42 * rng()) * (rng() < 0.25 ? -1 : 1)); ny.push((rng() * 2 - 1) * 0.55); }
  const bend = (a, d) => { const u = Math.max(0, d) / cell, i = Math.floor(u); return lerp(a[i], a[i + 1], ease(u - i)); };
  const line = (d) => {
    sample(T, d, S);
    const c = clamp(Math.abs(S.ix) / 0.3, 0, 1), tight = clamp((S.w - 5) / 5, 0.15, 1);
    return { x: lerp(bend(nx, d), S.ix, c) * S.w * tight, y: bend(ny, d) * S.h * clamp((S.h - 4) / 4, 0.2, 1), w: S.w, h: S.h };
  };
  const rings = [], coins = [], orbs = [], obst = [];
  const blocks = (kind, d, side) => { // препятствие рядом с хорошей линией, но не на ней
    const o = OBST[kind], q = line(d), lap = { kind, shape: o.shape, r: o.r * (0.9 + 0.25 * rng()), d, x: 0, y: 0, ax: 0, period: o.period || 1, phase: rng() };
    if (o.shape === 'bar') {
      lap.y = clamp(q.y + (q.y > 0 ? -1 : 1) * (o.r + 4 + rng() * 2.5), -q.h + 1, q.h - 1);
      if (Math.abs(lap.y - q.y) < o.r + 3) return;
    } else {
      const gap = lap.r + 3.4 + rng() * 3, free = (sd) => (sd > 0 ? q.w - q.x : q.w + q.x);
      const sd = free(side) > gap + 0.5 ? side : free(-side) > gap + 0.5 ? -side : 0;
      if (!sd) return;
      lap.x = q.x + sd * gap;
      if (o.moveX) lap.ax = Math.min(o.moveX * q.w * 0.5, gap - lap.r - 1.6 + 2.2);
      if (o.shape === 'ball') lap.y = clamp(q.y + (rng() - 0.5) * 5, -q.h * 0.7, q.h * 0.7);
    }
    obst.push(lap);
  };
  let d = start + 130, zi = 0, turn = rng() < 0.5 ? 1 : -1;
  const end = finish - 60;
  while (d < end) {
    for (const ch of R.plan) {
      if (d > end) break;
      if (ch === 'R') {
        const n = 4 + Math.floor(rng() * 2);
        for (let i = 0; i < n && d < end; i++, d += 36) { const q = line(d); rings.push({ d, x: q.x, y: q.y, g: zi, i }); }
        d += 8; zi++;
      } else if (ch === 'C') {
        const n = 7, off = (rng() * 2 - 1) * 4, top = (rng() - 0.3) * 4;
        for (let i = 0; i < n && d < end; i++, d += 9) {
          const q = line(d), arc = 1 - (2 * i / (n - 1) - 1) ** 2;
          coins.push({ d, x: clamp(q.x + off * arc, -q.w * 0.85, q.w * 0.85), y: clamp(q.y + top * arc, -q.h * 0.75, q.h * 0.75) });
        }
        d += 14;
      } else if (ch === 'O') {
        d += 14;
        const q = line(d), order = [0, 1, 2], a = Math.floor(rng() * 3), b = (a + 1 + Math.floor(rng() * 2)) % 3;
        [order[a], order[b]] = [order[b], order[a]];
        const gap = Math.min(q.w * 0.62, 8.5), c = clamp(q.x, gap - q.w * 0.9, q.w * 0.9 - gap);
        order.forEach((k, i) => orbs.push({ d, x: q.w < 8 ? (i - 1) * gap : c + (i - 1) * gap, y: q.y * 0.5, kind: ORBS[k] }));
        d += 30;
      } else if (ch === 'X' || ch === 'x') {
        const n = ch === 'X' ? 4 : 2;
        for (let i = 0; i < n && d < end; i++) { d += 38; if (line(d).w > 9) blocks(R.obst[Math.floor(rng() * R.obst.length)], d, turn); turn = -turn; }
        d += 24;
      } else d += 60;
    }
  }
  for (const [kind, x, z, r] of R.set || []) { // опоры мостов стоят в мире — переносим их в координаты трассы
    const s = nearestS(T, x, z, 0); sample(T, s, S);
    const ox = (x - S.px) * S.rx + (z - S.pz) * S.rz;
    const clear = (a) => a.filter((q) => Math.abs(q.d - s) > 30 || Math.abs(q.x - ox) > r + 3);
    for (const a of [rings, coins, orbs, obst]) { const c = clear(a); a.length = 0; a.push(...c); }
    obst.push({ kind, shape: 'pillar', r, d: s, x: ox, y: 0, ax: 0, period: 1, phase: 0, fixed: true });
  }
  const by = (a, b) => a.d - b.d;
  obst.sort(by); rings.sort(by); coins.sort(by); orbs.sort(by);
  orbs.forEach((o, i) => { o.row = i && orbs[i - 1].d === o.d ? orbs[i - 1].row : i; }); // row — первая сфера ряда, next — первая следующего
  for (let i = orbs.length - 1; i >= 0; i--) orbs[i].next = i + 1 < orbs.length && orbs[i + 1].row === orbs[i].row ? orbs[i + 1].next : i + 1;
  return { index, race: R, T, start, finish, rings, coins, orbs, obst, line };
}

/* ---------- Гонка ---------- */
function riderStats(up, ai) {
  return {
    top: CFG.base * (1 + CFG.upSpeed * up[0]) * ai,
    accel: CFG.accel * (1 + CFG.upAccel * up[1]),
    boost: CFG.boostMul + CFG.upBoost * up[2],
    boostT: CFG.boostTime + CFG.upBoostT * up[2],
    spring: CFG.spring * (1 + CFG.upSpring * up[3]),
    drift: CFG.drift * (1 - CFG.upDrift * up[3]),
  };
}
/* opt: { race, seed, up:[4], house, body, cup } */
function createRace(opt) {
  const plan = planRace(opt.race, opt.seed || 1), rng = mulberry32((opt.seed || 1) * 31 + opt.race * 17 + 3), R = plan.race;
  const g = { opt, plan, race: R, T: plan.T, rng, t: -CFG.countdown, seed: opt.seed || 1, racers: [], bolts: [], strikes: [], fires: [], ev: [], over: false, endT: 0,
    coins: 0, ringsHit: 0, bumps: 0, near: 0, dodges: 0, input: { dx: 0, dy: 0, roll: 0, boost: false }, nextStrike: 2, nextFire: 1.5, dragonD: 0 };
  const mate = RIVALS.findIndex((r) => r.house === opt.house && r.body === opt.body);
  const field = [{ name: 'Вы', en: 'You', house: opt.house, body: opt.body, pace: 0, fury: 0, me: true, rid: -1 }]
    .concat(RIVALS.map((r, i) => ({ ...r, rid: i })).filter((r) => r.rid !== mate));
  const cup = opt.cup || 0;
  field.forEach((f, i) => {
    const slot = i === 0 ? 5 : i <= 5 ? i - 1 : i; // игрок стартует шестым
    const row = Math.floor(slot / 2), sd = slot % 2 ? 1 : -1, q = sample(plan.T, plan.start, newSample());
    const st = riderStats(f.me ? opt.up || [0, 0, 0, 0] : [0, 0, 0, 0], (f.me ? 1 : R.ai * (1 + (f.pace < 0 ? Math.max(f.pace * R.tail, CFG.tailMax) : f.pace)) + cup * 0.03) * R.quick);
    const x = sd * Math.min(4.2, q.w * 0.35);
    g.racers.push({ i, me: !!f.me, name: f.name, en: f.en, house: f.house, body: f.body, rid: f.rid, fury: f.fury, st,
      d: plan.start - 8 - row * 7.5, x, y: 0, vx: 0, vy: 0, tx: x, ty: 0, v: 0, meter: CFG.startSegs, boost: 0, gust: 0, boostK: 0, roll: 0, rollDir: 0, rollCool: 0, spin: 0, immune: 0, shield: 0, draft: 0, edge: 0, fin: 0, place: slot + 1,
      nr: 0, nc: 0, no: 0, nb: 0, lapN: 1, think: 0.2 * i, ox: (rng() * 2 - 1) * 0.25, oy: (rng() * 2 - 1) * 0.3, wild: rng(), wait: 0, skip: -1, react: 0.05 + rng() * 0.4, near: 9 });
  });
  g.me = g.racers[0];
  g.order = g.racers.slice().sort((a, b) => a.place - b.place);
  return g;
}
const emit = (g, t, o) => { g.ev.push(Object.assign({ t }, o)); };

function hurt(g, r, by) {
  if (r.immune > 0 || r.fin) return false;
  if (r.shield > 0) { r.shield = 0; r.immune = 0.7; emit(g, 'block', { r: r.i, by }); return false; }
  r.v *= CFG.hitKeep; r.spin = CFG.hitTime; r.immune = CFG.immune; r.boost = 0; r.gust = 0;
  emit(g, 'hit', { r: r.i, by });
  return true;
}
function startBoost(g, r, free) {
  if (!free) { if (r.meter < 1 || r.boost > 0.25) return false; r.meter -= 1; }
  r.boost = free || r.st.boostT;
  emit(g, 'boost', { r: r.i, free: !!free });
  return true;
}
function startRoll(g, r, dir) {
  if (r.roll > 0 || r.rollCool > 0 || r.spin > 0.4) return false;
  r.roll = CFG.rollTime; r.rollDir = dir; r.rollCool = CFG.rollTime + CFG.rollCool; r.tx = r.x + dir * CFG.rollShift;
  emit(g, 'roll', { r: r.i, dir });
  return true;
}
function useOrb(g, r, kind) {
  if (kind === 'bolt') {
    let to = null;
    for (const q of g.racers) if (q !== r && !q.fin && q.d > r.d + 4 && q.d - r.d < CFG.boltRange && (!to || q.d < to.d)) to = q;
    if (!to) kind = 'gust'; // впереди никого — сфера отдаёт силу ветром
    else { g.bolts.push({ from: r.i, to: to.i, gap: to.d - r.d, x: r.x, y: r.y, warned: false, t: 0 }); emit(g, 'cast', { r: r.i, to: to.i }); }
  }
  if (kind === 'shield') r.shield = CFG.shieldTime;
  if (kind === 'gust') {
    r.gust = CFG.gustTime;
    for (const q of g.racers) {
      const dd = q.d - r.d;
      if (q === r || q.fin || Math.abs(dd) > CFG.gustR) continue;
      if (q.shield > 0) { q.shield = 0; emit(g, 'block', { r: q.i, by: 'gust' }); continue; }
      const sd = q.x >= r.x ? 1 : -1; q.tx = q.x + sd * 7; q.vx += sd * 14; q.v *= 0.82;
      emit(g, 'shove', { r: q.i });
    }
  }
  emit(g, 'orb', { r: r.i, kind });
}
const obstX = (o, t) => (o.ax ? o.x + o.ax * sway(t / o.period + o.phase) : o.x);

/* Рулевой: куда лететь. Общий для соперников и для ботов симулятора. */
function pilot(g, r, look, out) {
  const P = g.plan, v = Math.max(r.v, 20), dd = r.d + v * look, q = P.line(dd);
  out.x = clamp(q.x + r.ox * q.w * 0.5, -q.w * 0.86, q.w * 0.86);
  out.y = clamp(q.y + r.oy * q.h * 0.5, -q.h * 0.8, q.h * 0.8);
  out.danger = false;
  for (let i = r.nb; i < P.obst.length; i++) {
    const o = P.obst[i], gap = o.d - r.d;
    if (gap > v * 1.5) break;
    if (gap < -2 || i === r.skip) continue;
    const t = Math.max(gap, 0) / v, ow = sample(g.T, o.d, pilotS), need = o.r + CFG.body + 1.3;
    if (o.shape === 'bar') { if (Math.abs(out.y - o.y) < need) { const up = o.y < 0; out.y = o.y + (up ? need : -need); out.danger = true; } continue; }
    const ox = obstX(o, g.t + t);
    if (o.shape === 'ball' && Math.abs(out.y - o.y) > need) continue;
    if (Math.abs(out.x - ox) < need) {
      const right = ox + need < ow.w * 0.95, left = ox - need > -ow.w * 0.95, go = out.x >= ox ? (right ? 1 : -1) : left ? -1 : 1;
      out.x = ox + go * need; out.danger = true;
    }
  }
  for (const z of g.strikes) if (z.d - r.d > -6 && z.d - r.d < v * 1.6 && Math.abs(out.x - z.x) < z.r + 1.4) { out.x = z.x + (out.x >= z.x ? 1 : -1) * (z.r + 1.6); out.danger = true; }
  for (const z of g.fires) if (z.d1 > r.d && z.d0 < r.d + v * 1.2 && Math.abs(out.x - z.x) < z.r + 1.4) { out.x = z.x + (z.x > 0 ? -1 : 1) * (z.r + 1.8); out.danger = true; }
  return out;
}
const pilotS = newSample(), stepS = newSample(), aim = { x: 0, y: 0, danger: false };

function thinkRival(g, r, dt) {
  r.think -= dt;
  if (r.think <= 0) {
    r.think = 0.12 + g.rng() * 0.1;
    pilot(g, r, 0.42, aim);
    r.gx = aim.x; r.gy = aim.y;
    if (g.rng() < 0.02) { r.ox = (g.rng() * 2 - 1) * 0.35; r.oy = (g.rng() * 2 - 1) * 0.4; }
    // изредка зевает препятствие
    if (r.nb < g.plan.obst.length && r.skip !== r.nb && g.plan.obst[r.nb].d - r.d < 70 && g.rng() < 0.012) r.skip = r.nb;
    if (r.meter >= 1 && r.boost <= 0 && g.t > 2 && !aim.danger && g.rng() < 0.05 + 0.05 * r.wild) startBoost(g, r);
    // бочка от молнии
    for (const b of g.bolts) if (b.to === r.i && b.gap < 22 && !b.seen) { b.seen = true; if (g.rng() < 0.32) startRoll(g, r, r.x > 0 ? -1 : 1); }
  }
  const k = Math.min(1, dt * 5);
  r.tx += ((r.gx ?? r.x) - r.tx) * k; r.ty += ((r.gy ?? 0) - r.ty) * k;
}

function stepRacer(g, r, dt) {
  const P = g.plan, S = sample(g.T, r.d, stepS), I = g.input, st = r.st;
  r.roll = Math.max(0, r.roll - dt); r.rollCool = Math.max(0, r.rollCool - dt); r.spin = Math.max(0, r.spin - dt); r.immune = Math.max(0, r.immune - dt); r.shield = Math.max(0, r.shield - dt);
  r.boost = Math.max(0, r.boost - dt); r.gust = Math.max(0, r.gust - dt);
  if (r.me && !r.auto) {
    if (r.spin < CFG.hitTime * 0.55) { r.tx += I.dx * CFG.dragX; r.ty += I.dy * CFG.dragY; }
    if (I.roll) startRoll(g, r, I.roll);
    if (I.boost && !r.fin) startBoost(g, r) || emit(g, 'empty', {});
    // в повороте метлу сносит наружу
    if (r.roll <= 0) r.tx -= S.k * r.v * r.v * st.drift * dt;
  } else thinkRival(g, r, dt);
  r.tx = clamp(r.tx, -S.w * 1.08, S.w * 1.08); r.ty = clamp(r.ty, -S.h * 1.08, S.h * 1.08);
  const K = st.spring * (r.roll > 0 ? 3.2 : r.spin > 0 ? 0.45 : 1), D = 2 * Math.sqrt(K);
  r.vx += (K * (r.tx - r.x) - D * r.vx) * dt; r.vy += (K * (r.ty - r.y) - D * r.vy) * dt;
  r.x += r.vx * dt; r.y += r.vy * dt;
  // скруглённый коридор: у края тормозит воздух и ветки
  const fx = r.x / S.w, fy = r.y / S.h, rho = Math.sqrt(Math.sqrt(fx * fx * fx * fx + fy * fy * fy * fy));
  if (rho > 1) { r.x /= rho; r.y /= rho; const out = r.vx * fx + r.vy * fy; if (out > 0) { r.vx *= 0.5; r.vy *= 0.5; } }
  const edge = clamp((rho - CFG.edgeFrom) / (1 - CFG.edgeFrom), 0, 1);
  if (edge > 0.6 && r.edge <= 0.6) emit(g, 'edge', { r: r.i });
  r.edge = edge;
  // воздушная яма
  let pull = 0;
  for (const q of g.racers) {
    const gap = q.d - r.d;
    if (q !== r && gap > CFG.draftFrom && gap < CFG.draftTo && Math.abs(q.x - r.x) < CFG.draftX && Math.abs(q.y - r.y) < CFG.draftY) pull = 1;
    if (q !== r && q.i > r.i && Math.abs(gap) < 2.4 && Math.abs(q.x - r.x) < 1.6 && Math.abs(q.y - r.y) < 1.5) { // касание бортами
      const sd = q.x >= r.x ? 1 : -1; q.tx = q.x + sd * 2.4; r.tx = r.x - sd * 2.4; q.vx += sd * 5; r.vx -= sd * 5;
      if (r.me || q.me) { if (g.t - (g.lastBump || -9) > 0.6) { g.lastBump = g.t; g.bumps++; emit(g, 'bump', { r: r.i, q: q.i }); } }
    }
  }
  r.draft += (pull - r.draft) * Math.min(1, dt * 4);
  if (r.draft > 0.5) r.meter = Math.min(CFG.segs, r.meter + CFG.draftGain * dt);
  // скорость
  let want = st.top * clamp(1 - S.ty * CFG.slope, CFG.slopeMin, CFG.slopeMax) * (1 + CFG.draftMul * r.draft) * lerp(1, CFG.edge, edge);
  const push = Math.max(r.boost > 0 ? st.boost : 0, r.gust > 0 ? CFG.gustMul : 0);
  r.boostK += (push - r.boostK) * Math.min(1, dt * 7);
  want *= 1 + r.boostK;
  if (!r.me && !g.me.fin) { const lead = clamp((g.me.d - r.d) / CFG.bandLen, -1, 1); want *= 1 + lead * (lead < 0 ? CFG.bandDown : CFG.bandUp); }
  if (r.fin) want = Math.min(want, 30);
  if (r.spin > 0) want *= 0.72;
  const a = want > r.v ? st.accel * (push ? 2.6 : 1) * (1 + 1.2 * clamp(1 - r.v / 30, 0, 1)) : CFG.decel * (edge > 0 ? 2.2 : 1) * (r.fin ? 1.5 : 1);
  r.v += (want - r.v) * Math.min(1, a * dt);
  const d0 = r.d;
  r.d += r.v * dt / Math.max(0.55, 1 - S.k * r.x);
  if (!g.T.closed && r.d > g.T.len - 6) { r.d = g.T.len - 6; r.v = 0; }
  if (r.fin) return;

  // кольца
  while (r.nr < P.rings.length && P.rings[r.nr].d <= r.d) {
    const q = P.rings[r.nr++], ok = (q.x - r.x) ** 2 + (q.y - r.y) ** 2 < CFG.ringR ** 2;
    if (ok) r.meter = Math.min(CFG.segs, r.meter + CFG.ringGain * (r.me ? 1 : 0.55));
    if (r.me) { if (ok) { g.ringsHit++; g.chain = q.g === g.chainG ? g.chain + 1 : 1; g.chainG = q.g; } emit(g, ok ? 'ring' : 'miss', { n: r.nr - 1, chain: g.chain }); }
  }
  if (r.me) while (r.nc < P.coins.length && P.coins[r.nc].d <= r.d) {
    const n = r.nc++, q = P.coins[n];
    if ((q.x - r.x) ** 2 + (q.y - r.y) ** 2 < CFG.coinR ** 2) { g.coins++; q.got = true; emit(g, 'coin', { n }); }
  }
  while (r.no < P.orbs.length && P.orbs[r.no].d <= r.d) {
    const n = r.no++, q = P.orbs[n];
    if (r.me || r.auto) { if ((q.x - r.x) ** 2 + (q.y - r.y) ** 2 < CFG.orbR ** 2) { emit(g, 'take', { n }); useOrb(g, r, q.kind); r.no = q.next; } }
    else if (n === q.row && g.rng() < 0.42) {
      const kind = g.rng() < r.fury * 0.55 ? 'bolt' : g.rng() < 0.5 ? 'shield' : 'gust';
      // в хвосте у игрока молнии летят реже: он и так отстаёт
      if (!(kind === 'bolt' && g.me.place > 5 && g.rng() < 0.6)) useOrb(g, r, kind);
    }
  }
  // препятствия
  for (let i = r.nb; i < P.obst.length; i++) {
    const o = P.obst[i], gap = o.d - r.d, reach = o.r + CFG.body;
    if (gap > reach + 1) break;
    if (gap < -reach - 1) {
      if (i === r.nb) {
        r.nb++;
        if (r.me && r.near < CFG.nearR && r.immune <= 0) { g.near++; r.meter = Math.min(CFG.segs, r.meter + CFG.nearGain); emit(g, 'near', { n: i }); }
        r.near = 9;
      }
      continue;
    }
    const dx = o.shape === 'bar' ? 0 : r.x - obstX(o, g.t), dy = o.shape === 'pillar' ? 0 : r.y - o.y, q = Math.sqrt(gap * gap + dx * dx + dy * dy);
    if (r.me) r.near = Math.min(r.near, q - reach);
    if (q < reach) {
      r.near = 9;
      if (hurt(g, r, o.kind) || r.immune > 0) { // отбросить в свободную сторону
        if (o.shape === 'bar') { const sd = r.y >= o.y ? 1 : -1; r.ty = o.y + sd * (reach + 1); r.vy = sd * 9; }
        else { const sd = dx >= 0 ? 1 : -1; r.tx = r.x + sd * 4; r.vx = sd * 11; }
      }
    }
  }
  if (g.T.closed) { const lap = Math.floor((r.d - P.start) / g.T.len) + 1; if (lap > r.lapN && lap <= g.T.laps) { r.lapN = lap; if (r.me) emit(g, 'lap', { lap }); } }
  if (r.d >= P.finish) {
    r.fin = g.t - (r.d - P.finish) / Math.max(1, (r.d - d0) / dt); r.shield = Math.min(r.shield, 0.4); // щит на финише гаснет
    emit(g, 'finish', { r: r.i, place: g.racers.filter((q) => q.fin && q !== r && q.fin <= r.fin).length + 1 });
  }
}

/* Стихия гонки: молнии в шторм, огонь дракона */
function stepHazards(g, dt) {
  const me = g.me;
  if (g.race.storm && g.t > 5 && !me.fin) {
    g.nextStrike -= dt;
    if (g.nextStrike <= 0) {
      const far = me.v * 1.55, S = sample(g.T, me.d + far, pilotS), n = 1 + Math.floor(g.rng() * 2.4);
      if (S.w > 12) for (let i = 0; i < n; i++) g.strikes.push({ d: me.d + far + i * 16 + g.rng() * 8, x: clamp(i ? (g.rng() * 2 - 1) * S.w * 0.8 : me.x + (g.rng() - 0.5) * 11, -S.w * 0.85, S.w * 0.85), r: 3.4, t: 1.5 + i * 0.16, hit: false });
      emit(g, 'charge', { n });
      g.nextStrike = 3.4 + g.rng() * 3;
    }
  }
  for (const z of g.strikes) {
    z.t -= dt;
    if (z.t <= 0 && !z.hit) {
      z.hit = true; emit(g, 'strike', { d: z.d, x: z.x });
      for (const r of g.racers) if (Math.abs(r.d - z.d) < 5 && Math.abs(r.x - z.x) < z.r) hurt(g, r, 'storm');
    }
  }
  if (g.strikes.length && g.strikes[0].t < -0.5) g.strikes.shift();
  if (g.race.dragon) {
    const [a, b] = g.race.dragon, on = me.d > a && me.d < b && !me.fin;
    const want = on ? 74 : me.d <= a ? 260 : 420;
    g.dragonGap = g.dragonGap === undefined ? want : g.dragonGap + (want - g.dragonGap) * Math.min(1, dt * (on ? 0.9 : 0.35));
    g.dragonD = me.d + g.dragonGap;
    if (on && g.dragonGap < 95) {
      g.nextFire -= dt;
      if (g.nextFire <= 0) {
        const S = sample(g.T, me.d + me.v * 1.7, pilotS), x = clamp(me.x + (g.rng() - 0.5) * 9, -S.w * 0.6, S.w * 0.6);
        g.fires.push({ x, r: 5.2, t: 1.25, len: 1.5, d0: 0, d1: 0 });
        emit(g, 'inhale', { x });
        g.nextFire = 4.4 + g.rng() * 2.2;
      }
    }
    for (const z of g.fires) {
      z.t -= dt; z.d0 = g.dragonD - 46; z.d1 = g.dragonD + 4;
      if (z.t <= 0 && !z.lit) { z.lit = true; emit(g, 'fire', { x: z.x }); }
      if (z.lit && z.t > -z.len) for (const r of g.racers) if (r.d > z.d0 && r.d < z.d1 && Math.abs(r.x - z.x) < z.r - 0.6) hurt(g, r, 'fire');
    }
    if (g.fires.length && g.fires[0].t < -g.fires[0].len - 0.2) g.fires.shift();
  }
}
function stepBolts(g, dt) {
  for (const b of g.bolts) {
    const to = g.racers[b.to];
    b.t += dt; b.gap -= CFG.boltSpeed * (0.5 + Math.min(1, b.t)) * dt; b.d = to.d - b.gap;
    const k = Math.min(1, dt * 4); b.x += (to.x - b.x) * k; b.y += (to.y - b.y) * k;
    if (to.me && !b.warned && b.gap < CFG.boltSpeed * 1.3 * CFG.boltWarn) { b.warned = true; emit(g, 'warn', {}); }
    if (b.gap <= 0 || to.fin) {
      b.dead = true;
      if (to.fin) continue;
      if (to.roll > 0 || to.rollCool > CFG.rollCool - 0.12) { g.dodges += to.me ? 1 : 0; to.meter = Math.min(CFG.segs, to.meter + CFG.dodgeGain); emit(g, 'dodge', { r: to.i }); } else hurt(g, to, 'bolt');
    }
  }
  if (g.bolts.length) g.bolts = g.bolts.filter((b) => !b.dead);
}
function rank(g) {
  const key = (r) => (r.fin ? 1e7 - r.fin * 1000 : r.d);
  const before = g.me.place;
  g.order.sort((a, b) => key(b) - key(a));
  g.order.forEach((r, i) => { r.place = i + 1; });
  if (g.t > 2 && g.me.place !== before && !g.me.fin) emit(g, 'place', { from: before, to: g.me.place });
}
/* Один шаг. g.input: dx, dy — сдвиг пальца в долях ширины кадра (вправо и вверх), roll −1|0|1, boost */
function stepRace(g, dt) {
  const t0 = g.t, I = g.input;
  g.t += dt;
  if (I.boost && g.t < CFG.perfectTo && !g.startTry) { g.startTry = true; g.startAt = g.t; if (g.t < CFG.perfectFrom) emit(g, 'early', {}); }
  if (g.t < 0) {
    for (const c of [3, 2, 1]) if (t0 < -c && g.t >= -c) emit(g, 'count', { n: c });
    if (I.dx || I.dy) { const S = sample(g.T, g.me.d, stepS); g.me.tx = clamp(g.me.tx + I.dx * CFG.dragX, -S.w * 0.7, S.w * 0.7); g.me.ty = clamp(g.me.ty + I.dy * CFG.dragY, -S.h * 0.5, S.h * 0.5); }
    for (const r of g.racers) { const D = 2 * Math.sqrt(20); r.vx += (20 * (r.tx - r.x) - D * r.vx) * dt; r.vy += (20 * (r.ty - r.y) - D * r.vy) * dt; r.x += r.vx * dt; r.y += r.vy * dt; }
    I.dx = I.dy = I.roll = 0; I.boost = false;
    return;
  }
  if (t0 < 0) { emit(g, 'go', {}); for (const r of g.racers) r.v = 14; }
  if (g.startTry && !g.perfect && g.startAt >= CFG.perfectFrom) { g.perfect = true; startBoost(g, g.me, CFG.perfectTime); emit(g, 'perfect', {}); I.boost = false; }
  for (const r of g.racers) if (!r.me && r.react > 0 && g.t > r.react) { r.react = 0; if (g.rng() < 0.35) startBoost(g, r, 0.9); }
  stepHazards(g, dt);
  for (const r of g.racers) stepRacer(g, r, dt);
  stepBolts(g, dt);
  rank(g);
  I.dx = I.dy = I.roll = 0; I.boost = false;
  if (g.me.fin && !g.over && g.t > g.me.fin + 3.6) { g.over = true; emit(g, 'over', {}); }
}
/* Итоговая таблица: кто не долетел, получает расчётное время */
function results(g) {
  const T = g.racers.map((r) => ({ i: r.i, rid: r.rid, me: r.me, name: r.name, en: r.en, house: r.house, body: r.body, time: r.fin || g.t + (g.plan.finish - r.d) / (r.st.top * 1.02) }));
  T.sort((a, b) => a.time - b.time);
  T.forEach((r, i) => { r.place = i + 1; r.points = CFG.points[i]; });
  return T;
}

/* ---------- Кубок и мастерская ---------- */
const newSave = () => ({ v: 1, house: 0, body: 'f', coins: 0, up: [0, 0, 0, 0], race: 0, cup: 0, points: {}, places: [], best: {}, cups: [], unlockAll: false, seenHint: 0 });
const cost = (save, k) => (save.up[k] >= CFG.maxLevel ? 0 : CFG.costs[save.up[k]]);
function buy(save, k) {
  const c = cost(save, k);
  if (!c || save.coins < c) return false;
  save.coins -= c; save.up[k]++;
  return true;
}
/* Записать результат гонки в кубок. Возвращает, что начислено. */
function settle(save, g) {
  const T = results(g), me = T.find((r) => r.me), prize = CFG.prizes[me.place - 1], id = g.race.id;
  const record = !save.best[id] || me.time < save.best[id];
  save.coins += prize + g.coins;
  if (record) save.best[id] = Math.round(me.time * 1000) / 1000;
  if (g.opt.race === save.race) {
    for (const r of T) { const key = r.me ? 'me' : 'r' + r.rid; save.points[key] = (save.points[key] || 0) + r.points; }
    save.places.push(me.place); save.race++;
  }
  return { table: T, place: me.place, time: me.time, prize, coins: g.coins, record };
}
function standings(save) {
  const mate = RIVALS.findIndex((r) => r.house === save.house && r.body === save.body);
  const T = [{ me: true, name: 'Вы', en: 'You', house: save.house, body: save.body, points: save.points.me || 0 }]
    .concat(RIVALS.map((r, i) => ({ ...r, rid: i, points: save.points['r' + i] || 0 })).filter((r) => r.rid !== mate));
  T.sort((a, b) => b.points - a.points || (a.me ? -1 : b.me ? 1 : 0));
  T.forEach((r, i) => { r.place = i + 1; });
  return T;
}
function nextCup(save) { save.cups.push(standings(save).find((r) => r.me).place); save.race = 0; save.cup++; save.points = {}; save.places = []; }

/* ---------- Боты: играют тем же вводом, что и человек ---------- */
const BOTS = ['zero', 'random', 'novice', 'casual', 'pro'];
function createBot(kind, seed) {
  const rng = mulberry32(seed * 53 + 11), st = { wait: 0, x: 0, y: 0, out: { x: 0, y: 0, danger: false }, hold: 0, rollAt: 0, ex: 0, ey: 0 };
  return (g, dt) => {
    const I = g.input, r = g.me;
    if (kind === 'zero') return;
    if (kind === 'random') {
      st.wait -= dt;
      if (st.wait <= 0) { st.wait = 0.2 + rng() * 0.6; st.x = (rng() * 2 - 1) * 0.6; st.y = (rng() * 2 - 1) * 0.5; if (rng() < 0.1) I.boost = true; if (rng() < 0.05) I.roll = rng() < 0.5 ? -1 : 1; }
      I.dx = st.x * dt; I.dy = st.y * dt;
      return;
    }
    const pro = kind === 'pro', weak = kind === 'novice';
    st.wait -= dt;
    if (st.wait <= 0) {
      st.wait = pro ? 0.05 : weak ? 0.45 + rng() * 0.35 : 0.24 + rng() * 0.16;
      if (!pro && rng() < 0.25) { const e = weak ? 1.7 : 1; st.ex = (rng() * 2 - 1) * 4.6 * e; st.ey = (rng() * 2 - 1) * 3.6 * e; } // рука гуляет
      r.ox = 0; r.oy = 0;
      pilot(g, r, pro ? 0.34 : 0.3, st.out);
      // человек видит не всё: на казуальном уровне опасность замечает не всегда
      const orb = g.plan.orbs[r.no];
      if (orb && orb.d - r.d < 45 && !st.out.danger && (pro || rng() < 0.8)) { const k = g.me.place === 1 ? 'shield' : pro ? 'gust' : 'bolt'; for (let i = r.no; i < orb.next; i++) if (g.plan.orbs[i].kind === k) { st.out.x = g.plan.orbs[i].x; st.out.y = g.plan.orbs[i].y; } }
      st.x = st.out.x + (pro ? 0 : st.ex); st.y = st.out.y + (pro ? 0 : st.ey);
    }
    // палец ведёт цель с человеческой скоростью: доли ширины кадра в секунду
    const lim = (pro ? 1.5 : weak ? 0.45 : 0.62) * dt;
    I.dx = clamp((st.x - r.tx) / CFG.dragX, -lim, lim); I.dy = clamp((st.y - r.ty) / CFG.dragY, -lim, lim);
    if (g.t < 0) { I.dx = I.dy = 0; if (pro && g.t > -0.05) I.boost = true; return; }
    st.hold = r.meter >= 1 && r.boost <= 0.2 ? st.hold + dt : 0;
    if (st.hold > (pro ? 0.15 : weak ? 3.5 : 1.6) && !st.out.danger && Math.abs(sample(g.T, r.d + r.v, pilotS).k) < (pro ? 0.012 : 0.02)) { I.boost = true; st.hold = 0; }
    for (const b of g.bolts) if (b.to === 0 && b.gap < 17 && !b.botSeen) { b.botSeen = true; if (rng() < (pro ? 0.97 : weak ? 0.12 : 0.45)) I.roll = r.x > 0 ? -1 : 1; }
  };
}
/* Целая гонка ботом. Возвращает сводку. */
function simRace(opt, kind, maxT) {
  const g = createRace(opt), bot = createBot(kind, opt.seed || 1), log = { hits: 0, places: [], top: 0, minGap: 1e9 };
  let left = 0;
  while (!g.over && g.t < (maxT || 240)) {
    bot(g, CFG.step); stepRace(g, CFG.step);
    for (const e of g.ev) if (e.t === 'hit' && e.r === 0) log.hits++;
    g.ev.length = 0; log.top = Math.max(log.top, g.me.v);
    if ((left -= CFG.step) <= 0) { left = 5; log.places.push(g.me.place); }
  }
  const T = results(g), me = T.find((r) => r.me);
  return { g, place: me.place, time: me.time, done: !!g.me.fin, coins: g.coins, rings: g.ringsHit, ringsAll: g.plan.rings.length, coinsAll: g.plan.coins.length, near: g.near, dodges: g.dodges, hits: log.hits, places: log.places, top: log.top, table: T, gap: T[1].time - T[0].time, spread: T[7].time - T[0].time };
}
/* Куда бот тратит монеты: самое дешёвое, при равенстве — по порядку пользы */
function shopBot(save) {
  const pref = [0, 2, 3, 1];
  for (;;) {
    let best = -1;
    for (const k of pref) { const c = cost(save, k); if (c && c <= save.coins && (best < 0 || c < cost(save, best))) best = k; }
    if (best < 0) return;
    buy(save, best);
  }
}
function simCup(kind, seed) {
  const save = newSave(), out = [];
  for (let i = 0; i < RACES.length; i++) {
    const r = simRace({ race: i, seed: seed * 101 + i, up: save.up.slice(), house: save.house, body: save.body, cup: 0 }, kind);
    settle(save, r.g); out.push(Object.assign(r, { up: save.up.slice(), g: null }));
    if (kind !== 'zero') shopBot(save);
  }
  return { races: out, save, place: standings(save).find((r) => r.me).place, points: save.points.me };
}
/* КОНЕЦ ЯДРА */
