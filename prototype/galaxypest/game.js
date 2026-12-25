// 은하 방역대 - 게임 로직
const G = { W: 360, H: 640, state: 'title', time: 0, shake: 0, flash: 0, enemies: [], pb: [], eb: [], parts: [], items: [], texts: [], stars: [] };
const rand = (a, b) => a + Math.random() * (b - a);
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const aim = e => Math.atan2(G.p.y - e.y, G.p.x - e.x);
// 난이도: 적 체력, 적 탄 속도, 적 공격 빈도, 시작 체력 보너스, 점수 배율, 쉴드 재충전(초)
const DIFFS = {
  easy: { hp: 0.7, bspd: 0.85, fire: 0.7, lives: 2, score: 0.5, shieldT: 12 },
  normal: { hp: 1.12, bspd: 1.02, fire: 1.05, lives: 0, score: 1, shieldT: 18 },
  hard: { hp: 1.6, bspd: 1.2, fire: 1.5, lives: 0, score: 2, shieldT: 25 },
  // 악몽: 어려움으로 30스테이지를 깨면 열림 (연구소·방역선으로 강해진 사람용)
  nightmare: { hp: 2, bspd: 1.3, fire: 1.8, lives: 0, score: 3, shieldT: 30 },
};
const nightmareOpen = () => Save.isCleared('hard');
let DIFF = 'normal';
try { const d = localStorage.getItem('bugbuster.diff'); if (DIFFS[d]) DIFF = d; } catch (e) {}
function setDiff(d) { DIFF = d; try { localStorage.setItem('bugbuster.diff', d); } catch (e) {} }
const D = () => DIFFS[G.diff || DIFF];
// 적 체력·탄 속도·공격 빈도 배율: 어려움·악몽은 섹터 1에서 살짝 약하게 시작해 섹터 3에서 원래 값이 된다 (첫 섹터 절벽 방지)
const DM = k => { const v = D()[k] * (k === 'hp' ? 1 + 0.1 * (G.heat || 0) : 1); return v <= 1 || G.sec == null ? v : 1 + (v - 1) * Math.min(1, 0.25 + (G.sec * 2 + (G.part || 0)) * 0.1875); };
// 뒤 섹터로 갈수록 매워지는 정도 (0~1)
const lateK = () => (G.diff === 'easy' ? 0 : Math.min(1, G.sec / 4));
// 불꽃 단계: 난이도를 한 번 깨면 🔥1부터 20까지. 단계마다 해충 체력 +10%, 공격 +4.5%, 백신 +10%
const Heat = {
  KEY: 'bugbuster.heat', MAX: 20, d: {},
  load() { try { this.d = JSON.parse(localStorage.getItem(this.KEY) || '{}') || {}; } catch (e) {} },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) {} },
  top(d = DIFF) { return Save.isCleared(d) ? Math.min(this.MAX, Math.max(1, (this.d[d] || {}).top || 1)) : 0; },
  get(d = DIFF) { return Math.min(this.top(d), (this.d[d] || {}).cur || 0); },
  set(d, n) { this.d[d] = Object.assign({ top: 1 }, this.d[d], { cur: Math.max(0, Math.min(this.top(d), n)) }); this.save(); },
  // 3·5·8·10·13·16·20단계마다 규칙이 하나씩 더해진다 (문구: L.heat)
  AT: [3, 5, 8, 10, 13, 16, 20], ICON: ['💨', '💔', '🎯', '🚫', '👑', '⚡', '🛡️'],
  on(n) { return (G.heat || 0) >= n; },
  // 백신 보너스 (쉬움은 절반: 쉬움에서 단계만 올려 버는 게 더 이득이 되지 않게)
  vax(d, n) { return (d === 'easy' ? 0.05 : 0.1) * n; },
  score() { return D().score * (1 + 0.05 * (G.heat || 0)); },
  // 지금 단계를 깨면 다음 단계가 열리고, 다음 판은 그 단계로
  win() { const d = G.diff, n = G.heat; if (!n || n < this.top(d) || n >= this.MAX) return 0; this.d[d] = { top: n + 1, cur: n + 1 }; this.save(); return n + 1; },
};
Heat.load();
// 최고 기록은 난이도별로 따로 (예전 기록은 보통으로)
const Best = {
  get(d = DIFF) { try { return +localStorage.getItem('bugbuster.best.' + d) || (d === 'normal' ? +localStorage.getItem('bugbuster.best') || 0 : 0); } catch (e) { return 0; } },
  set(d, v) { try { localStorage.setItem('bugbuster.best.' + d, v); } catch (e) {} },
};

// 내 최고 기록과 겨루기: 섹터를 깰 때마다 최고 기록 판의 그때 점수와 비교한다
const Pace = {
  key: d => 'bugbuster.pace.' + d,
  get(d) { try { return JSON.parse(localStorage.getItem(this.key(d)) || '[]') || []; } catch (e) { return []; } },
  save() { try { localStorage.setItem(this.key(G.diff), JSON.stringify(G.pace)); } catch (e) {} },
  mark() { const old = this.get(G.diff)[G.sec]; G.pace[G.sec] = G.score; G.paceTxt = old ? { d: G.score - old } : null; },
  // 판 도중 최고 기록을 넘는 순간
  check() {
    if (G.recordHit || G.daily) return; const b = Best.get(G.diff); if (!b || G.score <= b) return;
    G.recordHit = true; text(G.W / 2, G.H * 0.3, '🏆 NEW BEST!', '#ffd23f', 26); ring(G.p.x, G.p.y, '#ffd23f', 180); Sound.play('evolve');
  },
};

