import { LEVELS, DAILY } from './levels.js?v=1224100335';
import { Game, drawPiece, bumpSign } from './game.js?v=1224100335';
import { seasonOf, dress } from './season.js?v=1224100335';
import { artReady, bgUrl, hamster, sprite, hatIcon, setCrew, loadCrew } from './art.js?v=1224100335';
import { Sound, Buzz } from './audio.js?v=1224100335';
import { parseShape, dims, mirror, solve } from './core.js?v=1224100335';
import { t, LANGS, setLang, lang, detect } from './i18n.js?v=1224100335';
import { portrait } from './people.js?v=1224100335';
import { ROOMS, furniture } from './house.js?v=1224100335';
import { icon } from './icons.js?v=1224100335';
import { CREW } from './endless.js?v=1224100335';
import { makeRun } from './run.js?v=1224100335';
import { makeAlbum } from './album.js?v=1224100335';
import { makeMaker, decode } from './maker.js?v=1224100335';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const PER = 10; // 한 장의 판 수

// ---------- 저장 ----------
const SAVE = 'tiltpack.v4';
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const save = Object.assign({ stars: {}, seen: {}, open: 0, bonus: 0, spent: 0, house: {}, story: {}, daily: { last: null, streak: 0, stars: {} }, set: { music: 1, sfx: 1, vib: 1, lang: null } }, load(SAVE));
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) { /* 저장 못 해도 계속 */ } };
if (!load(SAVE)) { // 옛 버전에서 넘어옴: 모은 별은 꾸미기에 쓰게, 진행은 같은 장까지 열어 준다
  const old = load('tiltpack.v2') || load('tiltpack.v1');
  if (old?.stars) {
    save.bonus = Object.values(old.stars).reduce((a, b) => a + b, 0);
    const far = Math.max(-1, (old.open || 0) - 1, ...Object.keys(old.stars).map(Number));
    save.open = Math.min(5, Math.floor((far + 1) / 5)) * PER;
  }
  store();
}
const wallet = () => Object.values(save.stars).reduce((a, b) => a + b, 0) + save.bonus - save.spent;
function applySettings() { Sound.set(save.set.sfx, save.set.music); Buzz.set(save.set.vib); }
setLang(save.set.lang || detect()); applySettings();

// ---------- 장과 짐 설명 ----------
const CH = [ // 짐 그림, 배경
  ['box', 0], ['heavy', 1], ['glass', 2], ['soft', 3], ['wall', 4], ['balloon', 6], ['sticky', 7], ['ball', 8], ['box', 9], ['box', 5],
  ['cat', 6], ['key', 9], ['basket', 7], ['box', 3], ['box', 5], ['snow', 0], ['bump', 4],
].slice(0, Math.ceil(LEVELS.length / PER)); // 만들어 둔 판까지만
const TINT = { 10: '#ffe6ee', 11: '#e6e0ff', 12: '#e9f7dc', 13: '#a9b6ea', 14: '#fff0d8', 15: '#cfe4fb', 16: '#dff0d2' }; // 뒤쪽 장은 같은 방을 다른 시간의 빛으로
const B = (ty, s, x, y) => ({ t: ty, s, x, y });
const one = ty => ({ t: ty, s: '00' });
const DEMO = {
  box: [{ w: 3, h: 3, ex: 0, items: [{ t: 'box', s: '00 01' }, { t: 'box', s: '00 01' }], acts: 'DRD' }],
  heavy: [{ w: 4, h: 3, ex: 0, placed: [B('heavy', '00', 0, 2), B('box', '00', 1, 2)], items: [], acts: 'RL' }],
  glass: [{ w: 2, h: 4, ex: 0, items: [one('glass')], acts: 'D', bad: 1 },
    { w: 2, h: 4, ex: 0, placed: [B('box', '00 10', 0, 3)], items: [one('glass')], acts: 'D' },
    { w: 2, h: 4, ex: 0, placed: [B('glass', '00', 0, 3)], items: [one('heavy')], acts: 'D', bad: 1 }],
  soft: [{ w: 2, h: 5, ex: 0, placed: [B('soft', '00', 0, 4)], items: [one('glass')], acts: 'D' },
    { w: 2, h: 5, ex: 0, placed: [B('soft', '00', 1, 4)], items: [one('glass')], acts: 'D', bad: 1 }],
  wall: [{ w: 3, h: 3, ex: 1, walls: ['12'], items: [one('box')], acts: 'DR' }],
  balloon: [{ w: 3, h: 3, ex: 0, items: [one('balloon')], acts: 'DLR' },
    { w: 3, h: 3, ex: 0, placed: [B('balloon', '00', 1, 0), B('box', '00', 0, 2)], items: [], acts: 'RL' }],
  sticky: [{ w: 3, h: 3, ex: 0, items: [one('sticky'), one('box')], acts: 'DRDR' }],
  ball: [{ w: 3, h: 3, ex: 1, placed: [B('box', '00', 1, 2)], items: [one('ball'), one('ball')], acts: 'DD' }],
  cat: [{ w: 4, h: 3, ex: 0, placed: [B('cat', '00', 0, 2), B('box', '00', 0, 1)], items: [], acts: 'RR' }],
  key: [{ w: 3, h: 3, ex: 0, locks: ['22'], items: [one('key'), one('box')], acts: 'DRDR' }],
  basket: [{ w: 2, h: 3, ex: 0, placed: [B('basket', '00', 0, 2)], items: [one('glass')], acts: 'DR' }],
};
DEMO.snow = [{ w: 3, h: 3, ex: 0, items: [one('snow'), one('snow')], acts: 'DD' }, { w: 3, h: 3, ex: 0, placed: [B('snow', '00', 0, 2), B('snow', '00', 2, 2)], items: [], acts: 'R' }];
DEMO.bump = [{ w: 3, h: 3, ex: 0, placed: [B('box', '00', 0, 2)], items: [{ ...one('box'), b: 1 }, one('box')], acts: 'DD' }];
DEMO.balloon[1] = { w: 3, h: 3, ex: 0, placed: [B('balloon', '00', 0, 1), B('box', '00', 0, 0)], items: [], acts: '' };
const TYPES = ['heavy', 'glass', 'soft', 'balloon', 'sticky', 'ball', 'cat', 'key', 'basket', 'snow'];
const kindsIn = lv => TYPES.filter(ty => ((lv.endless && !lv.only && run.run.types.includes(ty)) || lv.items.some(it => it.t === ty))).concat(lv.walls.length ? ['wall'] : [], lv.bump || lv.items.some(it => it.b) ? ['bump'] : []);

