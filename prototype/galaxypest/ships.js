// 은하 방역대 - 방역선 고르기: 기체 5대 (플레이로만 열림, 결제 없음)
// 기체마다 장점 하나 + 특기 하나 + 약점 하나. 연구소 강화는 모든 기체에 똑같이 붙는다
// 새 판 순서: 기체 보정(setup) → 중간 시작 자동 보급(autoBuild) → 연구소(Lab.apply)

// ---- 그림 (기본 방역선 크기에 맞춤: 대략 가로 ±17, 세로 -26~+20) ----
(() => {
  const { ell } = Art;
  const poly = (c, pts, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); c.fill(); };
  // 꼬리 불꽃
  const flame = (c, t, x, w, c1, c2) => {
    const fl = 6 + Math.sin(t * 40 + x) * 2 + Math.random() * 2, g = c.createLinearGradient(0, 8, 0, 8 + fl * 2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, c1); g.addColorStop(1, c2);
    c.fillStyle = g; c.beginPath(); c.moveTo(x - w, 8); c.lineTo(x, 8 + fl * 2.2); c.lineTo(x + w, 8); c.fill();
  };
  const hex = (c, x, y, r, fill, stroke) => {
    c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = 1.2; c.stroke();
  };
  // 벌집호: 노랑·검정 줄무늬 몸통, 육각형 벌집 날개
  Art.shipHive = (c, t) => {
    flame(c, t, 0, 4, '#ffb000', 'rgba(255,176,0,0)');
    hex(c, -12, 3, 7.5, 'rgba(255,210,63,0.9)', '#7a4a00'); hex(c, 12, 3, 7.5, 'rgba(255,210,63,0.9)', '#7a4a00');
    hex(c, -12, 3, 3, 'rgba(255,240,170,0.9)', 'rgba(122,74,0,0.5)'); hex(c, 12, 3, 3, 'rgba(255,240,170,0.9)', 'rgba(122,74,0,0.5)');
    c.save(); c.beginPath(); c.ellipse(0, 0, 8, 15, 0, 0, Math.PI * 2); c.clip();
    c.fillStyle = '#ffd23f'; c.fillRect(-9, -16, 18, 32);
    c.fillStyle = '#2b1d0e'; c.fillRect(-9, -3, 18, 3.2); c.fillRect(-9, 3.5, 18, 3.2); c.fillRect(-9, 10, 18, 3);
    c.restore();
    poly(c, [0, -21, 3, -13, -3, -13], '#2b1d0e');
    ell(c, 0, -8, 3, 4, 0, '#1b1b2e'); ell(c, -1, -9.5, 1, 1.6, 0, '#bfe8ff');
  };
  // 작살호: 길고 뾰족한 은색 코, 빨간 줄, 가는 날개
  Art.shipHarpoon = (c, t) => {
    flame(c, t, 0, 3, '#ff5d73', 'rgba(255,93,115,0)');
    poly(c, [0, -4, 14, 11, 5, 9, 0, 11, -5, 9, -14, 11], '#9aa8bc');
    poly(c, [0, -2, 10, 10, 5, 9, 0, 9, -5, 9, -10, 10], '#c8d4e4');
    poly(c, [0, -27, 3.5, -10, 3.5, 8, -3.5, 8, -3.5, -10], '#eef3fa');
    c.fillStyle = '#ff2d55'; c.fillRect(-1, -21, 2, 12);
    poly(c, [0, -27, 1.8, -21, -1.8, -21], '#ff2d55');
    ell(c, 0, -2, 2.2, 4, 0, '#1b7fd1'); ell(c, -0.6, -3.5, 0.8, 1.6, 0, '#bfe8ff');
  };
  // 폭격호: 둥글고 넓은 초록 몸통, 아래 폭탄 창
  Art.shipBomber = (c, t) => {
    flame(c, t, -6, 3, '#2de2a6', 'rgba(45,226,166,0)'); flame(c, t, 6, 3, '#2de2a6', 'rgba(45,226,166,0)');
    poly(c, [-18, 1, 18, 1, 15, 10, -15, 10], '#14805f');
    ell(c, -15, 6, 3, 3, 0, '#ffd23f'); ell(c, 15, 6, 3, 3, 0, '#ffd23f');
    ell(c, 0, 0, 11, 13, 0, '#2de2a6'); ell(c, -3, -4, 4, 6, 0, 'rgba(255,255,255,0.25)');
    ell(c, 0, 6, 6, 4, 0, '#0d4a3a'); ell(c, 0, 6, 3.2, 2.6, 0, '#e8f7ff');
    ell(c, 0, -6, 4, 4, 0, '#1b7fd1'); ell(c, -1, -7, 1.3, 1.6, 0, '#bfe8ff');
    c.fillStyle = '#ff5d73'; c.fillRect(-1.2, -16, 2.4, 4);
  };
  // 반딧불호: 남색 몸통, 꼬리가 반딧불처럼 깜빡임
  Art.shipFirefly = (c, t) => {
    const a = 0.6 + 0.4 * Math.sin(t * 5);
    ell(c, 0, 13, 14, 14, 0, `rgba(255,240,120,${0.18 * a})`);
    ell(c, 0, 12, 6, 7, 0, `rgba(255,240,120,${0.5 + 0.5 * a})`); ell(c, 0, 11, 3, 4, 0, '#fffbe0');
    poly(c, [0, -18, 15, 6, 9, 9, 0, 5, -9, 9, -15, 6], '#2a2f5e');
    poly(c, [0, -18, 6, 3, 0, 6, -6, 3], '#4a55a8');
    ell(c, -10, 3, 3.5, 6, -0.3, 'rgba(198,220,255,0.55)'); ell(c, 10, 3, 3.5, 6, 0.3, 'rgba(198,220,255,0.55)');
    ell(c, 0, -5, 3, 5, 0, '#ffe680'); ell(c, -1, -7, 1, 2, 0, '#fffbe0');
    c.strokeStyle = '#2a2f5e'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(-2, -17); c.quadraticCurveTo(-6, -24, -9, -23); c.moveTo(2, -17); c.quadraticCurveTo(6, -24, 9, -23); c.stroke();
  };
})();

