import { LEVELS } from './levels.js?v=1222142241';
import { Game, drawPiece } from './game.js?v=1222142241';
import { artReady, bgUrl, hamster, sprite } from './art.js?v=1222142241';
import { Sound } from './audio.js?v=1222142241';
import { parseShape, dims } from './core.js?v=1222142241';

const $ = s => document.querySelector(s);
const SAVE = 'tiltpack.v2';
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const save = Object.assign({ stars: {}, seen: {}, open: 0 }, load(SAVE));
const store = () => { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) { /* 저장 못 해도 계속 */ } };
if (!load(SAVE)) { // 판이 바뀐 새 버전: 별은 새로, 열어 둔 곳까지는 그대로
  const old = load('tiltpack.v1');
  if (old?.stars) save.open = Math.max(0, ...Object.keys(old.stars).map(k => +k + 1));
  store();
}

const CH = [
  { name: '첫 이사', icon: 'box' }, { name: '책 더미', icon: 'heavy' }, { name: '유리 그릇', icon: 'glass' },
  { name: '쿠션', icon: 'soft' }, { name: '칸막이 상자', icon: 'wall' }, { name: '큰 이사', icon: 'box' },
];

// 짐 설명: chip = 판 아래 늘 보이는 한 줄, demos = 설명 카드 속 움직이는 그림
const B = (t, s, x, y) => ({ t, s, x, y });
const KINDS = {
  box: { chip: '하는 법', title: '짐은 입구로만!', text: '짐을 <b>톡 누르면</b> 돌아가요.<br>⬇ 로 넣고 ◀ ▶ 로 상자를 기울여요.<br>짐을 모두 담으면 뚜껑이 닫혀요.',
    demos: [{ w: 3, h: 3, ex: 0, items: [{ t: 'box', s: '00 01' }, { t: 'box', s: '00 01' }], acts: 'DRD', cap: '넣고, 기울이고, 또 넣고!' }] },
  heavy: { chip: '안 미끄러져요', title: '책 더미는 무거워요', text: '상자를 기울여도 <b>제자리에서 버텨요.</b><br>먼저 자리를 잡아 두는 받침으로 써요.',
    demos: [{ w: 4, h: 3, ex: 0, placed: [B('heavy', '00', 0, 2), B('box', '00', 1, 2)], items: [], acts: 'RL', cap: '책은 그대로, 상자만 스르륵' }] },
  glass: { chip: '3칸부터 쨍그랑', title: '유리는 조심조심!', text: '떨어지든 미끄러지든<br>한 번에 <b>2칸까지만</b> 괜찮아요.<br>바닥을 먼저 채운 뒤에 넣어 보세요.',
    demos: [
      { w: 2, h: 4, ex: 0, items: [{ t: 'glass', s: '00' }], acts: 'D', bad: 1, cap: '3칸은 깨져요' },
      { w: 2, h: 4, ex: 0, placed: [B('box', '00 10', 0, 3)], items: [{ t: 'glass', s: '00' }], acts: 'D', cap: '2칸은 괜찮아요' },
      { w: 2, h: 4, ex: 0, placed: [B('glass', '00', 0, 3)], items: [{ t: 'heavy', s: '00' }], acts: 'D', bad: 1, cap: '책에 깔려도 쨍!' }] },
  soft: { chip: '유리를 받아 줘요', title: '폭신한 쿠션', text: '유리가 쿠션 <b>바로 위</b>로 떨어지면<br>멀리서 떨어져도 깨지지 않아요.<br>유리보다 쿠션을 먼저 깔아 두세요.',
    demos: [
      { w: 2, h: 5, ex: 0, placed: [B('soft', '00', 0, 4)], items: [{ t: 'glass', s: '00' }], acts: 'D', cap: '쿠션 위는 안전' },
      { w: 2, h: 5, ex: 0, placed: [B('soft', '00', 1, 4)], items: [{ t: 'glass', s: '00' }], acts: 'D', bad: 1, cap: '옆은 소용없어요' }] },
  wall: { chip: '안 움직여요', title: '칸막이가 있어요', text: '칸막이는 상자에 붙어 있어서<br><b>절대 움직이지 않아요.</b><br>짐이 걸리면 기울여서 넘겨요.',
    demos: [{ w: 3, h: 3, ex: 1, walls: ['12'], items: [{ t: 'box', s: '00' }], acts: 'DR', cap: '걸린 짐은 기울여서 옆으로' }] },
};
const kindsIn = lv => ['heavy', 'glass', 'soft'].filter(t => lv.items.some(it => it.t === t)).concat(lv.walls.length ? ['wall'] : []);