const chOf = i => Math.min(CH.length - 1, Math.floor(i / PER));
const name = i => `${chOf(i) + 1}-${i % PER + 1}`;
// 못 깬 판이 있어도 두 판 더 앞까지 열려 있다 — 한 판에서 막혀도 계속할 수 있게
const SNOW = 15, snowy = () => season?.fall === 'snow'; // 눈 오는 날의 이사: 겨울에는 처음부터 열려 있다
const unlocked = i => {
  if (chOf(i) === SNOW && snowy()) return i % PER === 0 || !!save.stars[i - 1] || !!save.stars[i];
  if (save.stars[i] || i <= save.open) return true;
  let miss = 0; for (let k = save.open; k < i; k++) if (!save.stars[k]) miss++;
  return miss <= 2;
};
const nextOpen = () => { for (let i = 0; i < LEVELS.length; i++) if (!save.stars[i] && unlocked(i) && i >= save.open) return i; for (let i = 0; i < LEVELS.length; i++) if (!save.stars[i]) return i; return 0; };
const chDone = c => { for (let i = 0; i < PER; i++) if (!save.stars[c * PER + i]) return false; return true; };

// ---------- 오늘의 이사 ----------
const dayNo = (d = new Date()) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 11, 1)) / 864e5);
const dailyLevel = n => { const k = ((n % (DAILY.length * 2)) + DAILY.length * 2) % (DAILY.length * 2); return k < DAILY.length ? DAILY[k] : mirror(DAILY[k - DAILY.length]); };
const streak = () => save.daily.last != null && dayNo() - save.daily.last <= 1 ? save.daily.streak : 0;

// ---------- 게임 화면 ----------
let my = null; // 만든 판·받은 판을 하는 중이면 {code, mine}
let cur = 0, day = null, curLv = LEVELS[0]; // day: 오늘의 이사를 하는 중이면 그날 번호
const starRow = n => `<div class="stars">${[1, 2, 3].map(k => `<span class="${k <= n ? 'on' : ''}">★</span>`).join('')}</div>`;
const game = new Game($('#cv'), {
  onChange: refresh,
  canTilt: () => !curLv.endless || run.canTilt(),
  onWin: tilts => {
    if (save.mid && save.mid.k !== 'run') save.mid = null;
    const st = tilts <= curLv.par ? 3 : tilts <= curLv.par + 2 ? 2 : 1;
    app.packed(curLv.items);
    const info = `<p>${t('winInfo', { n: tilts, p: curLv.par })}</p>`;
    if (!undone) app.goal('clean');
    if (my) { winMy(st, info); return; }
    app.goal('win'); if (st === 3) app.goal('three');
    if (day != null) { winDaily(st, info); return; }
    const c = chOf(cur);
    save.stars[cur] = Math.max(save.stars[cur] || 0, st);
    const thanks = chDone(c) && !save.story['b' + c];
    store();
    if ($('#play').classList.contains('off')) { home(); return; } // 그 사이 목록으로 나갔으면 별만 저장
    const last = cur >= LEVELS.length - 1;
    modal(`<canvas class="ham" width="260" height="260"></canvas><h2>${t('win')}</h2>${starRow(st)}${info}
      <div class="btns"><button class="btn" data-a="retry">${t('again')}</button><button class="btn main" data-a="${thanks ? 'thanks' : last ? 'menu' : 'next'}">${last && !thanks ? t('list') : t('nextBtn')}</button></div>`);
    drawHam($('#layer .ham'), 'carry');
  },
  onBreak: () => {
    if ($('#play').classList.contains('off')) return; // 깨지는 사이 목록으로 나감
    app.goal('break');
    if (curLv.endless) { run.broke(); return; }
    const y = game.st.why || {};
    const why = y.k === 'heavy' ? t('whyHeavy') : t(y.side ? 'whySlide' : 'whyFall', { n: y.dist });
    modal(`<canvas class="ham" width="260" height="260"></canvas><h2>${t('crash')}</h2><p>${why}</p>
      <div class="btns"><button class="btn" data-a="retry">${t('again')}</button><button class="btn main" data-a="undo">${t('undo')}</button></div>`);
    drawHam($('#layer .ham'), 'surprised');
  },
  onStuck: refresh,
  onRow: n => app.goal('row', n),
  onTilt: () => app.goal('tilt'), onSnow: () => app.goal('snow'),
});
function winMy(st, info) { // 만든 판이나 친구가 보낸 판
  if ($('#play').classList.contains('off')) return;
  modal(`<canvas class="ham" width="260" height="260"></canvas><h2>${t('win')}</h2>${starRow(st)}${info}
    <div class="btns"><button class="btn" data-a="retry">${t('again')}</button><button class="btn main" data-a="${my.mine ? 'maker' : 'reply'}">${t(my.mine ? 'mkBack' : 'mkReply')}</button></div>`);
  drawHam($('#layer .ham'), 'cheer');
}
function winDaily(st, info) {
  const D = save.daily, first = D.last !== day;
  if (first) { D.streak = D.last === day - 1 ? D.streak + 1 : 1; D.last = day; D.stars = {}; save.cnt.streak = Math.max(save.cnt.streak || 0, D.streak); }
  app.goal('daily');
  const old = D.stars[day] || 0; // 처음 깨거나 더 잘하면 그만큼 별을 준다
  if (st > old) { save.bonus += st - old; D.stars[day] = st; }
  store();
  if ($('#play').classList.contains('off')) { home(); return; }
  modal(`<canvas class="ham" width="260" height="260"></canvas><h2>${t('dailyWin')}</h2>${starRow(st)}${info}
    <p class="streak">${icon('fire', 22)} ${t('streak', { n: D.streak })}<br><small>${t('tomorrow')}</small></p>
    <div class="btns"><button class="btn" data-a="retry">${t('again')}</button><button class="btn main" data-a="menu">${t('ok')}</button></div>`);
  drawHam($('#layer .ham'), 'cheer');
}