const SHIPS = [
  { id: 'spray', icon: '🚀', draw: (c, t) => Art.player(c, t), unlock: () => true },
  { id: 'hive', icon: '🐝', draw: Art.shipHive,
    setup(p) { p.w.drone = 1; p.sprayMul = 0.85; p.droneMul = 1.3; p.droneBonus = 1; },
    unlock: () => Save.unlocked >= 10, prog: () => [Math.floor((Save.unlocked - 1) / 3), 3] }, // 월드 3 보스
  { id: 'harpoon', icon: '🎯', draw: Art.shipHarpoon,
    setup(p) { p.pierce = 1; p.dmg *= 1.4; p.haste *= 0.75; p.big = true; p.noSpread = true; },
    unlock: () => Save.unlocked >= 16, prog: () => [Math.floor((Save.unlocked - 1) / 3), 5] }, // 월드 5 보스
  { id: 'bomber', icon: '💣', draw: Art.shipBomber,
    setup(p) { p.bombs += 2; p.hpMax--; p.hp--; p.bombRegen = 45; p.bombT = 0; p.bombVac = true; },
    unlock: () => Save.isCleared('normal') || Save.isCleared('hard') || Save.isCleared('nightmare') },
  { id: 'firefly', icon: '✨', draw: Art.shipFirefly,
    setup(p) { p.hpMax--; p.hp--; p.shieldMul = 1.3; p.bulletTime = true; },
    unlock: () => Ships.d.graze >= Ships.GRAZE_GOAL },
];