function spawnEnemy(type, x, y, opts) {
  const d = ENEMIES[type], mul = 1 + (G.dl || 0) * 0.27;
  const e = Object.assign({ type, def: d, x, y, vx: 0, vy: 0, t: 0, r: d.r, flash: 0, rotate: d.rotate }, opts);
  e.hp = e.maxHp = d.hp * mul * DM('hp');
  if (d.init) d.init(e);
  Save.see(type);
  G.enemies.push(e); return e;
}
// o: c 색, r 크기, shape 모양, hr 판정 크기, life 수명, fuse/burst/bspd/bc 시간 지나면 터짐, ay 가속
function eShoot(x, y, a, spd, o = {}) {
  if (G.mute || G.eb.length > 700) return;
  const s = spd * G.bspd;
  G.eb.push(Object.assign({ r: 4, c: '#ff5d73' }, o, { x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, a }));
}
function part(x, y, c, n, spd = 120, size = 3, life = 0.5) {
  for (let i = 0; i < n && G.parts.length < 500; i++) {
    const a = rand(0, Math.PI * 2), s = rand(0.2, 1) * spd;
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, c, s: rand(size * 0.5, size), life: rand(life * 0.5, life), max: life });
  }
}
// 튀어 올랐다 떨어지는 파편 (입체감)
function debris(x, y, c, n) {
  for (let i = 0; i < n && G.parts.length < 500; i++) G.parts.push({ x, y, vx: rand(-90, 90), vy: rand(-220, -110), ay: 520, c, s: rand(3, 5), life: rand(0.5, 0.8), max: 0.8, chunk: true, rot: rand(0, 6), vr: rand(-12, 12) });
}
function ring(x, y, c, r) {
  G.parts.push({ x, y, vx: 0, vy: 0, c, s: r, life: 0.35, max: 0.35, ring: true });
  // 터지는 순간 주변이 잠깐 밝아짐
  if (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c)) G.parts.push({ x, y, vx: 0, vy: 0, c, s: r * 1.6, life: 0.28, max: 0.28, glow: true });
}
function text(x, y, txt, c = '#fff', size = 12) { G.texts.push({ x, y, txt, c, size, life: 0.9 }); }

const COLORS = { mosquito: '#ff5d73', fly: '#2de2a6', ladybug: '#e63946', firefly: '#fff27a', spider: '#c77dff', roach: '#c98a4b', beetle: '#5ef2ff',
  aphid: '#c6ff4d', grasshopper: '#8fe05a', dragonfly: '#47e0ff', gnat: '#b0b0c0', strider: '#9ab0c8', pillbug: '#c0cad8', moth: '#d8c0e8',
  wasp: '#ffb000', stinkbug: '#b6ff6a', cicada: '#a3e635', centipede: '#ff6a4a', centseg: '#ff6a4a', dungbeetle: '#c8a070', mantis: '#b6ff6a',
  bombardier: '#ffcc33', nest: '#c8a070', termite: '#f5e6c8', flea: '#d0684a', butterfly: '#ff9ad8', scorpion: '#ffb347', stag: '#ff8c42',
  hornet: '#ffa000', ant: '#ff5a4a', diver: '#7fe0ff', jewel: '#ffffff' };

// 새 판 (2.0): opts.daily 오늘의 도전, opts.endless 무한 모드 바로 시작, opts.sec 시작 섹터(0부터), opts.plan 미리 정한 월드 순서
function newGame(opts = {}) {
  Daily.at = opts.daily ? Date.now() : 0;
  G.diff = opts.daily ? 'normal' : DIFF; // 오늘의 도전은 모두 같은 난이도
  // 레벨업 카드 뽑기용 난수 (오늘의 도전은 날짜로 정해진 순서)
  G.crand = opts.daily ? Rng.make(Daily.seed() + 7) : Math.random;
  const lives = 3 + D().lives - (!opts.daily && !opts.endless && Heat.get(G.diff) >= 5 ? 1 : 0);
  G.heat = opts.daily || opts.endless ? 0 : Heat.get(G.diff); G.heatNew = 0; G.masterNew = 0; G.goldSeen = false; G.dailySeen = false; G.pace = []; G.paceTxt = null; G.recordHit = false; G.syn = {};
  G.goldForce = !opts.daily && !!Daily.d.gift; // 카드가 실제로 나왔을 때 쓴 것으로 친다
  G.p = { x: G.W / 2, y: G.H - 110, hp: lives, hpMax: lives, dmg: 1, rate: 6, pierce: 0,
    haste: 1, magnet: 70, shield: 0, shieldMax: 0, shieldT: 0, bombs: 2, inv: 0, fireT: 0, tilt: 0, lv: {}, level: 1, xp: 0, xpNext: 5 };
  Arms.init(G.p);
  Object.assign(G, { shake: 0, flash: 0, score: 0, combo: 0, comboT: 0, maxCombo: 0, kills: 0, loop: 0, pendingLv: 0, time: 0,
    revived: false, vaxDoubled: false, endless: !!opts.endless, daily: !!opts.daily, prep: false, arm: false, rerolls: 0, newShips: [],
    bulletT: 0, btCd: 0, realDt: 0, bolts: [], falls: [], zones: [], evoBanner: null, hitStop: 0, dmgNums: [],
    newArm: null, slowT: 0, synBanner: null, mercyT: 0, mercyLv: 0, endStart: !!opts.endless, chiefKey: null, chestFx: null, evoPick: null, route: null, dmgBy: {}, src: '', mute: false, bossHurt: 0, reach: null, streak: 0,
    sec: opts.endless ? Run.N : opts.sec || 0, startSec: opts.endless ? 0 : opts.sec || 0, part: 0, plan: opts.plan || Run.plan(opts.daily), runCounted: false, dailyGot: 0, bossDmg: 0 });
  Fever.start();
  // 고른 방역선의 보정 (ships.js) → 연구소 (lab.js)
  Ships.setup(G.p);
  Lab.startRun(); Lab.apply(G.p);
  if (opts.daily) Daily.applyMods(G.p);
  // 출동 준비: 시작하자마자 무기 하나 고르기 (무한 모드 바로 시작은 업그레이드를 미리 채움)
  if (opts.endless) { Arms.supply(G.p, 5, null); G.p.inv = 3; }
  else { G.arm = true; G.pendingLv++; }
  startPart();
  G.state = 'play';
  G.tutorial = Save.runs < 3 && !opts.endless ? 4 : 0;
}