const app = { $, $$, t, game, save, store, modal: h => modal(h), toast: m => toast(m), Sound, Buzz, drawHam: (c, p, w, n) => drawHam(c, p, w, n), packed: l => album.packed(l), setCrew: k => { setCrew(k).then(() => { hamDrawn = ''; }); }, season: f => dress($('#season'), f ? { fall: f } : season), xmasBox: () => season?.box, portrait, showKind: k => showKind(k), openBox: (lv, a) => open(lv, a, ''), setBox: lv => { curLv = lv; legend(lv); fitBg(); }, goal: (k, n) => album.goal(k, n), befriend: (i, n) => album.friends.add(i, n), openAlbum: k => album.open(k), clearMode: () => { my = null; day = null; }, sendPic: (c, x, u) => sendPic(c, x, u), beginRun: d => startRun(d), dayNo: () => dayNo(), wallet: () => wallet(), show: id => { show(id); fitBg(); }, onHat: () => { hamDrawn = ''; },
  drawIcon: (c, k, n) => drawIcon(c, k, n), drawPieceOn: (c, it) => drawPieceOn(c, it), playMy: (lv, code, mine) => playMy(lv, code, mine) };
let season = seasonOf();
const album = makeAlbum(app), run = makeRun(app), maker = makeMaker(app);
let undone = false, hamDrawn = '';
function keepMid() { // 하던 판 저장
  if (game.won || !game.st || game.st.broken != null || curLv.endless || my) return;
  save.mid = game.st.placed.length || game.hist.length ? { k: day != null ? 'day' : 'lv', i: day != null ? day : cur, g: game.dump() } : null; store();
}

function refresh() {
  const lv = curLv; if (!game.st) return;
  if (lv.endless) {
    for (const [id, bad] of [['#bL', game.pv.L], ['#bR', game.pv.R], ['#bDrop', game.pv.dropWhy]]) { $(id).classList.toggle('warn', !!bad); $(id).disabled = false; }
    run.change(); return;
  }
  keepMid();
  $('#tiltInfo').innerHTML = `${t('tilts')} <b>${game.st.tilts}</b><br>★★★ ${t('par', { n: lv.par })}`;
  const over = game.won || game.st.broken != null;
  $('#bDrop').disabled = over || game.st.next >= lv.items.length;
  $('#bL').disabled = $('#bR').disabled = over;
  $('#bDrop').classList.toggle('warn', !!game.pv.dropWhy);
  $('#bL').classList.toggle('warn', !!game.pv.L);
  $('#bR').classList.toggle('warn', !!game.pv.R);
  $('#bUndo').classList.toggle('stuck', game.stuck);
  $('#bUndo').innerHTML = `${icon('undo', 20)} ${t(game.stuck ? 'stuck' : 'undo')}`; $('#bUndo').disabled = false;
}