const chOf = i => Math.min(CH.length - 1, Math.floor(i / 5));
const name = i => `${chOf(i) + 1}-${i % 5 + 1}`;
// 못 깬 판이 있어도 두 판 더 앞까지 열려 있다 — 한 판에서 막혀도 계속할 수 있게
const unlocked = i => {
  if (save.stars[i] || i <= save.open) return true;
  let miss = 0; for (let k = 0; k < i; k++) if (!save.stars[k] && k >= save.open) miss++;
  return miss <= 2;
};

let cur = 0;
const game = new Game($('#cv'), {
  onChange: refresh,
  onWin: tilts => {
    const lv = LEVELS[cur];
    const st = tilts <= lv.par ? 3 : tilts <= lv.par + 2 ? 2 : 1;
    save.stars[cur] = Math.max(save.stars[cur] || 0, st); store();
    if ($('#play').classList.contains('off')) { buildGrid(); return; } // 그 사이 목록으로 나갔으면 별만 저장
    const last = cur >= LEVELS.length - 1;
    modal(`<canvas class="ham" width="260" height="260"></canvas><h2>다 담았어요!</h2><div class="stars">${[1, 2, 3].map(k => `<span class="${k <= st ? 'on' : ''}">★</span>`).join('')}</div>
      <p>기울이기 ${tilts}번 · 최소 ${lv.par}번</p>
      <div class="btns"><button class="btn" data-a="retry">다시</button><button class="btn main" data-a="${last ? 'menu' : 'next'}">${last ? '목록' : '다음'}</button></div>`);
    drawHam($('#layer .ham'), 'carry');
  },
  onBreak: () => {
    const y = game.st.why || {};
    const why = y.k === 'heavy' ? '무거운 책에 깔렸어요.<br>책은 유리 바로 위에 두면 안 돼요.'
      : `한 번에 ${y.dist}칸이나 ${y.side ? '미끄러졌어요' : '떨어졌어요'}.<br>유리는 2칸까지만 괜찮아요.`;
    modal(`<canvas class="ham" width="260" height="260"></canvas><h2>쨍그랑!</h2><p>${why}</p>
      <div class="btns"><button class="btn" data-a="retry">다시</button><button class="btn main" data-a="undo">되돌리기</button></div>`);
    drawHam($('#layer .ham'), 'surprised');
  },
  onStuck: refresh,
});

function refresh() {
  const lv = LEVELS[cur]; if (!lv || !game.st) return;
  $('#tiltInfo').innerHTML = `기울인 횟수 <b>${game.st.tilts}</b><br>★★★ ${lv.par}번까지`;
  const busyOrDone = game.won || game.st.broken != null;
  $('#bDrop').disabled = busyOrDone || game.st.next >= lv.items.length;
  $('#bL').disabled = $('#bR').disabled = busyOrDone;
  $('#bDrop').classList.toggle('warn', !!game.pv.dropWhy);
  $('#bL').classList.toggle('warn', !!game.pv.L);
  $('#bR').classList.toggle('warn', !!game.pv.R);
  $('#bUndo').classList.toggle('stuck', game.stuck);
  $('#bUndo').textContent = game.stuck ? '↶ 막혔어요!' : '↶ 되돌리기';
}