// 섹터의 한 구간 시작 (part 0: 해충 → 대장, part 1: 해충 → 보스)
function startPart() {
  const w = Run.worldAt(G.sec), i = w * 3 + 1 + G.part, S = STAGES[i];
  G.dl = Run.dl(G.sec, G.part);
  // 못 먹고 넘어온 보급 상자는 바로 연다
  for (const it of G.items) if (it.kind === 'chest') { it.gone = true; G.pendingLv++; }
  G.items = G.items.filter(i => !i.gone);
  G.falls = []; G.zones = [];
  Object.assign(G, { stage: i, world: w, loop: G.sec >= Run.N ? 1 : 0, stageT: 0, waveT: 1.6, phase: 'waves', boss: null, prog: 0, vacuum: false,
    enemies: [], eb: [], fire: Math.min(3.6, 1.15 + G.dl * 0.058) * DM('fire') * (1 + 0.7 * lateK()) * (D().hp < 1.5 ? [0.82, 0.9][G.sec] || 1 : G.sec === 1 && G.diff === 'hard' ? 0.75 : 1) * (1 + 0.045 * G.heat) * (G.daily ? Daily.curse().fire || 1 : 1), bspd: Math.min(1.85, 1.04 + G.dl * 0.019) * DM('bspd') * (1 + 0.18 * lateK()) * (Heat.on(3) ? 1.08 : 1), xpMul: (1 + G.dl / 6) * (G.route && G.route.xp ? 1.3 : 1) });
  Horde.start(); Haz.reset();
  // 대장은 월드의 앞쪽 해충 둘 중 하나 (판마다 다르게)
  G.chiefKey = G.part ? S.featured : STAGES[w * 3 + (((G.crand || Math.random)() * 2) | 0)].featured;
  const isNew = !Save.seen(S.featured);
  const gim = S.gimmick != null ? GIMMICKS[S.gimmick] : null;
  G.banner = { t: 0, label: `${Run.label()}  ·  ${S.area}`, title: S.title,
    sub: isNew ? t('newBug', { name: INFO[S.featured][0] }) : G.part === 0 && Run.isNewWorld(w) && !G.daily ? t('newWorld') : S.sub, newBug: isNew || (G.part === 0 && Run.isNewWorld(w)),
    gim: gim ? t('gimmickBanner', { name: gim.name, desc: gim.desc }) : null };
  // 생애 첫 출동은 월드 이름만 (한꺼번에 많이 읽히지 않게)
  if (!Save.runs && !G.sec && !G.part) Object.assign(G.banner, { sub: '', newBug: false, gim: null });
  Save.see(S.featured); Save.flush();
  Render.makeSky(S);
  Gimmick.start(S);
  Sound.music(S.song, S.k * 2);
}

// 해충 편대 고르기: 이번 월드 해충 위주 + 앞 섹터 해충 조금. escort: 보스전 중 (정예는 드물게)
function runWave(escort) {
  const list = [], bugs = WORLDS[G.world].bugs;
  bugs.forEach((b, k) => { if (k <= G.part + 1) list.push([b, k === G.part + 1 ? 3 : G.part ? 1.6 : 3]); });
  for (let s = 0; s < G.sec; s++) for (const b of WORLDS[Run.worldAt(s)].bugs) list.push([b, 0.45]);
  for (const x of list) if (ENEMIES[x[0]].elite) x[1] *= escort ? 0.25 : 0.6;
  let r = Math.random() * list.reduce((a, x) => a + x[1], 0);
  for (const [key, w] of list) if ((r -= w) <= 0) { const ws = ENEMIES[key].waves; return ws[(Math.random() * ws.length) | 0](); }
}
function pickWave() {
  runWave(false);
  if (G.dl >= 10 && Math.random() < 0.1 + G.dl * 0.008) runWave(false);
}

function spawnBoss() {
  const key = STAGES[G.stage].boss, d = BOSSES[key];
  // 무한 모드 보스(remix): 처음부터 분노 패턴
  const remix = G.sec >= Run.N, hp = Run.bossHp(G.sec) * DM('hp') * (Heat.on(20) ? 1.4 : 1); G.bossHurt = 0;
  G.boss = { boss: true, key, def: d, x: G.W / 2, y: -90, t: 0, hp, maxHp: hp, r: d.r, cd: 1, flash: 0, entering: true, remix, age: 0, gi: 0 };
  if (d.init) d.init(G.boss);
  Save.see(key); Save.flush();
  G.phase = 'boss'; G.waveT = 3;
  Sound.music(key === 'mother' ? 'final' : 'boss');
}

// 구간 끝의 대장: 그 구간 해충의 거대 버전
function spawnChief() {
  const key = G.chiefKey, d = makeChief(key, G.dl), hp = Run.chiefHp(G.sec) * DM('hp'); G.bossHurt = 0;
  G.boss = { boss: true, key, def: d, x: G.W / 2, y: -90, t: 0, hp, maxHp: hp, r: d.r, cd: 1, flash: 0, entering: true, col: COLORS[key], age: 0, gi: 2 };
  G.phase = 'boss'; G.waveT = 3;
}

// 보스 호위 단계 (체력 66%·33%): 호위 해충이 살아 있는 동안 보스는 막이 생겨 피해를 받지 않음 (최대 7초)
function startGuard(B) {
  B.gi++; B.guarded = true; B.guardT = 5;
  const bugs = WORLDS[G.world].bugs.filter(k => !ENEMIES[k].elite), key = bugs[(Math.random() * bugs.length) | 0] || 'mosquito';
  const n0 = G.enemies.length;
  ENEMIES[key].waves[0]();
  for (let i = n0; i < G.enemies.length; i++) G.enemies[i].guard = true;
  if (G.enemies.length === n0) B.guarded = false;
  ring(B.x, B.y, '#7fe0ff', 120); Sound.play('guard'); G.hitStop = 0.08;
  text(G.W / 2, G.H * 0.3, t('guardOn'), '#7fe0ff', 15);
}
function updateBossRules(B, dt) {
  if (B.entering) return;
  B.age += dt;
  if (!B.def.chief && B.gi < 2 && B.hp < B.maxHp * (B.gi ? 0.33 : 0.66)) startGuard(B);
  if (B.guarded && ((B.guardT -= dt) <= 0 || !G.enemies.some(e => e.guard && !e.dead))) {
    B.guarded = false; ring(B.x, B.y, '#ffffff', 90); Sound.play('shield');
    for (const e of G.enemies) e.guard = false;
  }
  // 오래 끌면 분노: 탄이 빨라지고 많아짐
  if (!B.enraged && B.age > (B.def.chief ? 32 : 55)) {
    B.enraged = true; G.fire *= 1.35; G.bspd *= 1.12; G.shake = 10;
    text(G.W / 2, G.H * 0.3, t('enraged'), '#ff2d55', 18); Sound.play('warn');
  }
}

// 섹터 클리어 회복: 보통 이상은 섹터 1·2에서만, 쉬움은 늘
const healsNow = () => G.diff === 'easy' || (G.sec < 2 && !Heat.on(10));
function stageCleared() {
  const S = STAGES[G.stage];
  G.phase = 'cleared'; G.clearT = S.boss ? 4 : 2.4;
  Gimmick.cur = null;
  // 보스를 잡은 월드는 다음 판부터 출동 목록에 들어감 (오늘의 도전은 제외)
  // 다음 차례 월드까지만: 본부나 무한 모드에서 뒤쪽 월드를 잡아도 한꺼번에 열리지 않게
  if (S.boss && !G.daily) {
    const had = WEAPON_IDS.filter(armOpen);
    if (G.world < 9 && G.world <= Run.openCount()) Save.unlock((G.world + 1) * 3 + 1);
    for (const id of WEAPON_IDS) if (armOpen(id) && !had.includes(id)) { G.newArm = id; toast(t('weaponNew', { name: `${W_ICON[id]} ${tl('weapons')[id][0]}` })); Sound.play('evolve'); }
    if (!G.endless) Save.reach(G.diff, G.sec + 1); Save.flush(); }
  if (S.boss && !G.daily && !G.endStart && !G.startSec && G.sec < Run.N) Pace.mark();
  Ships.check(true); // 보스를 잡아 새 방역선 조건을 채웠으면 알림
  Missions.add('stage');
}