function playMy(lv, code, mine) { run.leave(); day = null; my = { code, mine }; open(lv, t(mine ? 'myBox' : 'fromFriend'), ''); }
function start(i) { run.leave(); my = null; cur = i; day = null; open(LEVELS[i], name(i), t('ch' + chOf(i))); }
function startRun(today) { my = null; day = null; run.start(today === true); }
function resumeMid() { // 하던 자리에서 이어하기
  const m = save.mid; if (!m) return false;
  try {
    if (m.k === 'run') { my = null; day = null; run.resume(m); return true; }
    if (m.k === 'day' && m.i !== dayNo()) return false;
    m.k === 'day' ? startDaily() : start(m.i); game.restore(m.g); return true;
  } catch (e) { save.mid = null; store(); return false; }
}
function startDaily() { run.leave(); my = null; day = dayNo(); open(dailyLevel(day), t('daily'), ''); }
function open(lv, a, b) {
  curLv = lv; if (!lv.endless) lv.teach = day == null && !my && cur < 3; undone = false;
  show('play'); $('#play').classList.toggle('endless', !!lv.endless);
  $('#lvTitle b').textContent = a; $('#lvTitle span').textContent = b;
  const kinds = legend(lv); if (!lv.endless) app.season(day == null && !my && chOf(cur) === SNOW ? 'snow' : null);
  game.resize(); game.load(lv); fitBg();
  if (lv.endless) return;
  // 처음 만나는 의뢰인 → 처음 보는 짐 설명
  const fresh = (day == null && !my && cur === 0 ? ['box'] : []).concat(kinds).filter(k => !save.seen[k]);
  const c = chOf(cur);
  if (day == null && !my && !save.story['a' + c]) story('a', c, fresh);
  else if (fresh.length) showKind(fresh[0], fresh.slice(1));
}
// 이 판에 나오는 특수한 짐: 아래에 늘 보이고, 누르면 설명이 다시 열린다
function legend(lv) {
  const kinds = kindsIn(lv), leg = $('#legend'); leg.innerHTML = '';
  leg.classList.remove('many');
  for (const k of kinds.length ? kinds : ['box']) {
    const b = document.createElement('button'); b.className = 'chip'; b.setAttribute('aria-label', t(k + '_t'));
    b.innerHTML = `<canvas width="60" height="60"></canvas><span>${t(k + '_c')}</span>`;
    b.onclick = () => { Sound.play('click'); showKind(k); };
    leg.appendChild(b);
    drawIcon(b.querySelector('canvas'), k, 56);
  }
  if (leg.offsetHeight > 60) leg.classList.add('many'); // 두 줄이 되면 그림만
  return kinds;
}

// ---------- 의뢰인 이야기 ----------
let more = [];
function story(ab, c, rest = []) {
  save.story[ab + c] = 1;
  if (ab === 'b') { save.bonus += 5; album.friends.add(c, 1); }
  store(); more = rest;
  modal(`<div class="who">${portrait(c, ab === 'a' ? 'ask' : 'thanks')}</div><h2>${ab === 'a' ? `${c + 1}. ${t('ch' + c)}` : t('moveDone')}</h2><p class="say">${t(ab + c)}</p>
    ${ab === 'b' ? `<p class="gift">★ ${t('gift', { n: 5 })}</p>` : ''}
    <div class="btns"><button class="btn main" data-a="${ab === 'b' ? (c < CH.length - 1 ? 'next' : 'menu') : rest.length ? 'more' : 'close'}">${t(ab === 'b' ? 'nextBtn' : 'ok')}</button></div>`);
  if (ab === 'b') { Sound.play('buy'); game.party(); }
}

// ---------- 짐 설명 카드 ----------
let demos = [];
function closeDemos() { demos.forEach(d => { d.g.destroy(); d.stop = true; }); demos = []; }
function showKind(k, rest = []) {
  save.seen[k] = 1; store(); more = rest;
  const D = DEMO[k];
  modal(`<h2>${t(k + '_t')}</h2><div class="demos n${D.length}">${D.map((d, i) => `<figure><canvas></canvas><figcaption class="${d.bad ? 'bad' : 'ok'}">${d.bad ? '✕' : '○'} ${t(`${k}_d${i + 1}`)}</figcaption></figure>`).join('')}</div>
    <p>${t(k + '_x')}</p><div class="btns"><button class="btn main" data-a="${rest.length ? 'more' : 'close'}">${t(rest.length ? 'nextBtn' : 'ok')}</button></div>`);
  $$('#layer .demos canvas').forEach((cv, i) => runDemo(cv, D[i]));
}
async function runDemo(cv, d) {
  const g = new Game(cv, {}, true), me = { g, stop: false }; demos.push(me);
  g.speed = 0.6;
  while (!me.stop) {
    g.load({ ew: 1, walls: [], ...d, items: [...d.items, { t: 'box', s: '00', hide: 1 }] });
    g.st.placed = (d.placed || []).map((p, i) => ({ i, t: p.t, cells: parseShape(p.s), sk: p.s, x: p.x, y: p.y }));
    g.changed();
    await wait(800);
    for (const a of d.acts) {
      if (me.stop) return;
      if (a === 'D') g.doDrop(); else g.doTilt(a === 'L' ? -1 : 1);
      while (g.busy && !me.stop) await wait(40);
      await wait(550);
    }
    await wait(900);
  }
}

// ---------- 화면 전환과 배경 ----------
function show(id) {
  Sound.song(id === 'room' || id === 'maker' ? 'home' : id === 'play' && curLv.endless ? (run.run?.flash ? 'flash' : 'run') : id === 'play' && day == null && !my && chOf(cur) === 13 ? 'night' : season?.song || 'main');
  for (const s of ['title', 'play', 'room', 'maker']) $('#' + s).classList.toggle('off', s !== id); }