function start(i) {
  cur = i;
  const lv = LEVELS[i]; lv.teach = i < 2;
  $('#title').classList.add('off'); $('#play').classList.remove('off');
  $('#lvTitle b').textContent = name(i);
  $('#lvTitle span').textContent = CH[chOf(i)].name;
  const kinds = legend(lv);
  game.resize();
  game.load(lv);
  fitBg();
  const fresh = (i === 0 ? ['box'] : []).concat(kinds).filter(k => !save.seen[k]);
  if (fresh.length) showKind(fresh[0], fresh.slice(1));
}
// 이 판에 나오는 특수한 짐: 아래에 늘 보이고, 누르면 설명이 다시 열린다
function legend(lv) {
  const kinds = kindsIn(lv), leg = $('#legend'); leg.innerHTML = '';
  for (const k of kinds.length ? kinds : ['box']) {
    const b = document.createElement('button'); b.className = 'chip';
    b.innerHTML = `<canvas width="60" height="60"></canvas>${KINDS[k].chip}`;
    b.onclick = () => { Sound.play('click'); showKind(k); };
    leg.appendChild(b);
    drawIcon(b.querySelector('canvas'), k, '00', 56);
  }
  return kinds;
}

// 짐 설명 카드
let demos = [];
function closeDemos() { demos.forEach(d => { d.g.destroy(); d.stop = true; }); demos = []; }
function showKind(k, rest = []) {
  const K = KINDS[k]; save.seen[k] = 1; store();
  modal(`<h2>${K.title}</h2><div class="demos n${K.demos.length}">${K.demos.map(d => `<figure><canvas></canvas><figcaption class="${d.bad ? 'bad' : 'ok'}">${d.bad ? '✕' : '○'} ${d.cap}</figcaption></figure>`).join('')}</div>
    <p>${K.text}</p><div class="btns"><button class="btn main" data-a="${rest.length ? 'more' : 'close'}">${rest.length ? '다음' : '알겠어요'}</button></div>`);
  moreKinds = rest;
  $('#layer').querySelectorAll('.demos canvas').forEach((cv, i) => runDemo(cv, K.demos[i]));
}
let moreKinds = [];
const wait = ms => new Promise(r => setTimeout(r, ms));
async function runDemo(cv, d) {
  const g = new Game(cv, {}, true), me = { g, stop: false }; demos.push(me);
  g.speed = 0.6;
  while (!me.stop) {
    g.load({ ew: 1, walls: [], ...d, items: [...d.items, { t: 'box', s: '00', hide: 1 }] });
    g.st.placed = (d.placed || []).map((p, i) => ({ i, t: p.t, cells: parseShape(p.s), x: p.x, y: p.y }));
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

function menu() {
  $('#play').classList.add('off'); $('#title').classList.remove('off');
  buildGrid(); fitBg();
}

function buildGrid() {
  const g = $('#grid'); g.innerHTML = '';
  let firstOpen = -1;
  for (let i = 0; i < LEVELS.length; i++) if (unlocked(i) && !save.stars[i]) { firstOpen = i; break; }
  for (let c = 0; c * 5 < LEVELS.length; c++) {
    const h = document.createElement('div'); h.className = 'ch';
    h.innerHTML = `<canvas width="56" height="56"></canvas>${c + 1}장 · ${CH[c].name}`;
    g.appendChild(h);
    drawIcon(h.querySelector('canvas'), CH[c].icon, '00', 50);
    const row = document.createElement('div'); row.className = 'row';
    for (let i = c * 5; i < Math.min(LEVELS.length, c * 5 + 5); i++) {
      const b = document.createElement('button');
      const s = save.stars[i] || 0;
      b.className = 'lv' + (unlocked(i) ? '' : ' lock') + (i === firstOpen ? ' cur' : '');
      b.innerHTML = `${i % 5 + 1}<small>${'★'.repeat(s)}</small>`;
      b.onclick = () => { Sound.unlock(); Sound.play('click'); start(i); };
      row.appendChild(b);
    }
    g.appendChild(row);
  }
}

function drawIcon(cv, t, s, cell) {
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  s = s || '00';
  if (t === 'wall') {
    const n = Math.min(cv.width, cv.height) * 0.86;
    if (sprite(g, 'wall', (cv.width - n) / 2, (cv.height - n) / 2, n, n)) return;
    g.fillStyle = '#6b4424';
    const c = Math.min(cv.width, cv.height) * 0.7;
    g.beginPath(); g.roundRect((cv.width - c) / 2, (cv.height - c) / 2, c, c, c * 0.15); g.fill();
    return;
  }
  const cells = parseShape(s);
  const [pw, ph] = dims(cells);
  const c = Math.min(cell, cv.width / (pw + 0.2), cv.height / (ph + 0.2));
  drawPiece(g, t, cells, (cv.width - pw * c) / 2, (cv.height - ph * c) / 2, c, false);
}

// 배경: 그림 속 바닥선이 상자 바로 뒤에 오게 맞춘다
const BG = { w: 1024, h: 1792, line: 0.67, x: [0, 0, 0, .5, .5, .3] };
function setBg(ch, floorY) {
  const el = $('#bg'), W = innerWidth, H = innerHeight, y = floorY ?? H * 0.67;
  const s = Math.max(W / BG.w, y / (BG.h * BG.line), (H - y) / (BG.h * (1 - BG.line)));
  el.style.backgroundImage = `url("${bgUrl(ch)}")`;
  el.style.backgroundSize = `${BG.w * s}px ${BG.h * s}px`;
  el.style.backgroundPosition = `${(W - BG.w * s) * BG.x[ch]}px ${y - BG.h * s * BG.line}px`;
}
function fitBg() {
  if ($('#play').classList.contains('off')) { setBg(0); return; }
  const L = game.layout(), lv = LEVELS[cur];
  setBg(chOf(cur), $('#cv').getBoundingClientRect().top + L.cy + lv.h * L.c / 2 - 14);
}
addEventListener('resize', () => setTimeout(fitBg, 0));
function drawHam(cv, pose) {
  const g = cv.getContext('2d'); hamster(g, pose, cv.width / 2, cv.height - 6, cv.height * 0.7);
}

function modal(html) {
  const l = $('#layer');
  closeDemos();
  l.innerHTML = `<div class="card">${html}</div>`;
  l.classList.remove('off');
}
$('#layer').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  Sound.play('click');
  $('#layer').classList.add('off'); closeDemos();
  if (a === 'more') showKind(moreKinds[0], moreKinds.slice(1));
  else if (a === 'next') start(cur + 1);
  else if (a === 'retry') game.restart();
  else if (a === 'undo') game.undo();
  else if (a === 'menu') menu();
});