// 섹터 5(해충 본부) 보스를 잡으면 엔딩. 기록은 이 시점에 한 번 저장하고, 무한 모드를 이어 하면 게임오버 때 다시 저장
function showEnding() {
  G.state = 'ending';
  // 어려움을 처음 깨면 악몽 난이도가 열림 (결과 화면에 한 줄)
  G.nightmareNew = !G.daily && G.diff === 'hard' && !nightmareOpen();
  if (!G.daily) { const first = !Save.isCleared(G.diff); Save.clear(G.diff); G.heatNew = first ? 1 : Heat.win(); if (first) Heat.set(G.diff, 0); Ships.master(); }
  Feats.add('clear');
  // 엔딩 보너스는 지나온 섹터만큼 (마지막 섹터만 되풀이해서 모으는 것보다 한 판을 다 하는 게 낫게)
  Lab.earn(Math.round(50 * (Run.N - (G.startSec || 0)) / Run.N));
  Ships.check(true);
  const isBest = recordRun(true);
  Sound.music('title'); Sound.play('clear');
  UI.showEnding(isBest);
}
function continueEndless() {
  G.endless = true;
  Ads.atBreak(() => { G.state = 'play'; UI.show(null); UI.hud(true); G.sec = Run.N; G.part = 0; startPart(); });
}

// ---------- 입력 ----------
const Input = { keys: {}, ptr: null };
function setupInput(canvas) {
  canvas.addEventListener('pointerdown', e => { Input.ptr = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const q = Input.ptr; if (!q || q.id !== e.pointerId || G.state !== 'play') { if (q) { q.x = e.clientX; q.y = e.clientY; } return; }
    const k = 1.3 / Render.scale * (G.slowMul || 1);
    G.p.x += (e.clientX - q.x) * k / Render.pk(G.p.y); G.p.y += (e.clientY - q.y) * k;
    q.x = e.clientX; q.y = e.clientY;
  });
  const up = e => { if (Input.ptr && Input.ptr.id === e.pointerId) Input.ptr = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  addEventListener('keydown', e => {
    Input.keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'KeyB') { useBomb(); e.preventDefault(); }
    if (e.code === 'KeyP' || e.code === 'Escape') UI.togglePause();
  });
  addEventListener('keyup', e => { Input.keys[e.code] = false; });
}

// ---------- 플레이어 ----------
function updatePlayer(dt) {
  // 키보드 이동은 반딧불호 슬로 중에도 원래 속도 (G.realDt)
  const p = G.p, K = Input.keys, sp = 260 * (G.realDt || dt) * (G.slowMul || 1), px0 = p.x;
  if (K.ArrowLeft || K.KeyA) p.x -= sp; if (K.ArrowRight || K.KeyD) p.x += sp;
  if (K.ArrowUp || K.KeyW) p.y -= sp; if (K.ArrowDown || K.KeyS) p.y += sp;
  p.x = Math.max(14, Math.min(G.W - 14, p.x)); p.y = Math.max(60, Math.min(G.H - 30, p.y));
  // 기체 기울기 (좌우로 움직인 만큼, 부드럽게): 손가락 이동은 입력 때 바로 반영되므로 지난 프레임 위치와 비교
  const mv = p.x - (p.lastX ?? p.x); p.lastX = p.x;
  p.tilt += (Math.max(-1, Math.min(1, mv / Math.max(dt, 0.001) / 380)) - p.tilt) * Math.min(1, dt * 10);
  p.inv -= dt;
  if (p.shield < p.shieldMax && (p.shieldT += dt) >= D().shieldT * (p.shieldMul || 1)) { p.shield++; p.shieldT = 0; }
  // 폭격호: 폭탄이 저절로 충전, 폭탄을 쓰면 잠깐 꽃가루를 다 끌어옴
  if (p.bombRegen && p.bombs < 9 && (p.bombT += dt) >= p.bombRegen) { p.bombT = 0; p.bombs++; text(p.x, p.y - 24, t('plusBomb'), '#2de2a6', 14); Sound.play('heart'); }
  if (p.vacT > 0) p.vacT -= dt;

  Arms.update(p, G.fever > 0 ? dt * 1.7 : dt);
}
function dronePos() {
  const p = G.p, out = [];
  const n = Arms.drones(p), rx = p.ev && p.ev.drone ? 44 : 34;
  for (let i = 0; i < n; i++) {
    const a = G.time * 2.4 + i * Math.PI * 2 / n;
    out.push({ x: p.x + Math.cos(a) * rx, y: p.y + Math.sin(a) * rx * 0.65 + 6 });
  }
  return out;
}

function hurtPlayer() {
  const p = G.p;
  if (p.inv > 0 || G.state !== 'play') return;
  // 폭주 중에는 다치지 않는 대신 남은 시간이 깎인다
  if (G.fever > 0) { G.fever = Math.max(0.01, G.fever - 2); p.inv = 0.4; clearBullets(p.x, p.y, 70); ring(p.x, p.y, '#ffd23f', 70); G.shake = 8; Sound.play('shield'); return; }
  G.bossHurt = 1; G.fvG *= 0.7;
  clearBullets(p.x, p.y, 90);
  // 연구소 '회피 훈련': 맞은 뒤 무적 시간 증가
  if (p.shield > 0) { p.shield--; p.shieldT = 0; p.inv = 1 + (p.dodge || 0); Sound.play('shield'); ring(p.x, p.y, '#5ef2ff', 50); return; }
  p.hp--; p.inv = 2 + (p.dodge || 0); G.shake = 12; G.flash = 0.25; G.combo = 0;
  Sound.play('hurt'); part(p.x, p.y, '#ff5d73', 24, 200, 4);
  try { navigator.vibrate && navigator.vibrate(120); } catch (e) {}
  if (p.hp <= 0) gameOver();
}
function clearBullets(x, y, r, quiet) {
  G.eb = G.eb.filter(b => { if ((b.x - x) ** 2 + (b.y - y) ** 2 < r * r) { if (!quiet || Math.random() < 0.5) part(b.x, b.y, b.c, quiet ? 1 : 2, 60, 2, 0.3); return false; } return true; });
}