// 그림 속 바닥선이 상자(가구) 바로 뒤에 오게 맞춘다
const BG = { w: 1024, h: 1792, line: 0.67, x: [0, 0, 0, .5, .5, .3, 0, 0, 1, 0] };
function setBg(n, floorY, tint) {
  const e = $('#bg'), W = innerWidth, H = innerHeight, y = floorY ?? H * 0.67;
  const s = Math.max(W / BG.w, y / (BG.h * BG.line), (H - y) / (BG.h * (1 - BG.line)));
  e.style.backgroundImage = `url("${bgUrl(n)}")`;
  e.style.backgroundColor = tint || '#fff'; e.style.backgroundBlendMode = 'multiply';
  e.style.backgroundSize = `${BG.w * s}px ${BG.h * s}px`;
  e.style.backgroundPosition = `${(W - BG.w * s) * BG.x[n]}px ${y - BG.h * s * BG.line}px`;
}
function fitBg() {
  if (!$('#play').classList.contains('off')) {
    const L = game.layout(), ch = curLv.endless ? run.run?.sent % CH.length || 0 : my ? my.code.length % CH.length : day != null ? day % CH.length : chOf(cur), [, n] = CH[ch];
    setBg(n, $('#cv').getBoundingClientRect().top + L.cy + curLv.h * L.c / 2 - 14, curLv.endless ? '' : TINT[ch]);
  } else if (!$('#room').classList.contains('off')) layRoom();
  else setBg(0);
}
addEventListener('resize', () => setTimeout(fitBg, 0));
function drawHam(cv, pose, who = save.crew, now) {
  const go = () => {
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
  hamster(g, pose, cv.width / 2, cv.height - 6, Math.min(cv.width, cv.height) * (save.hat ? 0.55 : 0.7), false, who); };
  if (now) go(); else loadCrew(who).then(() => { if (cv.isConnected) go(); });
}

// ---------- 첫 화면 ----------
let openCh = null;
function home() { show('title'); buildHome(); fitBg(); }
function buildHome() {
  const n = nextOpen(), done = save.daily.last === dayNo();
  $('#title h1').textContent = t('title'); $('#title .tag').textContent = t(season?.hi || 'tag'); $('#title .tag').classList.toggle('hi', !!season?.hi);
  const gf = save.gift !== dayNo(); $('#bGift').innerHTML = `${icon('gift', 40)}${gf ? '<b>!</b>' : ''}`; $('#bGift').classList.toggle('new', gf); $('#bGift').setAttribute('aria-label', t('giftDay'));
  const m = save.mid, mine = m && m.k === 'lv' && unlocked(m.i) ? m.i : null; // 하던 판이 있으면 그 자리부터
  $('#bGo').innerHTML = `${icon('play', 22)} ${t('cont')} <small>${name(mine ?? n)}</small>`; $('#bGo').onclick = () => { tap(); if (mine == null || !resumeMid()) start(n); };
  const B = save.run; $('#bRun').innerHTML = `<i>${icon('truck', 40)}</i><b>${t('run')}</b><small>${m?.k === 'run' ? t('resume') : B?.best ? t('bestN') + ' ' + B.best.toLocaleString('en-US') : t('runTag')}</small>`;
  $('#bRun').classList.toggle('new', !B || save.dayRun?.d !== dayNo() || run.ownable());
  $('#bDaily').innerHTML = `<i>${icon('box', 34)}</i><b>${t('daily')}</b><small>${done ? '✓ ' + t('doneToday') : streak() ? icon('fire', 15) + t('streak', { n: streak() }) : '★ +3'}</small>`;
  $('#bDaily').classList.toggle('new', !done);
  $('#bRoom').innerHTML = `<i>${icon('house', 34)}</i><b>${t('house')}</b><small>★ ${wallet()}</small>`;
  $('#bRoom').classList.toggle('new', canBuy() || (album.friends.visitor() != null && !album.friends.visited()) || album.hatBuyable());
  $('#bGoal').innerHTML = `<i>${icon('stamp', 34)}</i><b>${t('goalsShort')}</b><small>${album.left() ? t('goalLeft', { n: album.left() }) : '✓ ' + t('doneToday')}</small>`; $('#bGoal').classList.toggle('new', album.canClaim());
  $('#bMaker').innerHTML = `<i>${icon('pencil', 34)}</i><b>${t('maker')}</b><small>${t('makerTag')}</small>`;
  if (openCh == null) openCh = chOf(n);
  const g = $('#grid'); g.innerHTML = '';
  const list = CH.map(([pic], c) => [pic, c]); if (snowy() && list[SNOW]) list.unshift(list.splice(SNOW, 1)[0]);
  list.forEach(([pic, c]) => {
    const got = Array.from({ length: PER }, (_, i) => save.stars[c * PER + i] || 0).reduce((a, b) => a + b, 0), lock = !unlocked(c * PER);
    const h = document.createElement('button'); h.className = 'ch' + (lock ? ' lock' : '') + (openCh === c ? ' open' : '') + (c === SNOW && snowy() ? ' special' : '');
    h.innerHTML = `${portrait(c)}<span><b>${c + 1}. ${t('ch' + c)}</b><small>${lock ? icon('lock', 16) : `★ ${got}/${PER * 3}`}${c === SNOW && snowy() ? ' · ' + t('winter') : ''}</small></span><canvas width="56" height="56"></canvas>`;
    h.onclick = () => { tap(); openCh = openCh === c ? -1 : c; const y = $('#title').scrollTop; buildHome(); $('#title').scrollTop = y; };
    g.appendChild(h); drawIcon(h.querySelector('canvas'), pic, 50);
    if (openCh !== c) return;
    const row = document.createElement('div'); row.className = 'row';
    for (let i = c * PER; i < c * PER + PER; i++) {
      const b = document.createElement('button'), s = save.stars[i] || 0;
      b.className = 'lv' + (unlocked(i) ? '' : ' lock') + (i === n ? ' cur' : '');
      b.innerHTML = `${i % PER + 1}<small>${'★'.repeat(s)}</small>`;
      b.onclick = () => { tap(); start(i); };
      row.appendChild(b);
    }
    g.appendChild(row);
  });
}
async function sendPic(c, text, url) { // 그림을 보낸다. 그림을 못 보내는 기기는 글과 주소만
  try {
    const blob = await new Promise(ok => c.toBlob(ok, 'image/png')), file = new File([blob], 'hammy.png', { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: text + '\n' + url }); return; }
    if (navigator.share) { await navigator.share({ title: t('title'), text, url }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); toast(t('bragCopied')); } catch { prompt(t('brag'), text + ' ' + url); }
}
const tap = () => { Sound.unlock(); Sound.play('click'); };
function drawPieceOn(cv, it) { // 작은 칸에 짐 하나를 꽉 차게
  const g = cv.getContext('2d'), cells = parseShape(it.s), [w, h] = dims(cells), c = Math.min((cv.width - 8) / w, (cv.height - 8) / (h + (it.t === 'balloon' ? 0.2 : 0)), cv.height * 0.8);
  g.clearRect(0, 0, cv.width, cv.height); drawPiece(g, it.t, cells, (cv.width - w * c) / 2, (cv.height - h * c) / 2, c, false, false, { mood: 'idle', now: 1000 });
}
function drawIcon(cv, ty, cell) {
  const g = cv.getContext('2d'), W = cv.width; g.clearRect(0, 0, W, cv.height);
  if (ty === 'wall') {
    const n = W * 0.86;
    if (!sprite(g, 'wall', (W - n) / 2, (W - n) / 2, n, n)) { g.fillStyle = '#5a3216'; g.beginPath(); g.roundRect(W * .14, W * .14, W * .72, W * .72, W * .1); g.fill(); }
    return;
  }
  if (ty === 'bump') { bumpSign(g, W / 2, W / 2, W * 0.42, 1); return; }
  const c = ty === 'balloon' ? cell * 0.86 : cell; // 풍선은 매듭 자리를 남긴다
  drawPiece(g, ty, [[0, 0]], (W - c) / 2, (W - cell) / 2, c, false);
}