const Ships = {
  KEY: 'bugbuster.ships',
  GRAZE_GOAL: 3000,
  d: { sel: 'spray', open: ['spray'], fresh: {}, graze: 0, best: {} },
  view: 0, // 타이틀에서 보고 있는 기체 (잠긴 기체도 볼 수 있음)
  load() {
    try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.KEY) || '{}')); } catch (e) {}
    if (!this.isOpen(this.d.sel)) this.d.sel = 'spray';
    this.check(false); // 업데이트 전부터 하던 사람: 이미 채운 조건은 바로 열림
    this.view = Math.max(0, SHIPS.findIndex(s => s.id === this.d.sel));
  },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) {} },
  get cur() { return SHIPS.find(s => s.id === this.d.sel) || SHIPS[0]; },
  isOpen(id) { return this.d.open.includes(id); },
  name: s => tl('ships')[s.id][0],
  label: s => `${s.icon} ${tl('ships')[s.id][0]}`,
  // 여는 방법 + 진행도 (예: "월드 3 보스를 잡으면 열려요 (6/9)")
  cond(s) {
    const c = tl('ships')[s.id][5];
    if (c.includes('{n}')) return c.replace('{n}', fmt(Math.min(this.d.graze, this.GRAZE_GOAL)));
    if (!s.prog) return c;
    const [a, b] = s.prog();
    return `${c} (${fmt(Math.max(0, Math.min(a, b)))}/${fmt(b)})`;
  },
  // 조건을 새로 채운 기체를 연다. 게임 중이면 알림과 결과 화면용 목록(G.newShips)
  check(notify) {
    let changed = false;
    for (const s of SHIPS) if (!this.isOpen(s.id) && s.unlock()) {
      this.d.open.push(s.id); this.d.fresh[s.id] = 1; changed = true;
      if (notify) { (G.newShips = G.newShips || []).push(s); toast(t('shipUnlocked', { name: this.label(s) })); Sound.play('levelup'); }
    }
    if (changed) this.save();
  },
  // 판 안에서: 카드 최대 단계·안 나오는 카드
  max(u) { const m = this.cur.max; return (m && m[u.id]) || u.max; },
  banned(u) { const b = this.cur.ban; return !!(b && b.includes(u.id)); },
  setup(p) { const s = this.cur; if (s.setup) s.setup(p); },
  // 스치기 누적 (반딧불호 해금)
  graze() {
    const d = this.d; d.graze++;
    if (d.graze === this.GRAZE_GOAL) this.check(true);
    else if (d.graze % 25 === 0) this.save();
  },
  recordBest(score) { const id = this.d.sel; if (score > (this.d.best[id] || 0)) this.d.best[id] = score; this.save(); },
  select(i) {
    this.view = (i + SHIPS.length) % SHIPS.length;
    const s = SHIPS[this.view];
    if (this.isOpen(s.id)) { this.d.sel = s.id; delete this.d.fresh[s.id]; this.save(); }
    syncShip();
  },
};

// 잠긴 기체는 검은 실루엣으로 그린다 (도감과 같은 방식, 작은 캔버스에 그린 뒤 덮어 칠함)
const silCv = document.createElement('canvas');
function drawShipAt(c, s, x, y, scale, t) {
  if (Ships.isOpen(s.id)) { c.save(); c.translate(x, y); c.scale(scale, scale); s.draw(c, t); c.restore(); return; }
  const k = 4, size = 64 * scale; silCv.width = silCv.height = Math.ceil(size * k / 2) * 2;
  const g = silCv.getContext('2d'); g.setTransform(k, 0, 0, k, silCv.width / 2, silCv.height / 2); g.scale(scale, scale);
  g.clearRect(-200, -200, 400, 400); s.draw(g, 0);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#3a2e5c'; g.fillRect(0, 0, silCv.width, silCv.height);
  g.globalCompositeOperation = 'source-over';
  c.drawImage(silCv, x - silCv.width / k / 2, y - silCv.height / k / 2, silCv.width / k, silCv.height / k);
}