$('#bBack').onclick = () => { Sound.play('click'); menu(); };
$('#bL').onclick = () => { Sound.unlock(); game.doTilt(-1); };
$('#bR').onclick = () => { Sound.unlock(); game.doTilt(1); };
$('#bDrop').onclick = () => { Sound.unlock(); game.doDrop(); };
$('#bUndo').onclick = () => game.undo();
$('#bHint').onclick = () => {
  Sound.unlock(); Sound.play('click');
  const a = game.hint();
  if (a === undefined) return;
  if (a == null) { // 이미 막힌 상태 → 풀 수 있던 곳까지 되돌려 준다
    const n = game.rewind();
    if (n) toast(`막히기 전으로 ${n}수 되돌렸어요`);
    return;
  }
  const el = $({ D: '#bDrop', L: '#bL', R: '#bR' }[a.k]);
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
};
let toastT = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
}
$('#bReset').onclick = () => game.restart();
addEventListener('pointerdown', () => Sound.unlock(), { once: true });

buildGrid(); fitBg();
artReady.then(ok => { // 그림이 오면 이미 그려 둔 작은 아이콘도 다시
  if (!ok) return;
  if ($('#play').classList.contains('off')) buildGrid(); else legend(LEVELS[cur]);
});

// 테스트용
window.__tp = { start, solve: () => game.autoSolve(), game, LEVELS, save };