// ---------- 우리 집 ----------
let room = 0;
const canBuy = () => { const w = wallet(); return ROOMS.some((R, r) => R.items.some((f, i) => !save.house[r + '-' + i] && f.cost <= w)); };
function openRoom() { show('room'); buildRoom(); }
function buildRoom() {
  $('#wallet').textContent = '★ ' + wallet(); $('#bHat').innerHTML = hatIcon(save.hat || 'helmet'); $('#bHat').classList.toggle('new', album.hatBuyable());
  $('#roomTip').textContent = t('houseTip');
  $('#tabs').innerHTML = ROOMS.map((R, r) => `<button class="${r === room ? 'on' : ''}" data-r="${r}">${t('r' + r)}<small>${R.items.filter((_, i) => save.house[r + '-' + i]).length}/${R.items.length}</small></button>`).join('');
  $$('#tabs button').forEach(b => { b.onclick = () => { tap(); room = +b.dataset.r; buildRoom(); }; });
  const box = $('#floor'); box.innerHTML = '';
  ROOMS[room].items.forEach((f, i) => {
    const id = room + '-' + i, own = save.house[id];
    const b = document.createElement('button'); b.className = 'fur' + (own ? '' : ' ghost'); b.dataset.i = i;
    b.innerHTML = furniture(room, i) + (own ? '' : `<em class="${f.cost <= wallet() ? 'can' : ''}">★${f.cost}</em>`);
    b.onclick = () => {
      if (own) { b.classList.remove('wig'); void b.offsetWidth; b.classList.add('wig'); Sound.unlock(); Sound.play('rot'); return; }
      if (f.cost > wallet()) { Sound.unlock(); Sound.play('bad'); toast(t('need', { n: f.cost - wallet() })); return; }
      save.house[id] = 1; save.spent += f.cost; store();
      Sound.unlock(); Sound.play('buy'); Buzz.go(20); buildRoom();
      $(`#floor [data-i="${i}"]`).classList.add('pop'); hamMood = 'cheer'; hamUntil = performance.now() + 1500;
    };
    box.appendChild(b);
  });
  const v = album.friends.visitor(), V = $('#visit'); V.classList.toggle('off', v == null || room !== 0); if (v != null) { V.innerHTML = portrait(v) + (album.friends.visited() ? '' : '<b>♥</b>'); V.classList.toggle('new', !album.friends.visited()); }
  layRoom();
}
function layRoom() {
  const H = innerHeight, W = innerWidth, y = H * 0.56, rw = Math.min(W, 520, H * 0.72);
  setBg(0, y, ROOMS[room].tint);
  $$('#floor .fur').forEach(b => {
    const f = ROOMS[room].items[+b.dataset.i], w = f.w * rw / 100, h = w / f.ratio, u = rw / 100;
    b.style.cssText = `width:${w}px;height:${h}px;left:${W / 2 + (f.x - 50) * u - w / 2}px;top:${y + f.y * u * 1.25 - h}px;z-index:${f.rug ? 1 : f.y < 0 ? 0 : 10 + f.y}`;
  });
  const V = $('#visit'), vs = rw * 0.23; V.style.width = V.style.height = vs + 'px'; V.style.left = W / 2 + 31 * rw / 100 - vs / 2 + 'px'; V.style.top = Math.max(66, y - rw * 0.41 - vs) + 'px'; // 거실 오른쪽 벽의 창문
  const cv = $('#roomHam'), s = rw * 0.3;
  cv.style.width = cv.style.height = s + 'px'; cv.style.top = y + 34 * u100(rw) * 1.25 - s + 'px';
  hamW = rw;
}
const u100 = rw => rw / 100;
let hamW = 360, hamMood = 'idle', hamUntil = 0, hamX = 50, hamTo = 50, hamNext = 0;
setInterval(() => { // 방 안을 돌아다니는 햄스터
  if ($('#room').classList.contains('off')) return;
  const now = performance.now(), cv = $('#roomHam');
  if (now > hamNext) { hamTo = 25 + Math.random() * 50; hamNext = now + 3500 + Math.random() * 3500; }
  const d = hamTo - hamX, go = Math.abs(d) > 1 && now > hamUntil;
  if (go) hamX += Math.sign(d) * 0.9;
  const s = parseFloat(cv.style.width) || 100;
  const hop = go ? Math.abs(Math.sin(now / 90)) * 4 : now < hamUntil ? Math.abs(Math.sin(now / 130)) * 12 : 0;
  cv.style.transform = `translate(${innerWidth / 2 + (hamX - 50) * hamW / 100 - s / 2}px, ${-hop}px) scaleX(${go && d > 0 ? -1 : 1})`;
  const pose = now < hamUntil ? hamMood : now % 4000 < 150 ? 'idle_blink' : 'idle';
  if (hamDrawn !== pose) { const g = cv.getContext('2d'); g.clearRect(0, 0, 300, 300); if (hamster(g, pose, 150, 292, 165)) hamDrawn = pose; }
}, 50);
$('#visit').onclick = () => { Sound.unlock(); const V = $('#visit'); V.classList.remove('wig'); void V.offsetWidth; V.classList.add('wig'); hamMood = 'cheer'; hamUntil = performance.now() + 1500;
  if (album.friends.greet()) { Sound.play('buy'); Buzz.go(20); toast(t('visitHi')); buildRoom(); } else { Sound.play('pal'); toast(t('visitAgain')); } };
