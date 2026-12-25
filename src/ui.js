/* Экраны и HUD — DOM поверх кадра. Тексты на двух языках (?lang=en). Логика переходов — в main.js (go). */

const EN = /[?&]lang=en/.test(location.search), tr = (ru, en) => (EN ? en : ru), $ = (id) => document.getElementById(id);
const nm = (o) => (EN ? o.en : o.name), IC = (k) => `<img src="assets/ui/${k}.webp" alt="" draggable="false">`;
const NOTES = { // заставки гонок: погода и опасность
  r1: tr('Тёплый ветер и древние колонны в воде.', 'A warm wind and ancient columns in the water.'),
  r2: tr('Стволы-великаны выходят из тумана в последний миг.', 'Giant trunks step out of the mist at the last moment.'),
  r3: tr('Каменные иглы, подвесные мосты и поезд на виадуке.', 'Stone needles, rope bridges and a train on the viaduct.'),
  r4: tr('Два круга через большой зал. Призраки дорогу не уступают.', 'Two laps through the great hall. Ghosts do not give way.'),
  r5: tr('Смерчи и щупальца. Луч света на воде — туда ударит молния.', 'Waterspouts and tentacles. Lightning strikes where the light falls.'),
  r6: tr('Дракон проснулся и летит прямо перед вами.', 'The dragon is awake and flies right ahead of you.'),
};
const MOTTO = [tr('Холодный расчёт', 'Cold precision'), tr('Огонь впереди всех', 'Fire ahead of all'), tr('Лёгкость и поворот', 'Light in every turn'), tr('Удар без промаха', 'A strike that lands')];
const mmss = (t) => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1).replace('.', EN ? '.' : ','); };
const nth = (n) => (EN ? n + (['st', 'nd', 'rd'][n - 1] || 'th') : n + '-е');

const UI = { act: {}, cache: {}, sayAt: 0, tipEnd: 0 };
const put = (el, html) => { if (UI.cache[el.id] !== html) { el.innerHTML = html; UI.cache[el.id] = html; } };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const [k, v] = b.dataset.a.split(':'); SND.init(); if (UI.act[k]) { log('input', 'button', b.dataset.a); UI.act[k](v, b); } });

