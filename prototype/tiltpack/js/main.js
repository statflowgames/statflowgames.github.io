import { LEVELS } from './levels.js?v=1220221543';
import { Game, drawPiece } from './game.js?v=1220221543';
import { Sound } from './audio.js?v=1220221543';
import { parseShape, dims } from './core.js?v=1220221543';

const $ = s => document.querySelector(s);
const SAVE = 'tiltpack.v1';
const save = Object.assign({ stars: {}, seen: {} }, JSON.parse(localStorage.getItem(SAVE) || '{}'));
const store = () => localStorage.setItem(SAVE, JSON.stringify(save));

const CH = [
  { name: '첫 이사', icon: 'box', intro: { t: 'box', s: '00 10 01', title: '짐은 입구로만!', text: '짐을 톡 누르면 돌아가요.<br>⬇ 로 넣고, ◀ ▶ 로 상자를 기울여<br>짐을 원하는 쪽으로 미끄러뜨려요.<br>짐을 모두 담으면 뚜껑이 닫혀요.' } },
  { name: '책 더미', icon: 'heavy', intro: { t: 'heavy', s: '00 10', title: '책 더미는 무거워요', text: '상자를 기울여도 <b>미끄러지지 않아요.</b><br>받침이 빠지면 아래로는 떨어져요.' } },
  { name: '유리 그릇', icon: 'glass', intro: { t: 'glass', s: '00', title: '유리는 조심!', text: '한 번에 <b>3칸 이상</b> 움직이면 깨져요.<br>책 더미에 깔려도 깨져요.' } },
  { name: '쿠션', icon: 'soft', intro: { t: 'soft', s: '00 10', title: '푹신한 쿠션', text: '유리가 쿠션 위로 떨어지면<br>멀리서 떨어져도 <b>깨지지 않아요.</b>' } },
  { name: '칸막이 상자', icon: 'wall', intro: { t: 'wall', title: '칸막이가 있어요', text: '상자 안에 움직이지 않는 칸막이가 있어요.<br>칸막이를 받침으로 써 보세요.' } },
  { name: '큰 이사', icon: 'heavy', intro: { t: 'box', s: '00 10 20 01', title: '마지막 이삿날', text: '지금까지 나온 짐이 모두 섞여 있어요.' } },
];
const chOf = i => Math.min(CH.length - 1, Math.floor(i / 5));
const name = i => `${chOf(i) + 1}-${i % 5 + 1}`;
const unlocked = i => i === 0 || save.stars[i - 1] > 0 || save.stars[i] > 0;

let cur = 0;
const game = new Game($('#cv'), {
  onChange: refresh,
  onWin: tilts => {
    const lv = LEVELS[cur];
    const st = tilts <= lv.par ? 3 : tilts <= lv.par + 2 ? 2 : 1;
    save.stars[cur] = Math.max(save.stars[cur] || 0, st); store();
    const last = cur >= LEVELS.length - 1;
    modal(`<h2>다 담았어요!</h2><div class="stars">${[1, 2, 3].map(k => `<span class="${k <= st ? 'on' : ''}">★</span>`).join('')}</div>
      <p>기울이기 ${tilts}번 · 최소 ${lv.par}번</p>
      <div class="btns"><button class="btn" data-a="retry">다시</button><button class="btn main" data-a="${last ? 'menu' : 'next'}">${last ? '목록' : '다음'}</button></div>`);
  },
  onBreak: () => {
    modal(`<h2>쨍그랑!</h2><p>유리가 깨졌어요.</p>
      <div class="btns"><button class="btn" data-a="retry">다시</button><button class="btn main" data-a="undo">되돌리기</button></div>`);
  },
});

function refresh() {
  const lv = LEVELS[cur]; if (!lv || !game.st) return;
  $('#tiltInfo').innerHTML = `기울이기 <b>${game.st.tilts}</b> / ★★★ ${lv.par}번`;
  const busyOrDone = game.won || game.st.broken != null;
  $('#bDrop').disabled = busyOrDone || game.st.next >= lv.items.length;
  $('#bL').disabled = $('#bR').disabled = busyOrDone;
}

function start(i) {
  cur = i;
  $('#title').classList.add('off'); $('#play').classList.remove('off');
  $('#lvTitle b').textContent = name(i);
  $('#lvTitle span').textContent = CH[chOf(i)].name;
  game.resize();
  game.load(LEVELS[i]);
  const c = chOf(i);
  if (i % 5 === 0 && !save.seen[c]) {
    save.seen[c] = 1; store();
    const it = CH[c].intro;
    modal(`<canvas id="introCv" width="200" height="110"></canvas><h2>${it.title}</h2><p>${it.text}</p><div class="btns"><button class="btn main" data-a="close">알겠어요</button></div>`);
    drawIcon($('#introCv'), it.t, it.s, 40);
  }
}

function menu() {
  $('#play').classList.add('off'); $('#title').classList.remove('off');
  buildGrid();
}

function buildGrid() {
  const g = $('#grid'); g.innerHTML = '';
  let firstOpen = -1;
  for (let i = 0; i < LEVELS.length; i++) if (unlocked(i) && !save.stars[i]) { firstOpen = i; break; }
  for (let c = 0; c * 5 < LEVELS.length; c++) {
    const h = document.createElement('div'); h.className = 'ch';
    h.innerHTML = `<canvas width="56" height="56"></canvas>${c + 1}장 · ${CH[c].name}`;
    g.appendChild(h);
    drawIcon(h.querySelector('canvas'), CH[c].icon, CH[c].icon === 'wall' ? null : '00', 40);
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
  if (t === 'wall') {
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

function drawLogo() {
  const cv = $('#logoCv'), g = cv.getContext('2d');
  g.save(); g.translate(120, 100); g.rotate(-0.22);
  g.fillStyle = 'rgba(80,50,20,.18)'; g.fillRect(-62, -36, 132, 92);
  g.fillStyle = '#8a5a2e'; g.fillRect(-68, -46, 136, 94);
  g.fillStyle = '#c99561'; g.fillRect(-60, -40, 120, 84);
  const c = 28;
  drawPiece(g, 'heavy', parseShape('00 10'), -60, 16, c);
  drawPiece(g, 'box', parseShape('00 01 11'), 4, -12, c);
  drawPiece(g, 'glass', parseShape('00'), -4, 16, c);
  drawPiece(g, 'soft', parseShape('00'), 32, -12, c);
  g.fillStyle = '#b5824f'; g.fillRect(-68, -52, 60, 9); g.fillRect(28, -52, 40, 9);
  g.restore();
  drawPiece(g, 'box', parseShape('00 10'), 98, 4, 22); // 입구로 들어가는 짐
}

function modal(html) {
  const l = $('#layer');
  l.innerHTML = `<div class="card">${html}</div>`;
  l.classList.remove('off');
}
$('#layer').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
  Sound.play('click');
  $('#layer').classList.add('off');
  if (a === 'next') start(cur + 1);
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
  const el = a == null ? $('#bUndo') : $({ D: '#bDrop', L: '#bL', R: '#bR' }[a.k]);
  if (a == null) toast('이대로는 못 담아요. 되돌려 보세요');
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
};
let toastT = 0;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
}
$('#bReset').onclick = () => game.restart();
addEventListener('pointerdown', () => Sound.unlock(), { once: true });

drawLogo();
buildGrid();

// 테스트용
window.__tp = { start, solve: () => game.autoSolve(), game, LEVELS, save };