$('#roomHam').onclick = () => { Sound.unlock(); Sound.play('rot'); hamMood = Math.random() < 0.5 ? 'cheer' : 'carry'; hamUntil = performance.now() + 1300; };

// ---------- 설정 ----------
function settings() {
  const row = k => `<button class="set" data-k="${k}"><span>${t(k)}</span><i class="${save.set[k] ? 'on' : ''}"></i></button>`;
  modal(`<h2>${t('settings')}</h2>${row('music')}${row('sfx')}${row('vib')}
    <label class="set"><span>${t('lang')}</span><select>${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === lang() ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <div class="btns"><button class="btn main" data-a="close">${t('ok')}</button></div>`);
  $$('#layer .set[data-k]').forEach(b => { b.onclick = () => {
    const k = b.dataset.k; save.set[k] = save.set[k] ? 0 : 1; store(); applySettings(); Sound.unlock();
    b.querySelector('i').classList.toggle('on', !!save.set[k]); Sound.play('click'); if (k === 'vib') Buzz.go(30);
  }; });
  $('#layer select').onchange = e => { save.set.lang = e.target.value; store(); setLang(save.set.lang); texts(); buildHome(); settings(); };
}
function texts() { // 고정 글자
  document.body.style.setProperty('--warn', JSON.stringify(t('warn')));
  $('#bReset').innerHTML = `${icon('redo', 18)} ${t('reset')}`;
  $('#bSet').innerHTML = icon('gear', 26); $('#bHint').innerHTML = icon('bulb', 27); $('#bBack').innerHTML = $('#bRoomBack').innerHTML = $('#bMkBack').innerHTML = icon('menu', 24);
  for (const [id, k] of [['bSet', 'settings'], ['bHint', 'hint'], ['bBack', 'list'], ['bRoomBack', 'list'], ['bMkBack', 'list'], ['bHat', 'hats'], ['bL', 'tiltL'], ['bR', 'tiltR'], ['bDrop', 'dropIn'], ['bSkip', 'skipIt']]) $('#' + id).setAttribute('aria-label', t(k));
}

// ---------- 창 ----------
function modal(html) {
  closeDemos();
  const l = $('#layer'); l.innerHTML = `<div class="card">${html}</div>`; l.classList.remove('off');
}
$('#layer').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  Sound.play('click');
  $('#layer').classList.add('off'); closeDemos();
  if (a === 'more') showKind(more[0], more.slice(1));
  else if (a === 'next') { openCh = null; start(Math.min(LEVELS.length - 1, cur + 1)); }
  else if (a === 'thanks') story('b', chOf(cur));
  else if (a === 'retry') game.restart();
  else if (a === 'undo') game.undo();
  else if (a === 'menu') { openCh = null; home(); }
  else if (a === 'run') startRun();
  else if (a === 'maker') maker.open();
  else if (a === 'reply') maker.open();
  else if (a === 'duel') run.duel(rival);
  else if (a === 'friend') playMy(gift, gift.code, false);
});
let toastT = 0;
function toast(msg) {
  const e = $('#toast'); e.textContent = msg; e.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2200);
}