/* ---------- Экраны ---------- */
const SCR = {
  title() {
    const s = G.save, going = s.race > 0 || s.places.length, R = RACES[Math.min(s.race, 5)], first = !going && !s.cups.length;
    put($('title'), `<div class="veil-t"></div><div class="veil-b"></div><div class="head"><svg class="star"><use href="#star"/></svg><div class="logo">Witchwind</div><div class="sub">${tr('Кубок четырёх ветров', 'The Four Winds Cup')}</div></div><div class="sp"></div>
      <div class="foot"><button class="btn" data-a="play">${first ? tr('Играть', 'Play') : s.race > 5 ? tr('К итогам кубка', 'Cup results') : tr('Продолжить кубок', 'Continue the cup')}${first ? '' : `<small>${s.race > 5 ? '' : tr('Гонка', 'Race') + ' ' + (s.race + 1) + ' · ' + nm(R)}</small>`}</button>
      <div class="row"><button class="btn line" data-a="rider">${tr('Гонщик', 'Rider')}</button>${first ? '' : `<button class="btn line" data-a="shop">${tr('Мастерская', 'Workshop')}</button>`}<button class="btn line" data-a="settings">${tr('Настройки', 'Settings')}</button></div>
      <button class="cheat" data-a="${s.unlockAll ? 'races' : 'unlock'}">${s.unlockAll ? tr('Все уровни открыты · выбрать гонку', 'All levels open · pick a race') : tr('Открыть все уровни', 'Unlock all levels')}</button></div>`);
  },
  rider() {
    const s = G.save, h = HOUSES[s.house];
    put($('rider'), `<div class="veil-t"></div><div class="veil-b"></div><h2 class="sub">${tr('Выберите ветер', 'Choose your wind')}</h2><div class="sp"></div>
      <div style="display:flex;flex-direction:column;gap:1.25rem"><div><div class="name">${nm(h)}</div><div class="txt">${EN ? h.windEn : h.wind} · ${MOTTO[s.house]}</div></div>
      <div class="crests">${HOUSES.map((q, i) => `<button class="${i === s.house ? 'on' : ''}" data-a="house:${i}" aria-label="${nm(q)}">${IC(q.id)}</button>`).join('')}</div>
      <div class="seg" style="margin-top:.35rem"><button class="${s.body === 'f' ? 'on' : ''}" data-a="body:f">${tr('Коса и лента', 'Braid')}</button><button class="${s.body === 'm' ? 'on' : ''}" data-a="body:m">${tr('Короткая стрижка', 'Short hair')}</button></div>
      <button class="btn" data-a="riderOk">${tr('Готово', 'Done')}</button></div>`);
  },
  intro() {
    const i = G.next, R = RACES[i]; put($('intro'), `<div class="veil-t"></div><div class="veil-b"></div><div class="sp"></div><div class="num">${G.free ? tr('Свободный полёт', 'Free flight') : tr('Гонка', 'Race') + ` ${i + 1} ${tr('из', 'of')} 6`}</div><h2>${nm(R)}</h2><div class="txt">${NOTES[R.id]}</div><div style="height:1.5rem"></div><button class="btn" data-a="start">${tr('На старт', 'To the start')}</button>`);
  },
  pause() { put($('pause'), `<h2>${tr('Пауза', 'Paused')}</h2><button class="btn" data-a="resume">${tr('Продолжить', 'Resume')}</button><button class="btn line" data-a="restart">${tr('Начать гонку заново', 'Restart the race')}</button><button class="btn line" data-a="settings:pause">${tr('Настройки', 'Settings')}</button><button class="btn line" data-a="quit">${tr('Выйти в меню', 'Quit to menu')}</button>`); },
  settings() {
    const s = G.save, seg = (k, cur, L) => `<div class="seg">${L.map(([v, t]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-a="set:${k}=${v}">${t}</button>`).join('')}</div>`, on = [[1, tr('Вкл.', 'On')], [0, tr('Выкл.', 'Off')]];
    put($('settings'), `<h2>${tr('Настройки', 'Settings')}</h2><div class="row"><div class="opt" style="flex:1"><span>${tr('Звук', 'Sound')}</span>${seg('sound', s.sound, on)}</div><div class="opt" style="flex:1"><span>${tr('Музыка', 'Music')}</span>${seg('music', s.music, on)}</div></div>
      <div class="opt"><span>${tr('Чуткость метлы', 'Broom sensitivity')}</span>${seg('sens', s.sens, [[0.75, tr('Мягкая', 'Soft')], [1, tr('Обычная', 'Normal')], [1.35, tr('Острая', 'Sharp')]])}</div>
      <div class="opt"><span>${tr('Графика', 'Graphics')}</span>${seg('gfx', s.gfx, [[-1, tr('Авто', 'Auto')], [0, tr('Низкая', 'Low')], [1, tr('Средняя', 'Medium')], [2, tr('Высокая', 'High')]])}</div>
      <button class="btn" data-a="back">${tr('Готово', 'Done')}</button>
      <div class="row" style="justify-content:center;flex-wrap:wrap"><button class="cheat" data-a="${s.unlockAll ? 'relock' : 'unlock'}">${s.unlockAll ? tr('Закрыть уровни обратно', 'Lock levels again') : tr('Открыть все уровни', 'Unlock all levels')}</button><button class="cheat" data-a="wipe">${UI.sure ? tr('Точно сбросить?', 'Really reset?') : tr('Сбросить прогресс', 'Reset progress')}</button><button class="cheat" data-a="dev">${tr('Панель разработчика', 'Developer panel')}</button></div>`);
  },
  races() {
    const s = G.save; put($('races'), `<h2>${tr('Все гонки', 'All races')}</h2><div id="racesList">${RACES.map((R, i) => { const ok = s.unlockAll || i <= s.race || s.cups.length; return `<button class="${ok ? '' : 'lock'}" data-a="free:${i}"><span class="n">${i + 1}</span><span><b>${nm(R)}</b><em>${s.best[R.id] ? tr('Рекорд', 'Best') + ' ' + mmss(s.best[R.id]) : tr('Ещё не пройдена', 'Not finished yet')}</em></span></button>`; }).join('')}</div><button class="btn line" data-a="home">${tr('Назад', 'Back')}</button>`);
  },
  results() {
    const r = G.res, T = r.table, s = G.save, last = s.race > 5 && !G.free, head = [tr('Победа!', 'Victory!'), tr('Второе место', 'Second place'), tr('Третье место', 'Third place')][r.place - 1] || nth(r.place) + tr(' место', ' place');
    put($('results'), `<div class="veil-t"></div><div class="big">${head}</div><div class="sub">${mmss(r.time)}${r.record ? ' · ' + tr('личный рекорд', 'personal best') : ''}</div><div class="sp"></div>
      <div class="sheet"><div class="tab">${T.map((q) => `<div class="${q.me ? 'me' : ''}"><span class="n">${q.place}</span><span>${IC(HOUSES[q.house].id)}</span><span>${nm(q)}</span><span class="t">${q.place === 1 ? mmss(q.time) : '+' + (q.time - T[0].time).toFixed(1).replace('.', EN ? '.' : ',')}</span><span class="p">${G.free ? '' : '+' + q.points}</span></div>`).join('')}</div>
      <div class="gain"><span>${IC('coin')}+${r.prize + r.coins}</span><em>${tr('приз', 'prize')} ${r.prize} · ${tr('собрано', 'collected')} ${r.coins}</em></div>
      <button class="btn" data-a="after">${last ? tr('Итоги кубка', 'Cup results') : tr('В мастерскую', 'To the workshop')}</button>${r.place > 1 ? `<button class="btn line" data-a="again">${tr('Перелететь ещё раз', 'Fly it again')}</button>` : ''}</div>`);
  },
  shop() {
    const s = G.save, R = RACES[Math.min(s.race, 5)], st = standings(s), me = st.find((q) => q.me);
    put($('shop'), `<div class="veil-t"></div><div class="veil-b"></div><div class="top"><h2>${tr('Мастерская', 'Workshop')}</h2><div class="coins">${IC('coin')}<span id="shopCoins">${s.coins}</span></div></div>${s.places.length ? `<div class="txt" style="text-shadow:0 0 .5rem #000">${tr('В кубке вы', 'Cup standing')}: ${nth(me.place)} · ${me.points} ${tr('очк.', 'pts')}</div>` : ''}<div class="sp"></div>
      <div style="display:flex;flex-direction:column;gap:.7rem"><div class="parts">${PARTS.map((p, k) => { const c = cost(s, k), l = s.up[k]; return `<button class="part ${G.part === k ? 'on' : ''} ${c && s.coins < c ? 'poor' : ''} ${c ? '' : 'max'}" data-a="buy:${k}"><b>${nm(p)}</b><em>${EN ? p.doesEn : p.does}</em><div class="pips">${[0, 1, 2, 3, 4].map((i) => `<i class="${i < l ? 'on' : ''} ${G.fresh === k && i === l - 1 ? 'new' : ''}"></i>`).join('')}</div><div class="cost">${c ? IC('coin') + c : tr('Предел', 'Maxed')}</div></button>`; }).join('')}</div>
      <button class="btn" data-a="${s.race > 5 ? 'cup' : 'fly'}">${s.race > 5 ? tr('Итоги кубка', 'Cup results') : tr('Лететь дальше', 'Fly on')}<small>${s.race > 5 ? '' : tr('Гонка', 'Race') + ' ' + (s.race + 1) + ' · ' + nm(R)}</small></button></div>`);
  },
  final() {
    const T = standings(G.save), me = T.find((q) => q.me), p = me.place, h = [tr('Кубок ваш!', 'The cup is yours!'), tr('Серебро кубка', 'Silver'), tr('Бронза кубка', 'Bronze')][p - 1] || nth(p) + tr(' место в кубке', ' in the cup');
    put($('final'), `<div class="veil-t"></div><div class="top"><div class="big">${h}</div></div><img class="cupimg" src="assets/ui/${['cup', 'silver', 'bronze'][p - 1] || 'coin'}.webp" alt=""><div class="sp"></div>
      <div class="sheet"><div class="tab">${T.map((q) => `<div class="${q.me ? 'me' : ''}"><span class="n">${q.place}</span><span>${IC(HOUSES[q.house].id)}</span><span>${nm(q)}</span><span class="t"></span><span class="p">${q.points}</span></div>`).join('')}</div>
      <button class="btn" data-a="newcup">${tr('Новый кубок', 'New cup')}<small>${tr('Соперники станут быстрее, метла останется', 'Rivals get faster, your broom stays')}</small></button><button class="btn line" data-a="home">${tr('В меню', 'Menu')}</button></div>`);
  },
  race() {
    const h = HOUSE_GLOW[G.save.house].map((v) => Math.round(255 * Math.min(1, 0.35 + v * 0.65))); document.documentElement.style.setProperty('--house', `rgb(${h})`);
    if (!UI.arcs) { UI.arcs = [0, 1, 2].map((i) => { const a0 = -90 + i * 120 + 6, a1 = a0 + 108, P = (a) => [Math.cos(a * Math.PI / 180) * 51, Math.sin(a * Math.PI / 180) * 51], [x0, y0] = P(a0), [x1, y1] = P(a1), d = `M${x0} ${y0}A51 51 0 0 1 ${x1} ${y1}`, L = 108 / 360 * 2 * Math.PI * 51; return { d, L }; }); $('arcs').innerHTML = UI.arcs.map((q) => `<path class="trk" d="${q.d}"/><path class="fil" d="${q.d}" stroke-dasharray="${q.L} 999" stroke-dashoffset="${q.L}"/>`).join(''); UI.fil = [...$('arcs').querySelectorAll('.fil')]; $('btnBoost').querySelector('span').textContent = tr('Рывок', 'Boost'); }
    const g = G.show.g; $('road').innerHTML = g.racers.map((r) => `<i class="${r.me ? 'me' : ''}" style="background:rgb(${HOUSE_RGB[r.house].map((v) => Math.round(255 * Math.min(1, Math.pow(v * 1.7, 0.45))))})"></i>`).join(''); UI.dots = [...$('road').children]; UI.pl = 0; UI.val = {}; $('say').innerHTML = ''; $('cnt').textContent = ''; $('charm').className = ''; $('alarm').className = ''; $('swipe').className = ''; tip('');
  },
};
function show(name) { for (const s of document.querySelectorAll('.scr')) s.classList.toggle('on', s.id === name || (name === 'pause' && s.id === 'race')); if (SCR[name]) SCR[name](); }

/* ---------- HUD гонки ---------- */
function hud(g, dt) {
  const me = g.me, V = UI.val, P = g.plan, set = (k, v, f) => { if (V[k] !== v) { V[k] = v; f(v); } };
  set('pl', me.place, (v) => { const e = $('place'), up = UI.pl && v < UI.pl; e.firstElementChild.textContent = v; if (UI.pl) { e.className = ''; void e.offsetWidth; e.className = up ? 'up' : 'down'; } UI.pl = v; });
  set('co', g.coins, (v) => { $('purse').lastElementChild.textContent = v; }); const span = P.finish - P.start; g.racers.forEach((r, i) => { UI.dots[i].style.left = clamp((r.d - P.start) / span, 0, 1) * 100 + '%'; });
  if (g.T.closed) set('lap', me.lapN, (v) => { $('lap').textContent = tr('Круг', 'Lap') + ' ' + v + '/' + g.T.laps; }); else set('lap', 0, () => { $('lap').textContent = ''; });
  UI.arcs.forEach((q, i) => { const k = clamp(me.meter - i, 0, 1); set('m' + i, Math.round(k * 60), () => { UI.fil[i].style.strokeDashoffset = q.L * (1 - k); UI.fil[i].style.opacity = k >= 1 ? 1 : 0.6; }); });
  set('rd', me.meter >= 1 && me.boost <= 0.25 && !me.fin, (v) => $('btnBoost').classList.toggle('ready', v));
  set('sh', me.shield > 0, (v) => { $('charm').className = v ? 'on' : ''; if (v) $('charm').firstElementChild.src = 'assets/ui/shield.webp'; }); if (me.shield > 0) $('charm').lastElementChild.style.transform = `scaleX(${me.shield / CFG.shieldTime})`;
  const bolt = g.bolts.some((b) => b.to === 0 && b.warned), burn = g.fires.some((z) => z.t > -z.len && Math.abs(me.x - z.x) < z.r + 0.6); set('al', bolt ? 1 : burn ? 2 : 0, (v) => { $('alarm').className = v === 1 ? 'on' : v === 2 ? 'on fire' : ''; $('swipe').className = v === 1 ? 'on' : ''; });
  const now = performance.now(); if (UI.sayAt && now > UI.sayAt) { UI.sayAt = 0; for (const d of $('say').children) d.classList.add('out'); } if (UI.tipEnd && now > UI.tipEnd) tip('');
}
function say(text, cls, ms) { $('say').innerHTML = `<div class="in ${cls || ''}">${text}</div>`; UI.sayAt = performance.now() + (ms || 1100); }
function tip(text, ms) { const e = $('tip'); if (text) e.innerHTML = text; e.classList.toggle('out', !text); UI.tipEnd = text ? performance.now() + (ms || 4200) : 0; }
function count(n) { const e = $('cnt'); e.textContent = n; e.className = ''; void e.offsetWidth; e.className = 'in'; }
let toastT = 0; function toast(m) { const e = $('toast'); e.textContent = m; e.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.add('hide'), 1700); }