// ---- 타이틀: ◀ ▶ 로 고르기, 기체 이름 줄, 잠겼으면 출동 버튼 막음 ----
function syncShip() {
  const s = SHIPS[Ships.view], open = Ships.isOpen(s.id), short = tl('ships')[s.id][1];
  // 잠겼으면 이름 아래에 여는 방법과 진행도
  if (open) $('shipLine').textContent = `${Ships.label(s)} · ${short}`;
  else { $('shipLine').textContent = `🔒 ${Ships.label(s)}`; const sm = document.createElement('small'); sm.textContent = Ships.cond(s); $('shipLine').append(sm); }
  $('shipLine').classList.toggle('locked', !open);
  $('startBtn').disabled = !open;
  $('heroArt').setAttribute('aria-label', Ships.label(s));
  // 아직 안 본 새 기체가 있으면 화살표에 빨간 점
  const fresh = Object.keys(Ships.d.fresh).length > 0;
  $('shipNext').classList.toggle('dot', fresh); $('shipPrev').classList.toggle('dot', false);
  if (!$('shipInfo').hidden) openShipInfo();
}
// 기체 정보 창
// 정복표: 방역선마다 난이도 네 칸. 그 기체로 처음 깨면 👑과 백신 30
Ships.masterD = (() => { try { return JSON.parse(localStorage.getItem('bugbuster.master') || '{}') || {}; } catch (e) { return {}; } })();
Ships.master = function () {
  const id = G.ship && G.ship.id || this.cur.id || this.cur, m = this.masterD[id] = this.masterD[id] || {};
  if (m[G.diff]) return; m[G.diff] = 1; m.trail = G.diff;
  try { localStorage.setItem('bugbuster.master', JSON.stringify(this.masterD)); } catch (e) {}
  Lab.d.vax += 30; Lab.save(); G.masterNew = 30;
};
// 엔진 빛줄기: 정복한 난이도의 색 (칸을 누르면 고른다). 오늘의 도전 7일 연속이면 금색도
const TRAIL = { easy: '#5dff8f', normal: '#4aa8ff', hard: '#ff8a2a', nightmare: '#d05aff', gold: '#ffd23f' };
Ships.trailOpen = function (id, k) { return k === 'gold' ? Math.max(Daily.d.max || 0, Daily.d.streak || 0) >= 7 : !!(this.masterD[id] || {})[k]; };
Ships.trail = function () { const id = this.cur.id, k = (this.masterD[id] || {}).trail; return k && this.trailOpen(id, k) ? TRAIL[k] : null; };
Ships.setTrail = function (id, k) { if (!this.trailOpen(id, k)) return; const m = this.masterD[id] = this.masterD[id] || {}; m.trail = m.trail === k ? null : k; try { localStorage.setItem('bugbuster.master', JSON.stringify(this.masterD)); } catch (e) {} };
function masterRow(id) {
  const m = Ships.masterD[id] || {};
  return `<div class="master">${['easy', 'normal', 'hard', 'nightmare'].map(d => `<i data-k="${d}" style="--tr:${TRAIL[d]}" class="${m[d] ? 'on' : ''}${m.trail === d ? ' sel' : ''}"><b>${m[d] ? '👑' : '💉30'}</b>${t('diff_' + d)}</i>`).join('')}<i data-k="gold" style="--tr:${TRAIL.gold}" class="${Ships.trailOpen(id, 'gold') ? 'on' : ''}${m.trail === 'gold' ? ' sel' : ''}"><b>🔥7</b>${Math.min(7, Math.max(Daily.d.max || 0, Daily.d.streak || 0))}/7</i></div>`;
}
function openShipInfo() {
  const s = SHIPS[Ships.view], open = Ships.isOpen(s.id), [name, short, good, special, weak] = tl('ships')[s.id];
  $('siName').textContent = `${s.icon} ${name}`;
  $('siShort').textContent = short;
  const best = Ships.d.best[s.id] || 0;
  const rows = [['siGood', '👍', good], ['siSpecial', '⭐', special], ['siWeak', '⚠️', weak]];
  $('siRows').innerHTML = rows.map(([k, ic, v]) => `<div><small>${ic} ${t(k)}</small><span>${v}</span></div>`).join('') +
    (open ? `<div><small>🏆 ${t('shipBest')}</small><span>${fmt(best)}</span></div>`
          : `<div class="lock"><small>🔒 ${t('shipHow')}</small><span>${Ships.cond(s)}</span></div>`);
  if (open) $('siRows').insertAdjacentHTML('beforeend', masterRow(s.id));
  $('siRows').querySelectorAll('.master i.on').forEach(el => { el.onclick = () => { Ships.setTrail(s.id, el.dataset.k); Sound.init(); Sound.play('select'); openShipInfo(); }; });
  $('shipInfo').hidden = false;
}
function drawShipInfo(t) {
  const cv = $('siArt'), c = cv.getContext('2d');
  c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  drawShipAt(c, SHIPS[Ships.view], cv.width / 4, cv.height / 4 + 4, 3, t);
}
Ships.load();