$('#bBack').onclick = () => { tap(); openCh = null; run.leave(); app.season(null); home(); };
$('#bRoomBack').onclick = () => { tap(); home(); };
$('#bDaily').onclick = () => { tap(); startDaily(); };
$('#bRoom').onclick = () => { tap(); openRoom(); };
$('#bSet').onclick = () => { tap(); settings(); };
$('#bL').onclick = () => { Sound.unlock(); game.doTilt(-1); };
$('#bR').onclick = () => { Sound.unlock(); game.doTilt(1); };
$('#bDrop').onclick = () => { Sound.unlock(); game.doDrop(); };
$('#bUndo').onclick = () => { if (curLv.endless) run.undo(); else if (game.undo()) undone = true; };
$('#bGift').onclick = () => { tap(); album.gift(); };
$('#bGoal').onclick = () => { tap(); album.open('goal'); };
$('#bMaker').onclick = () => { tap(); maker.open(); };
$('#bMkBack').onclick = () => { tap(); home(); };
$('#bHat').onclick = () => { tap(); album.closet(); };
$('#bSkip').onclick = () => run.skip();
$('#bSend').onclick = () => { Sound.unlock(); run.send(); };
$('#bRun').onclick = () => { tap(); if (save.mid?.k === 'run') resumeMid(); else run.menu(); };
$('#bReset').onclick = () => game.restart();
$('#bHint').onclick = () => {
  tap();
  const a = game.hint();
  if (a === undefined) return;
  if (a == null) { // 이미 막힌 상태 → 풀 수 있던 곳까지 되돌려 준다
    const n = game.rewind();
    if (n) toast(t('rewound', { n }));
    return;
  }
  const e = $({ D: '#bDrop', L: '#bL', R: '#bR' }[a.k]);
  e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash');
};
addEventListener('pointerdown', () => Sound.unlock());
// 휴대폰의 뒤로 가기: 창이 열려 있으면 닫고, 놀이 중이면 첫 화면으로
function goBack() {
  const layer = $('#layer');
  if (!layer.classList.contains('off')) {
    const b = layer.querySelector('[data-a="close"], [data-a="more"], [data-a="menu"], [data-a="undo"], [data-a="retry"]') ; if (b) b.click(); return true; // 도구 고르기처럼 꼭 골라야 하는 창은 그대로
  }
  if (!$('#title').classList.contains('off')) return false;
  $('#bBack').onclick(); return true;
}
history.pushState({ g: 1 }, '');
addEventListener('popstate', () => { if (goBack()) history.pushState({ g: 1 }, ''); else history.back(); });
addEventListener('keydown', e => { if (e.key === 'Escape') goBack(); });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

if (!Object.keys(save.pack).length) album.packed(Object.keys(save.stars).flatMap(i => LEVELS[i]?.items || [])); // 도감이 생기기 전에 깬 판도 센다
setCrew(save.crew); album.dress(); app.season(null); texts(); home();
// 친구가 보낸 판: 주소의 ?m= (형식을 하나하나 확인한 것만)
let gift = null, rival = null;
{
  const query = location.search, code = new URLSearchParams(location.search).get('m'), lv = decode(code);
  if (code) history.replaceState({ g: 1 }, '', location.pathname);
  if (lv) setTimeout(() => {
    const s = solve(lv, 40000); if (!s) { toast(t('mkNo')); return; }
    gift = { ...lv, par: s.tilts, code };
    modal(`<canvas class="ham" width="260" height="260"></canvas><h2>${t('giftBox')}</h2><p>${t('giftSay', { n: s.tilts })}</p><div class="btns"><button class="btn" data-a="close">${t('later')}</button><button class="btn main" data-a="friend">${t('mkPlay')}</button></div>`);
    drawHam($('#layer .ham'), 'carry');
  }, 300);
  else if (code) toast(t('badLink'));
  // 친구의 끝없는 이사 점수: ?r=씨앗-일꾼-점수 (모두 36진수)
  const rc = new URLSearchParams(query).get('r'), m = /^([0-9a-z]{1,7})-([0-4])-([0-9a-z]{1,5})$/.exec(rc || '');
  if (rc) history.replaceState({ g: 1 }, '', location.pathname);
  if (m) { rival = { seed: parseInt(m[1], 36) >>> 0, crew: Object.keys(CREW)[+m[2]], p: parseInt(m[3], 36) };
    setTimeout(() => { modal(`<canvas class="ham" width="260" height="260"></canvas><h2>${t('duelTitle')}</h2><div class="bigscore">${rival.p.toLocaleString('en-US')}</div><p>${t('duelSay')}</p><div class="btns"><button class="btn" data-a="close">${t('later')}</button><button class="btn main" data-a="duel">${t('duelGo')}</button></div>`); drawHam($('#layer .ham'), 'point', rival.crew); }, 300); }
  else if (rc) toast(t('badLink'));
}
artReady.then(ok => { // 그림이 오면 이미 그려 둔 작은 아이콘도 다시
  if (!ok) return;
  if (!$('#play').classList.contains('off')) legend(curLv); else if (!$('#title').classList.contains('off')) buildHome();
});

// 테스트용
window.__tp = { start, startDaily, dailyLevel, dayNo, solve: () => game.autoSolve(), game, LEVELS, DAILY, save, store, home, openRoom, startRun, resumeMid, run, album, maker, showKind, story, settings, Sound, wallet, get lv() { return curLv; }, setSeason: d => { season = seasonOf(d); album.dress(); app.season(null); home(); } };