function useBomb() {
  const p = G.p;
  if (G.state !== 'play' || !p || p.bombs <= 0) return;
  p.bombs--; p.inv = Math.max(p.inv, 1.5);
  if (p.bombVac) p.vacT = 2;
  Missions.add('bomb');
  for (const b of G.eb) { part(b.x, b.y, b.c, 1, 80, 2, 0.4); G.score += 5; }
  G.eb = [];
  const bm = p.bombMul || 1; // 연구소 '강력 살충 폭탄'
  G.src = 'bomb';
  // 폭탄은 보스의 보호막을 깬다
  if (G.boss && G.boss.guarded) { G.boss.guarded = false; for (const e of G.enemies) e.guard = false; ring(G.boss.x, G.boss.y, '#7fe0ff', 130); G.hitStop = 0.1; Sound.play('shield'); }
  for (const e of G.enemies) damage(e, (25 + Arms.D(p) * 12) * bm);
  if (G.boss && !G.boss.entering) damage(G.boss, G.boss.maxHp * 0.04 * bm);
  G.flash = 0.6; G.shake = 22; ring(p.x, p.y, '#2de2a6', 400);
  Sound.play('bomb');
}

// ---------- 전투 ----------
function damage(e, dmg) {
  if (e.dead || e.ghost) return;
  if (e.invul || e.guarded) { e.flash = 0.03; return; }
  // 연구소 '보스 특효약': 보스·대장에게 주는 피해 증가
  if (e.boss && G.p && G.p.bossMul) dmg *= G.p.bossMul;
  // 행운의 더듬이: 치명타 2배
  if (G.p && G.p.crit && Math.random() < G.p.crit) { dmg *= 2; if (Math.random() < 0.3) part(e.x, e.y, '#fff27a', 3, 170, 4, 0.25); }
  G.dmgBy[G.src] = (G.dmgBy[G.src] || 0) + Math.min(dmg, Math.max(0, e.hp));
  e.hp -= dmg; e.flash = 0.07;
  if (e.boss) G.bossDmg = (G.bossDmg || 0) + dmg;
  if (e.def.onHit) e.def.onHit(e);
  if (e.hp <= 0) e.boss ? killBoss(e) : kill(e);
}
function mult() { return 1 + Math.min(G.combo, 100) * 0.02; }
function kill(e) {
  e.dead = true; G.kills++;
  if (G.kills % 50 === 0) Lab.earn(1);
  G.combo++; G.comboT = 2.2; G.maxCombo = Math.max(G.maxCombo, G.combo);
  Fever.add(e.gold ? 20 : e.fodder ? 1 : e.def.elite ? 6 : 1.6);
  Feats.add('kill'); Feats.best('combo', G.combo); if (G.combo % 50 === 0) { text(G.p.x, G.p.y - 46, `${G.combo} COMBO!`, G.combo >= 150 ? '#ff8c42' : '#ffd23f', 18 + Math.min(10, G.combo / 30)); Fever.add(8); Sound.play('levelup'); }
  Missions.add('kill'); Missions.best('combo', G.combo);
  const pts = Math.round(e.def.score * (e.fodder ? 0.4 : e.gold ? 10 : 1) * mult() * Heat.score());
  G.score += pts;
  const c = COLORS[e.type];
  part(e.x, e.y, c, e.def.elite ? 26 : 12, e.def.elite ? 200 : 140, e.def.elite ? 4 : 3);
  debris(e.x, e.y, c, e.def.elite ? 6 : 3);
  ring(e.x, e.y, c, e.r * 2.2);
  if (e.def.elite) { G.shake = Math.max(G.shake, 5); text(e.x, e.y - 10, pts, '#ffd23f', 14); }
  Sound.play(e.def.elite ? 'boom' : 'pop');
  if (e.gold) { Horde.goldDead(e); return; }
  if (e.crown) { G.shake = Math.max(G.shake, 8); ring(e.x, e.y, '#ffd23f', 110); if (G.sec >= Run.N - 1 && !G.endless && G.phase !== 'waves') Lab.earn(10, e.x, e.y); else dropItem(e.x, e.y, 'chest'); for (let i = 0; i < 4; i++) dropItem(e.x, e.y, 'xpBig'); Sound.play('boom'); return; }
  if (e.fodder) { if (Math.random() < 0.27) dropItem(e.x, e.y, 'xp'); return; }
  for (let i = 0; i < e.def.xp; i++) dropItem(e.x, e.y, 'xp');
  if (e.def.elite) { const r = Math.random(); if (r < (G.sec >= 3 && G.diff !== 'easy' ? 0.03 : 0.08)) dropItem(e.x, e.y, 'heart'); else if (r < 0.18) dropItem(e.x, e.y, 'bomb'); }
  if (e.def.onDeath) e.def.onDeath(e);
}
function killBoss(b) {
  b.dead = true; G.boss = null; stageCleared(); G.vacuum = true;
  const pts = Math.round(b.def.score * (b.remix ? 1.5 : 1) * Heat.score()); G.score += pts;
  text(b.x, b.y, `+${pts}`, '#ffd23f', 22);
  clearBullets(b.x, b.y, 2000);
  for (const e of G.enemies) if (!e.dead) kill(e);
  G.deathFx = { x: b.x, y: b.y, t: 1.6 };
  G.shake = 26; G.flash = 0.8; Sound.play('boom');
  const chief = b.def.chief;
  Missions.add('boss'); Feats.add('boss'); Fever.add(12);
  if (!G.bossHurt) { Feats.add('nohit'); const n = Math.round(pts * 0.5); G.score += n; setTimeout(() => { if (G.p) text(G.W / 2, G.H * 0.5, `NO HIT! +${fmt(n)}`, '#7fe0ff', 22); }, 700); }
  // 백신: 스테이지 클리어 3 + 대장 3 / 보스 10 / 무한 모드 보스 15, 보스는 처음 잡으면 30 더
  Lab.earn((3 + (chief ? 3 : b.remix ? 15 : 10)) * (G.route && G.route.vax ? 1.5 : 1), b.x, b.y + 28);
  if (!chief && !b.remix) Lab.firstBoss(b.key, b.x, b.y + 28);
  // 보급 상자: 보스와 대장 모두 (마지막 보스 것은 쓸 데가 없으니 백신으로)
  if (chief || G.sec !== Run.N - 1 || G.endless) for (let i = 0; i < 1 + (!chief && G.route && G.route.chest ? 1 : 0); i++) dropItem(b.x, b.y, 'chest');
  else Lab.earn(10, b.x, b.y + 50);
  G.hitStop = 0.12; G.slowT = chief ? 0.5 : 1.1; ring(b.x, b.y, '#ffffff', chief ? 160 : 320);
  for (let i = 0; i < (chief ? 14 : 30); i++) dropItem(b.x + rand(-30, 30), b.y + rand(-30, 30), i < (chief ? 4 : 8) ? 'xpBig' : 'xp');
  if (Math.random() < (chief ? 0.15 : G.diff === 'easy' ? 1 : 0.5)) dropItem(b.x, b.y, 'heart');
  if (!chief || Math.random() < 0.25) dropItem(b.x, b.y, 'bomb');
  setTimeout(() => Sound.play('clear'), 900);
}
function dropItem(x, y, kind) {
  if (kind === 'heart' && Heat.on(10)) return;
  const a = rand(0, Math.PI * 2), s = rand(40, 140);
  G.items.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, kind, t: 0 });
}
function gainXp(v) {
  const p = G.p; p.xp += v * (p.xpMul || 1);
  while (p.xp >= p.xpNext) { p.xp -= p.xpNext; p.level++; p.xpNext = nextXp(p.xpNext); G.pendingLv++; }
  Missions.best('level', p.level - (G.endStart ? Run.START_LV[5] - 1 : G.startSec ? Run.START_LV[G.startSec] - 1 : 0)); // 보급받은 레벨은 임무에 세지 않음
}
const bonusPts = () => Math.round((1000 + (G.dl || 0) * 200) * Heat.score());
// 레벨업 카드 3장: 무기·보조 장비 (weapons.js). 처음 고르는 '출동 준비'는 새 무기만
function upgradeChoices() {
  const p = G.p, bonus = UPGRADES.find(u => u.id === 'bonus');
  if (G.arm) return Arms.choices(p, 3, true);
  if (G.evoPick) return G.evoPick.slice(0, 3).map(id => Arms.evoCard(id));
  const picks = Arms.choices(p, 3, false, true);
  const heal = UPGRADES.find(u => u.id === 'heal'), bomb = UPGRADES.find(u => u.id === 'bomb');
  // 체력이 1일 때 끼워 주는 회복 카드는 90초에 한 번만
  if (p.hp === 1 && p.hp < p.hpMax && !picks.includes(heal) && (G.time >= (G.mercyT || 0) || G.mercyLv === p.level)) {
    G.mercyT = G.time + 90; G.mercyLv = p.level; if (picks.length < 3) picks.push(heal); else picks[2] = heal; }
  for (const u of [heal, bomb]) if (picks.length < 3 && !picks.includes(u) && u.cond(p)) picks.push(u);
  // 업그레이드를 거의 다 채워 고를 게 3개보다 적으면 보너스 점수 카드로 채운다 (빈 레벨업 화면 방지)
  if (picks.length < 3) picks.push(bonus);
  return picks;
}
function applyUpgrade(u) {
  const p = G.p; u.apply(p); p.lv[u.id] = (p.lv[u.id] || 0) + 1;
  // 중간 섹터부터 시작: 첫 무기를 고르면 나머지 무기·장비를 보급
  if (G.arm && G.startSec) {
    Arms.supply(p, G.startSec, u.id.split(':')[1]);
    text(p.x, p.y - 34, t('startLv', { n: p.level }), '#ffd23f', 16); ring(p.x, p.y, '#ffd23f', 90); part(p.x, p.y, '#ffd23f', 24, 200, 4); Sound.play('chest');
  }
  G.pendingLv--; if (G.arm) G.arm = false; else if (G.evoPick) G.evoPick = null; else G.prep = false; Sound.play('select');
  G.state = 'play'; p.inv = Math.max(p.inv, 0.6); // 카드를 고르고 돌아오자마자 맞지 않게
}

function gameOver() {
  G.state = 'over';
  G.shake = 20; part(G.p.x, G.p.y, '#5ef2ff', 60, 260, 5, 1.2); Sound.play('boom');
  const isBest = recordRun(false);
  Feats.best('dex', Save.count()); Feats.save();
  Sound.music('over');
  setTimeout(() => { if (G.state === 'over') UI.showOver(isBest); }, 1100);
}

// 한 판의 기록 저장: 최고 기록, 랭킹, 자랑하기 그림. 새 최고 기록이면 true
function recordRun(cleared) {
  if (!G.runCounted) { G.runCounted = true; Save.addRun(); }
  // 오늘의 도전은 보급·고비가 붙은 판이라 보통 최고 기록과 섞지 않는다
  const isBest = G.score > (G.daily ? Daily.best : Best.get(G.diff));
  if (G.daily) { G.dailyGot += Daily.finish(G.score, cleared || G.endless ? Run.N : G.sec, cleared || G.endless, G.dailySeen); G.dailySeen = true; }
  if (isBest && !G.daily) { Best.set(G.diff, G.score); Pace.save(); } // 겨루기 기록은 늘 최고 기록 판의 것 (중간 시작이면 비운다)
  Save.flush(); Ships.recordBest(G.score); Missions.save();
  if (RANKING_ENABLED && !G.daily) Ranking.submit(G.score, G.diff);
  Share.prepare(isBest, cleared);
  return isBest;
}

// 광고 보고 부활: 게임당 1번. 체력을 다 채우고 잠깐 무적, 주변 탄은 지운다
function revive() {
  const p = G.p, S = STAGES[G.stage];
  G.revived = true;
  p.hp = p.hpMax; p.inv = 3;
  G.eb = []; G.shake = 0;
  ring(p.x, p.y, '#5ef2ff', 90); part(p.x, p.y, '#c6ff4d', 40, 220, 4);
  text(p.x, p.y - 40, t('revived'), '#c6ff4d', 20);
  Sound.play('heart');
  if (G.boss) Sound.music(G.boss.key === 'mother' ? 'final' : 'boss');
  else Sound.music(S.song, S.k * 2);
  G.state = 'play';
}

// ---------- 메인 업데이트 ----------
function update(dt) {
  G.time += dt;
  Render.updateStars(dt);
  // 흔들림·번쩍임은 어느 화면에서든 줄어든다 (게임 오버·타이틀에서 계속 흔들리지 않게)
  G.shake = Math.max(0, G.shake - dt * 40); G.flash = Math.max(0, G.flash - dt);
  if (G.state === 'over') { updateParts(dt); return; }
  if (G.state === 'chest') { updateParts(dt * 0.3); Chest.update(dt); return; }
  if (G.state !== 'play') return;
  // 반딧불호: 적 탄을 스치면 0.35초 동안 세상이 느려짐 (플레이어 손가락 이동은 그대로)
  G.realDt = dt;
  if (G.btCd > 0) G.btCd -= dt;
  if (G.bulletT > 0) { G.bulletT -= dt; dt *= 0.35; }
  // 보스를 잡은 순간은 느리게
  if (G.slowT > 0) { G.slowT -= dt; dt *= 0.3; }
  // 큰 순간(보스 처치·호위 단계)에 아주 잠깐 멈춤
  if (G.hitStop > 0) { G.hitStop -= dt; updateParts(dt * 0.3); return; }
  const p = G.p, S = STAGES[G.stage];
  G.stageT += dt; G.prog = Math.min(1, G.stageT / Run.WAVE_LEN);
  if (G.evoBanner && (G.evoBanner.t += dt) > 2.6) G.evoBanner = null;
  if (G.synBanner && (G.synBanner.t += dt) > 3) G.synBanner = null;
  for (const b of G.bolts) b.life -= dt;
  updateFalls(dt);
  G.bolts = G.bolts.filter(b => b.life > 0);
  if (G.banner) { G.banner.t += dt; if (G.banner.t > 3) G.banner = null; }
  if (G.tutorial > 0) G.tutorial -= dt;
  if ((G.comboT -= dt) <= 0) G.combo = 0;

  if (G.phase === 'waves') {
    if ((G.waveT -= dt) <= 0) { pickWave(); G.waveT = (2.1 - 0.9 * G.prog) / (1 + Math.min(G.dl, 60) * 0.015); }
    Horde.waves(dt);
    if (G.stageT >= Run.WAVE_LEN) {
      G.phase = 'warn'; G.warnChief = !S.boss; G.warnT = S.boss ? 3 : 2; Sound.play('warn');
    }
  } else if (G.phase === 'boss') {
    // 보스전에도 해충이 조금씩 (평소의 절반 정도)
    if ((G.waveT -= dt) <= 0) { if (G.enemies.length < 12) runWave(true); G.waveT = 4 / (1 + Math.min(G.dl, 60) * 0.015); }
    if (G.boss && !G.boss.entering) Horde.boss(dt);
  } else if (G.phase === 'warn') {
    if ((G.warnT -= dt) <= 0) G.warnChief ? spawnChief() : spawnBoss();
  } else if (G.phase === 'cleared') {
    if (G.deathFx && (G.deathFx.t -= dt) > 0 && Math.random() < 0.5) {
      const d = G.deathFx; part(d.x + rand(-40, 40), d.y + rand(-40, 40), ['#ffd23f', '#ff8c42', '#fff'][Math.random() * 3 | 0], 10, 180, 4); Sound.play('pop');
    }
    if ((G.clearT -= dt) <= 0) {
      if (S.boss && healsNow()) p.hp = Math.min(p.hpMax, p.hp + 1);
      G.phase = 'next';
      if (!S.boss) { G.part = 1; startPart(); }
      else {
        // 섹터 5 보스(마더 버그)를 잡으면 엔딩 (엔딩 앞에는 광고 없음)
        if (G.sec === Run.N - 1 && !G.endless) { showEnding(); return; }
        const next = () => Route.ask(() => { G.sec++; G.part = 0; startPart(); });
        // 섹터 클리어(보스 처치)는 쉬는 지점: 리뷰 요청 차례면 리뷰 창(그때는 전면 광고 건너뜀), 아니면 광고 차례면 광고 → 다음 섹터
        if (Review.due()) Review.ask(next); else Ads.atBreak(next);
      }
    }
  }

  Pace.check();
  Fever.update(dt);
  Haz.update(dt);
  updatePlayer(dt);
  Gimmick.update(dt);

  // 플레이어 탄
  for (const b of G.pb) {
    if (b.homing) {
      const tg = nearestTarget(b);
      if (tg) {
        const want = Math.atan2(tg.y - b.y, tg.x - b.x), cur = Math.atan2(b.vy, b.vx);
        let d = want - cur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
        const na = cur + Math.max(-6 * dt, Math.min(6 * dt, d)), sp = Math.min(480, Math.hypot(b.vx, b.vy) + 600 * dt);
        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
      }
      if (Math.random() < 0.5) G.parts.push({ x: b.x, y: b.y, vx: 0, vy: 0, c: '#ffd23f', s: 2, life: 0.25, max: 0.25 });
    }
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.y < -20 || b.y > G.H + 20 || b.x < -20 || b.x > G.W + 20) { b.gone = true; continue; }
    const B0 = G.boss && !G.boss.entering && !G.boss.ghost ? G.boss : null;
    if (B0 && !B0.guarded && B0.def.absorb && B0.def.absorb(B0, b)) { damage(B0, b.dmg * 0.35); part(b.x, b.y, '#ffb347', 2, 80, 2, 0.2); b.gone = true; continue; }
    const targets = B0 ? [B0, ...G.enemies] : G.enemies;
    for (const e of targets) {
      if (e.dead || e.ghost || b.hits.has(e) || e.y < -10) continue;
      if ((b.x - e.x) ** 2 + (b.y - e.y) ** 2 < (e.r + b.r) ** 2) {
        if (e.invul || e.guarded) { b.gone = true; part(b.x, b.y, e.guarded ? '#7fe0ff' : '#ffffff', 3, 120, 2, 0.2); Sound.play('hit'); break; }
        b.hits.add(e); G.src = b.src; damage(e, b.dmg); Sound.play('hit');
        if (b.saw && G.syn.bs) Syn.spark(e);
        if (b.blast) blast(b.x, b.y, b.blast, b.bdmg);
        part(b.x, b.y, '#c6fff0', 2, 80, 2, 0.2);
        if (b.pierce-- <= 0) { b.gone = true; break; }
      }
    }
  }
  G.pb = G.pb.filter(b => !b.gone);

  // 적
  for (const e of G.enemies) {
    e.t += dt; e.flash -= dt;
    G.mute = !!e.mute;
    const ed = (e.slowT > G.time ? dt * 0.45 : dt) * (G.daily ? Daily.curse().fast || 1 : 1); // 꿀에 빠지면 느려진다
    if (e.fodder) Horde.move(e, ed); else if (e.gold) Horde.goldMove(e, ed); else if (e.crown) Horde.crownMove(e, ed); else e.def.update(e, ed);
    G.mute = false;
    if (e.t > 1.5 && (e.y > G.H + 50 || e.y < -150 || e.x < -80 || e.x > G.W + 80)) e.dead = true;
    if (!e.dead && !e.ghost && dist2(e, p) < (e.r * 0.75 + 5) ** 2) { if (G.fever > 0) Fever.ram(e); else { hurtPlayer(); G.src = ''; e.def.elite || e.gold || e.crown ? damage(e, 10) : kill(e); } }
  }
  G.enemies = G.enemies.filter(e => !e.dead);

  // 보스
  const B = G.boss;
  if (B) {
    B.flash -= dt;
    if (B.entering) { B.y += 70 * dt; if (B.y >= 150) { B.y = 150; B.entering = false; B.t = 0; } }
    else { B.t += dt; B.def.update(B, dt); }
    updateBossRules(B, dt);
    if (G.boss && !B.ghost && dist2(B, p) < (B.r * 0.7) ** 2) G.fever > 0 ? Fever.ram(B) : hurtPlayer();
  }

  // 적 탄 (+ 스치기 보너스)
  const burst = [];
  for (const b of G.eb) {
    if (b.ay) b.vy += b.ay * dt;
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.life !== undefined && (b.life -= dt) <= 0) { b.gone = true; continue; }
    if (b.fuse !== undefined && (b.fuse -= dt) <= 0) { b.gone = true; burst.push(b); continue; }
    if (b.y < -30 || b.y > G.H + 30 || b.x < -30 || b.x > G.W + 30) { b.gone = true; continue; }
    const d = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
    if (d < ((b.hr ?? b.r * 0.8) + 3.5) ** 2) { b.gone = true; hurtPlayer(); }
    else if (!b.grazed && d < 22 * 22 && p.inv <= 0) {
      b.grazed = true; G.score += p.bulletTime ? 40 : 20; G.comboT = 2.2; part(b.x, b.y, '#fff', 2, 60, 1.5, 0.25);
      Ships.graze(); Missions.add('graze'); Feats.add('graze'); Fever.add(1.2);
      if (p.bulletTime && !(G.btCd > 0)) { G.bulletT = 0.35; G.btCd = 0.95; }
    }
  }
  G.eb = G.eb.filter(b => !b.gone);
  for (const b of burst) { ringShot(b.x, b.y, b.burst || 8, b.bspd || 110, { c: b.bc || b.c }, rand(0, 1)); part(b.x, b.y, b.bc || b.c, 8, 120, 3); }

  // 아이템
  for (const it of G.items) {
    it.t += dt;
    const dx = p.x - it.x, dy = p.y - it.y, d = Math.hypot(dx, dy);
    if ((G.vacuum || G.fever > 0 || p.vacT > 0 || d < p.magnet) && it.t > 0.3) { const s = 480 / Math.max(d, 1); it.vx = dx * s; it.vy = dy * s; }
    else { it.vx *= 0.94; it.vy = it.vy * 0.94 + 50 * dt * 2; }
    it.x += it.vx * dt; it.y += it.vy * dt;
    if (d < 18) {
      it.gone = true;
      if (it.kind === 'xp' || it.kind === 'xpBig') { gainXp((it.kind === 'xp' ? 1 : 4) * G.xpMul); G.score += 10; Sound.play('pickup'); }
      else if (it.kind === 'heart') { const full = p.hp >= p.hpMax; if (full) G.score += 2000; else p.hp++; text(p.x, p.y - 24, full ? '+2000' : '+1 ❤', '#ff4d6d', 14); Sound.play('heart'); }
      else if (it.kind === 'chest') openChest(it);
      else if (it.kind === 'bomb') { const full = p.bombs >= 9; if (full) G.score += 2000; else p.bombs++; text(p.x, p.y - 24, full ? '+2000' : t('plusBomb'), '#2de2a6', 14); Sound.play('heart'); }
    }
    if (it.y > G.H + 20) it.gone = true;
  }
  G.items = G.items.filter(i => !i.gone);
  updateParts(dt);

  if (G.pendingLv > 0 && G.state === 'play') {
    const ch = upgradeChoices();
    // 고를 게 보너스뿐이면 화면을 띄우지 않고 바로 지급 (업그레이드를 다 채운 뒤)
    if (!ch.length) { G.pendingLv = 0; G.arm = false; }
    else if (ch.length === 1) { applyUpgrade(ch[0]); Sound.play('pickup'); }
    else { G.state = 'levelup'; Sound.play('levelup'); UI.showLevelUp(ch); }
  }
}
// 진화 미사일 폭발
function blast(x, y, r, dmg) {
  G.src = 'missile';
  for (const e of targets()) if ((e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.r) ** 2) damage(e, dmg);
  ring(x, y, '#ff8c42', r); part(x, y, '#ffd23f', 6, 140, 3, 0.3);
}
// 보스 보급 상자: 진화할 무기가 있으면 진화, 없으면 레벨 +1
function openChest() { Chest.open(); }
function updateParts(dt) {
  for (const q of G.parts) {
    q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt;
    if (q.chunk) { q.vy += q.ay * dt; q.vx *= 0.98; q.rot += q.vr * dt; } else { q.vx *= 0.92; q.vy *= 0.92; }
  }
  // 보스에게 준 피해 숫자 (0.3초마다 모아서)
  if (G.boss && (G.dmgT = (G.dmgT || 0) - dt) <= 0) {
    G.dmgT = 0.3;
    if (G.bossDmg >= 1) { const B = G.boss; G.texts.push({ x: B.x + rand(-B.r, B.r), y: B.y + rand(-10, 20), txt: Math.round(G.bossDmg), c: G.bossDmg > 40 ? '#ffd23f' : '#ffffff', size: G.bossDmg > 40 ? 15 : 11, life: 0.7 }); }
    G.bossDmg = 0;
  }
  G.parts = G.parts.filter(q => q.life > 0);
  for (const t of G.texts) { t.y -= 30 * dt; t.life -= dt; }
  G.texts = G.texts.filter(t => t.life > 0);
}
function nearestTarget(b) {
  if (b.bossPref && G.boss && !G.boss.entering && !G.boss.ghost && !G.boss.guarded) return G.boss;
  let best = null, bd = Infinity;
  const list = G.boss && !G.boss.entering ? [G.boss, ...G.enemies] : G.enemies;
  for (const e of list) { if (e.y < 0 || e.dead || e.ghost || e.invul) continue; const d = dist2(e, b); if (d < bd) { bd = d; best = e; } }
  return best;
}
