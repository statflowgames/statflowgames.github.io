// 캔버스 판: 상자 그리기, 애니메이션, 입력.
import { T, initState, clone, drop, tilt, isWin, parseShape, rotateCells, spawnXs, dims, solve, canWin, rotations } from './core.js?v=1224100335';
import * as Art from './art.js?v=1224100335';
import { Sound, Buzz } from './audio.js?v=1224100335';
import { pals } from './endless.js?v=1224100335';
import { t as tr, lang, FONT } from './i18n.js?v=1224100335';

const COL = {
  box: { f: '#d9a46a', d: '#b07c45', l: '#efc794' },
  heavy: { f: '#4f6aa8', d: '#33497e', l: '#7690cc' },
  glass: { f: 'rgba(170,225,240,.78)', d: '#5aa9c2', l: 'rgba(255,255,255,.9)' },
  soft: { f: '#f29bb5', d: '#cc6d8c', l: '#ffc8d8' },
  balloon: { f: '#bb93f2', d: '#7547bd', l: '#e9d9ff', rad: 0.4 },
  sticky: { f: '#96d45f', d: '#4d8c2b', l: '#dcf7bd', rad: 0.3 },
  ball: { f: '#ff7a68', d: '#a8372a', l: '#ffd2c8', rad: 0.5 },
  cat: { f: '#f6d9b0', d: '#9a5f2c', l: '#fff3df', rad: 0.38 },
  key: { f: '#ffd34f', d: '#a86a06', l: '#fff2b8', rad: 0.3 },
  snow: { f: '#eef6ff', d: '#4f78ab', l: '#ffffff', rad: 0.5 },
  basket: { f: '#d9a05b', d: '#7d4a1c', l: '#f3cf97', rad: 0.2 },
};
const ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

export class Game {
  // demo = 설명 카드 속 작은 상자: 입력·소리·대기열 없이 정해진 동작만 반복
  constructor(cv, hooks = {}, demo = false) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.hooks = hooks; // {onChange, onWin, onBreak, onDead}
    this.demo = demo; this.squash = {}; this.pv = {};
    this.anim = null; this.shake = 0; this.shards = []; this.conf = [];
    this.lidT = 0;
    this.speed = 1; // 테스트용 배속
    this.resize();
    this.onResize = () => this.resize();
    addEventListener('resize', this.onResize);
    if (!demo) this.bindInput();
    // requestAnimationFrame 이 멈추는 환경(숨은 탭 등)에서도 애니메이션이 끝나도록 타이머로 보조
    this.lastF = 0;
    const loop = (t) => { if (this.dead) return; this.lastF = performance.now(); this.frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    this.timer = setInterval(() => { const n = performance.now(); if (n - this.lastF > 120) { this.lastF = n; this.frame(n); } }, 50);
  }

  destroy() { this.dead = true; clearInterval(this.timer); removeEventListener('resize', this.onResize); }
  sfx(n, v) { if (!this.demo) Sound.play(n, v); }
  buzz(p) { if (!this.demo) Buzz.go(p); }

  // ---------- 상태 ----------
  load(level) {
    this.level = level;
    this.st = initState(level);
    this.hist = [];
    this.rot = 0; this.px = null;
    this.anim = null; this.shards = []; this.conf = []; this.lidT = 0; this.won = false;
    this.men = 0; this.pairs = []; this.squash = {}; this.stuck = false; this.hamSide = 1; this.hamX = null; this.pointT = 0;
    this.queue = null; this.pops = []; this.flash = []; this.lockT = 0; this.streak = 0;
    this.rows = this.fullRows(this.st);
    this.fitPos();
    this.changed();
  }
  // 저장용: 지금 상태와 되돌리기 기록
  dump() { const f = st => ({ n: st.next, t: st.tilts, o: st.opened ? 1 : 0, p: st.placed.map(p => [p.i, p.t, p.sk, p.x, p.y, p.fix || 0, p.in ?? -1]) }); return { s: f(this.st), h: this.hist.slice(-30).map(h => f(h.st)) }; }
  restore(d) {
    const f = o => { const st = initState(this.level); st.next = o.n; st.tilts = o.t; st.opened = !!o.o;
      st.placed = o.p.map(([i, t, sk, x, y, fix, inn]) => { const q = { i, t, sk, cells: parseShape(sk), x, y }; if (fix) q.fix = 1; if (inn >= 0) q.in = inn; return q; }); return st; };
    this.st = f(d.s); this.hist = d.h.map(o => ({ st: f(o), rot: 0, px: null })); this.rot = 0; this.px = null;
    this.rows = this.fullRows(this.st); this.fitPos(); this.changed();
  }
  // 빈칸 없이 찬 가로줄 (칸막이만 있는 줄은 빼고)
  fullRows(st) {
    const { w, h, walls = [], locks = [] } = st.lv, occ = new Set([...walls, ...(st.opened ? [] : locks)]), out = new Set(), mine = new Set();
    for (const p of st.placed) for (const [a, b] of p.cells) { occ.add(`${p.x + a}${p.y + b}`); mine.add(p.y + b); }
    for (let y = 0; y < h; y++) if (mine.has(y) && Array.from({ length: w }, (_, x) => occ.has(`${x}${y}`)).every(Boolean)) out.add(y);
    return out;
  }
  pop(txt, x, y, col = '#e0783f', size = 24) { if (!this.demo) this.pops.push({ txt, x, y, col, size, t0: performance.now() }); }
  // 상태가 바뀔 때마다: 다음 수의 결과를 미리 계산(떨어질 자리, 깨짐 경고)
  changed() {
    const pv = this.pv = {}; this.stuck = false;
    if (this.st.broken == null && !isWin(this.st)) {
      const cells = this.curCells();
      const s1 = clone(this.st);
      if (cells && drop(s1, this.rot, this.px).ok) {
        pv.ok = true; pv.land = s1.placed[s1.placed.length - 1];
        if (s1.broken != null) { pv.dropWhy = s1.why; pv.dropK = s1.broken; }
      } else if (cells) { // 못 들어감: 돌리면 되는지, 입구가 막혔는지
        pv.turn = rotations(cells).some(r => spawnXs(this.level, r.cells).some(x => {
          const s2 = clone(this.st); return drop(s2, (this.rot + r.rot) % 4, x).ok; }));
      }
      for (const d of [-1, 1]) {
        const s3 = clone(this.st); tilt(s3, d);
        if (s3.broken != null) pv[d < 0 ? 'L' : 'R'] = { why: s3.why, k: s3.broken };
      }
    }
    if (this.level.endless) { // 같은 짐끼리 붙으면 단짝
      const P = this.st.broken == null ? pals(this.st) : [], L = this.L; if (P.length > this.pairs.length && L) { const [, , x, y, dx] = P[P.length - 1], { w, h } = this.level;
        this.pop(tr('pals', { n: P.length }), L.cx + (x + (dx ? 1 : 0.5) - w / 2) * L.c, L.cy + (y + (dx ? 0.5 : 1) - h / 2) * L.c - L.c * 0.5, '#ff8fa3', 22); this.sfx('pal'); }
      this.pairs = P;
    }
    this.hooks.onChange?.();
    if (!this.demo) this.checkStuck();
  }
  // 더는 다 담을 수 없는 상태인지 잠깐 뒤에 확인
  checkStuck() {
    clearTimeout(this.stuckT);
    const st = this.st; this.stuck = false;
    if (this.level.endless) return; // 끝이 없는 모드는 main.js 가 판단
    if (st.broken != null || isWin(st) || !this.hist.length) return;
    this.stuckT = setTimeout(() => {
      if (this.st !== st || this.busy) return;
      this.stuck = canWin(st) === false;
      if (this.stuck) this.hooks.onStuck?.();
    }, 60);
  }
  // 풀 수 있던 마지막 상태까지 한꺼번에 되돌리기. 되돌린 수를 돌려준다
  rewind() {
    if (this.busy) return 0;
    let n = 0;
    while (this.hist.length && (this.st.broken != null || canWin(this.st) === false)) { this.popHist(); n++; }
    this.fitPos(); this.sfx('undo'); this.changed();
    return n;
  }
  popHist() {
    const h = this.hist.pop();
    this.st = h.st; this.rot = h.rot; this.px = h.px; this.won = false; this.lidT = 0; this.shards = []; this.squash = {}; this.queue = null; this.lockT = 0;
    this.rows = this.fullRows(this.st);
  }
  get busy() { return !!this.anim; }
  curCells() {
    const it = this.level.items[this.st.next];
    if (!it) return null;
    let c = parseShape(it.s);
    c = rotateCells(rotateCells(rotateCells(rotateCells(c)))); // 정규화
    for (let i = 0; i < this.rot; i++) c = rotateCells(c);
    return c;
  }
  fitPos() { // 현재 회전에서 입구 안 위치 맞추기
    const c = this.curCells();
    if (!c) return;
    const xs = spawnXs(this.level, c);
    if (!xs.length) { this.px = this.level.ex; return; }
    if (this.px == null || !xs.includes(this.px)) this.px = xs[Math.min(xs.length - 1, Math.max(0, (this.px ?? xs[0]) - xs[0]))] ?? xs[0];
  }
  canDrop() { return !!this.pv.ok; }
  rotate() {
    if (this.busy || !this.curCells() || this.st.broken != null) return;
    this.rot = (this.rot + 1) % 4; this.fitPos();
    this.sfx('rot'); this.changed();
  }
  movePiece(d) {
    const c = this.curCells(); if (!c || this.busy) return;
    const xs = spawnXs(this.level, c);
    const i = xs.indexOf(this.px);
    if (i < 0) return;
    const j = Math.max(0, Math.min(xs.length - 1, i + d));
    if (j !== i) { this.px = xs[j]; this.sfx('rot'); this.changed(); }
  }
  doDrop() {
    if (this.won) return;
    if (this.busy) { this.queue = 'D'; return; }
    if (!this.canDrop()) { this.sfx('bad'); this.shake = 0.25; return; }
    const before = this.st.placed.map(p => [p.x, p.y]);
    const c = this.curCells(); const [, ph] = dims(c);
    this.hist.push({ st: clone(this.st), rot: this.rot, px: this.px });
    const r = drop(this.st, this.rot, this.px);
    before.push([this.px, -ph - 0.4]);
    this.sfx('drop'); this.buzz(8); this.dropped = true;
    this.rot = 0; this.px = null; this.fitPos();
    this.play(before, r.steps, [this.st.placed.length - 1]);
  }
  doTilt(dir) {
    if (this.won || this.st.broken != null) return;
    if (this.busy) { this.queue = dir; return; }
    if (this.hooks.canTilt && !this.hooks.canTilt()) { this.sfx('bad'); this.shake = 0.2; return; }
    const before = this.st.placed.map(p => [p.x, p.y]);
    this.hist.push({ st: clone(this.st), rot: this.rot, px: this.px });
    const r = tilt(this.st, dir); this.hooks.onTilt?.();
    this.sfx('tilt'); this.buzz(14);
    this.play(before, r.steps, null);
  }
  undo() {
    if (this.busy || !this.hist.length) return false;
    this.popHist(); this.fitPos();
    this.sfx('undo'); this.changed(); return true;
  }
  restart() { // 실수로 눌러도 되돌리기로 돌아올 수 있게 기록은 남긴다
    if (this.busy) return;
    const h = this.st.broken == null && !this.won && this.st.placed.length ? [...this.hist, { st: this.st, rot: this.rot, px: this.px }] : [];
    this.load(this.level); this.hist = h; this.sfx('undo'); this.hooks.onChange?.();
  }
  // 끝없는 이사: 상자를 닫아 오른쪽으로 보내고(ok) 또는 치우고, 다음 상자를 왼쪽에서 들인다
  swapBox(ok, next) {
    this.won = true; this.queue = null; if (ok) { this.lidT = 0.0001; this.sfx('lid'); this.buzz(18); }
    const st = this.st;
    setTimeout(() => { if (this.st === st) { this.slide = { t0: performance.now(), out: true }; this.sfx('truck'); } }, (ok ? 430 : 60) / this.speed);
    setTimeout(() => { if (this.st !== st) return; next(); this.slide = { t0: performance.now(), out: false }; }, (ok ? 430 + 260 : 320) / this.speed);
  }

  // 힌트: 지금 상태에서 다음 한 수. {k:'D'|'L'|'R'} 또는 null(되돌려야 함)
  hint() {
    if (this.busy || this.won || this.level.endless) return undefined;
    if (this.st.broken != null) return null;
    const sol = solve(this.level, 60000, this.st);
    if (!sol) return null;
    const a = sol.path[0];
    if (a?.k === 'D') { this.rot = a.rot; this.px = a.x; this.changed(); }
    this.pointT = performance.now() + 1800;
    return a;
  }

  // 풀이 보여주기 (테스트·힌트용): 현재 상태에서 풀 수 없으면 처음부터
  async autoSolve() {
    let sol = solve({ ...this.level }, 200000);
    if (!sol) return false;
    this.load(this.level);
    for (const a of sol.path) {
      while (this.busy) await new Promise(r => setTimeout(r, 30));
      if (a.k === 'D') { this.rot = a.rot; this.px = a.x; this.changed(); this.doDrop(); }
      else this.doTilt(a.k === 'L' ? -1 : 1);
      await new Promise(r => setTimeout(r, 30));
    }
    while (this.busy) await new Promise(r => setTimeout(r, 30));
    return true;
  }

  // ---------- 애니메이션 ----------
  play(before, steps, entering) {
    const segs = [];
    let cur = before, ang = 0;
    if (entering) {
      const k = entering[0];
      const to = cur.map(p => p.slice()); to[k] = [this.st.placed[k].x, 0];
      // 시작 위치는 입구 위. 실제 첫 프레임 전에 입구(y=0)까지 내려오기
      if (steps[0]?.frames.length || true) { segs.push({ t: 'move', a: cur, b: to, d: 110 }); cur = to; }
    }
    for (const s of steps) {
      if (s.bump) segs.push({ t: 'bump', b: s.bump, pos: cur, d: 190 });
      const want = s.phase === 'left' ? -Math.PI / 2 : s.phase === 'right' ? Math.PI / 2 : 0;
      if (want !== ang) { segs.push({ t: 'rot', a: ang, b: want, d: 210, pos: cur }); ang = want; }
      s.frames.forEach((f, i) => {
        const nxt = f.map(p => p.slice());
        segs.push({ t: 'move', a: cur, b: nxt, d: Math.max(28, 62 - i * 8), last: i === s.frames.length - 1 });
        cur = nxt;
      });
      if (s.frames.length) segs.push({ t: 'land', pos: cur, d: 0, phase: s.phase, moved: cur.map((p, k) => k).filter(k => { const p0 = s.frames.length > 1 ? s.frames[s.frames.length - 2] : before; return !p0[k] || p0[k][0] !== cur[k][0] || p0[k][1] !== cur[k][1]; }) });
      if (s.unlock) segs.push({ t: 'unlock', pos: cur, d: 260 });
      if (s.broken != null) { segs.push({ t: 'break', k: s.broken, pos: cur, d: 450 }); break; }
    }
    if (ang !== 0 && this.st.broken == null) segs.push({ t: 'rot', a: ang, b: 0, d: 180, pos: cur });
    this.anim = { segs, i: 0, t0: performance.now(), ang: 0, pos: before, final: cur };
  }
  stepAnim(now) {
    const A = this.anim;
    while (A) {
      const s = A.segs[A.i];
      if (!s) { this.anim = null; this.afterAnim(); return; }
      const k = s.d ? Math.min(1, (now - A.t0) * this.speed / s.d) : 1;
      if (s.t === 'rot') { A.ang = s.a + (s.b - s.a) * ease(k); A.pos = s.pos; }
      else if (s.t === 'move') { A.pos = s.a.map((p, j) => { const q = s.b[j] || p; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }); }
      else if (s.t === 'land' && !s.done) { s.done = true; this.sfx(s.phase === 'down' ? 'thud' : 'slide'); A.pos = s.pos; if (s.phase === 'down') for (const k of s.moved) this.squash[k] = now; }
      else if (s.t === 'break' && !s.done) { s.done = true; A.pos = s.pos; this.burst(s.k, s.pos); this.sfx('glass'); this.buzz([70, 40, 90]); this.shake = 0.5; }
      else if (s.t === 'bump' && !s.done) { s.done = true; A.pos = s.pos; A.ang = 0; this.sfx('bump'); this.buzz([25, 30, 45]); this.shake = 0.4; if (this.L) this.pop(tr('bumpPop'), this.L.cx, this.L.cy - this.L.c * 0.4, '#ffd84d', 30); }
      else if (s.t === 'unlock' && !s.done) { s.done = true; A.pos = s.pos; this.lockT = now; this.sfx('unlock'); this.buzz([20, 40, 30]); }
      if (k < 1) return;
      A.i++; A.t0 = now;
    }
  }
  // 멈춘 뒤의 칭찬: 새로 꽉 찬 줄, 양옆과 아래가 딱 맞게 들어간 짐
  praise() {
    if (this.demo || this.st.broken != null) return;
    const L = this.L || this.layout(), now = this.fullRows(this.st), fresh = [...now].filter(y => !this.rows.has(y)), { w, h } = this.level;
    const X = L.cx, Y = y => L.cy + (y + 0.5 - h / 2) * L.c;
    if (fresh.length) {
      this.streak += fresh.length; fresh.forEach((y, i) => { this.flash.push({ y, t0: performance.now() + i * 90 }); });
      this.sfx('row', this.streak); this.buzz(12);
      if (!isWin(this.st)) this.pop(tr('snug') + (this.streak > 1 ? ' ×' + this.streak : ''), X, Y(fresh[0]) - L.c * 0.3, '#fff3c4', 26);
      this.hooks.onRow?.(fresh.length);
    }
    this.rows = now;
    const p = this.st.placed[this.st.placed.length - 1];
    if (p?.in != null && this.dropped && this.st.placed[p.in].t === T.BASKET) this.pop('♥', L.cx + (p.x + 0.5 - w / 2) * L.c, Y(p.y) - L.c * 0.5, '#ff8fa3', 26);
    this.dropped = false;
    const men = this.st.placed.filter(q => q.in != null && this.st.placed[q.in].t === T.SNOW);
    if (men.length > (this.men || 0)) { const q = men[men.length - 1]; this.pop(tr('snowman'), L.cx + (q.x + 0.5 - w / 2) * L.c, Y(q.y) - L.c * 0.6, '#d9ecff', 24); this.sfx('pal'); this.hooks.onSnow?.(); }
    this.men = men.length;
  }
  afterAnim() {
    this.praise();
    this.changed();
    if (this.queue != null && this.st.broken == null && !isWin(this.st)) { const q = this.queue; this.queue = null; q === 'D' ? this.doDrop() : this.doTilt(q); if (this.anim) return; }
    this.queue = null;
    if (this.st.broken != null) { this.hooks.onBreak?.(); return; }
    if (isWin(this.st)) { this.won = true; this.lidT = 0.0001; this.sfx('lid'); this.sfx('win'); this.buzz([20, 60, 20, 60, 40]); this.party(); const st = this.st; setTimeout(() => { if (this.st === st) this.hooks.onWin?.(st.tilts); }, 750 / this.speed); }
  }
  party() { // 꽃가루
    if (this.demo) return;
    const L = this.L || this.layout(), col = ['#ff7a68', '#ffc84a', '#6cc9f5', '#96d45f', '#bb93f2', '#f29bb5'];
    for (let i = 0; i < 70; i++) {
      const s = i % 2 ? 1 : -1;
      this.conf.push({ x: L.cx + s * this.W * 0.3, y: L.cy, vx: -s * (Math.random() * 190 - 40), vy: -260 - Math.random() * 330, r: Math.random() * 6, vr: Math.random() * 10 - 5, w: 5 + Math.random() * 5, c: col[i % 6], life: 2.4 });
    }
  }
  burst(k, pos) {
    const p = this.st.placed[k]; if (!p) return;
    for (const [cx, cy] of p.cells) for (let i = 0; i < 7; i++) {
      this.shards.push({ x: pos[k][0] + cx + 0.5, y: pos[k][1] + cy + 0.5, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 5, r: Math.random() * 6, life: 1 });
    }
  }

  // ---------- 그리기 ----------
  resize() {
    const r = this.cv.getBoundingClientRect();
    const dpr = Math.min(2.5, devicePixelRatio || 1);
    this.W = r.width; this.H = r.height;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  layout() {
    const { w, h } = this.level, m = Math.max(w, h);
    if (this.demo) { // 카드 속 작은 상자
      if (/[LR]/.test(this.level.acts || '') || this.level.items.some(i => i.b)) { // 돌아가는 모서리까지 들어오게
        const c = Math.min(this.W / (m * 1.45), this.H / (m * 1.3 + 0.9));
        return { c, cx: this.W / 2, cy: this.H - m * 0.67 * c };
      }
      const c = Math.min(this.W / (w + 0.6), this.H / (h + 1.9));
      return { c, cx: this.W / 2, cy: this.H - (h + 0.45) * c / 2 };
    }
    const q = 66, top = 3.5; // 남은 짐 줄(px), 상자 위 여유(칸)
    const H = this.H - q;
    const c = Math.floor(Math.min(this.W * 0.86 / (m + 0.6), H / (m + top + 0.6), 74));
    const side = h * c; // 세워 둔 상자 높이
    const free = Math.max(0, H - top * c - m * c - c * 0.5);
    return { c, cx: this.W / 2, cy: q + top * c + free * 0.45 + Math.max(side, m * c) / 2 };
  }
  frame(now) {
    if (!this.level) return;
    if (this.anim) this.stepAnim(now);
    if (this.r0 && this.W !== this.cv.getBoundingClientRect().width) this.resize();
    this.r0 = true;
    if (this.W < 40) return; // 화면이 숨어 있으면 움직임만 진행하고 그리지 않는다
    const g = this.ctx, { w, h, ex, ew, walls = [], locks = [] } = this.level;
    g.clearRect(0, 0, this.W, this.H);
    const L = this.layout(); this.L = L;
    const c = L.c;
    const ang = this.anim ? this.anim.ang : 0;
    const pos = this.anim ? this.anim.pos : this.st.placed.map(p => [p.x, p.y]);
    let sx = 0;
    if (this.shake > 0) { sx = Math.sin(now / 25) * this.shake * 10; this.shake = Math.max(0, this.shake - 0.02); }

    // 기울이는 동안에도 상자의 가장 낮은 곳이 바닥에 닿아 있게
    const wall = c * 0.2, floor = L.cy + h * c / 2 + wall;
    const reach = (p, q) => Math.abs(Math.cos(ang)) * p / 2 + Math.abs(Math.sin(ang)) * q / 2;
    const cy = this.demo ? L.cy : floor - reach(h * c + wall * 2, w * c + wall * 2);
    this.floor = floor;
    const halfW = reach(w * c + wall * 2, h * c + wall * 2);
    if (!this.demo) { // 바닥 그림자
      g.fillStyle = 'rgba(120,70,25,.20)';
      g.beginPath(); g.ellipse(L.cx + c * 0.1, floor, halfW * 1.06, c * 0.13, 0, 0, 7); g.fill();
      this.drawHamster(g, now, L.cx, floor, halfW, c, ang);
    }

    if (this.slide) { // 들어오고 나가는 상자
      const k = Math.min(1, (now - this.slide.t0) * this.speed / (this.slide.out ? 250 : 260)), far = this.W / 2 + halfW + 30;
      sx += this.slide.out ? far * k * k : -far * (1 - k) ** 2;
      if (k >= 1 && !this.slide.out) this.slide = null;
    }
    g.save();
    g.translate(L.cx + sx, cy);
    g.rotate(ang);
    const ox = -w * c / 2, oy = -h * c / 2;
    // 상자 틀과 안쪽
    const line = Math.max(1.5, c * 0.045);
    g.fillStyle = '#e6a656'; g.strokeStyle = '#8a4b1c'; g.lineWidth = line;
    rr(g, ox - wall, oy - c * 0.06, w * c + wall * 2, h * c + wall + c * 0.06, c * 0.16); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,232,180,.55)'; g.fillRect(ox - wall + line, oy + c * 0.05, c * 0.045, h * c); g.fillRect(ox + w * c + line * 0.9, oy + c * 0.05, c * 0.045, h * c);
    g.fillStyle = '#9b5430'; g.fillRect(ox, oy, w * c, h * c);
    g.strokeStyle = 'rgba(82,38,14,.34)'; g.lineWidth = 1;
    for (let i = 1; i < w; i++) { g.beginPath(); g.moveTo(ox + i * c, oy); g.lineTo(ox + i * c, oy + h * c); g.stroke(); }
    for (let i = 1; i < h; i++) { g.beginPath(); g.moveTo(ox, oy + i * c); g.lineTo(ox + w * c, oy + i * c); g.stroke(); }
    g.strokeStyle = '#8a4b1c'; g.lineWidth = line * 0.8; g.strokeRect(ox, oy, w * c, h * c);
    // 칸막이
    for (const s of walls) {
      const x = ox + +s[0] * c, y = oy + +s[1] * c;
      if (!Art.sprite(g, 'wall', x + 1, y + 1, c - 2, c - 2)) { g.fillStyle = '#5a3216'; rr(g, x + 1, y + 1, c - 2, c - 2, c * 0.12); g.fill(); }
    }
    // 자물쇠: 열리면 튀어 오르며 사라진다
    const openK = this.st.opened ? (this.anim && this.anim.segs.some(s => s.t === 'unlock' && !s.done) ? 0 : Math.min(1, (now - this.lockT) / 320)) : 0;
    if (locks.length && openK < 1) for (const s of locks) {
      const n = (c - 2) * (1 + openK * 0.35), x = ox + (+s[0] + 0.5) * c - n / 2, y = oy + (+s[1] + 0.5) * c - n / 2 - openK * c * 0.3;
      g.globalAlpha = 1 - openK;
      if (!Art.sprite(g, 'lock', x, y, n, n)) drawLock(g, x, y, n);
      g.globalAlpha = 1;
    }
    // 새로 꽉 찬 줄이 반짝
    this.flash = this.flash.filter(f => now - f.t0 < 520);
    // 떨어질 자리 미리 보기
    const pv = this.pv, idle = !this.anim && !this.won && this.st.broken == null;
    if (idle && !this.demo && pv.land) drawGhost(g, pv.land.cells, ox + pv.land.x * c, oy + pv.land.y * c, c, !!pv.dropWhy, now);
    // 짐 — 표정: 깨질 위험이 있으면 겁먹음, 기울일 때 책은 버팀, 다 담으면 웃음
    const broke = this.st.broken != null && (!this.anim || this.anim.segs.slice(0, this.anim.i + 1).some(s => s.t === 'break'));
    const man = (p, k) => p.t === T.SNOW && this.st.placed.some((q, j) => q.in === k && inside(q, j)); // 둘이 합쳐진 눈사람
    const drawOne = (p, k) => {
      const q = pos[k] || [p.x, p.y];
      const danger = idle && (pv.dropK === k || pv.L?.k === k || pv.R?.k === k);
      const mood = broke && this.st.broken === k ? 'broken' : broke ? 'shock' : this.won ? 'happy'
        : this.anim && this.anim.ang ? (p.t === T.HEAVY ? 'grit' : 'slide') : danger ? 'scared' : 'idle';
      const [, ph] = dims(p.cells), X = ox + q[0] * c, Y = oy + q[1] * c;
      const e = (now - (this.squash[k] ?? -1e9)) / 220;
      let sy = e < 1 ? 1 - Math.sin(e * Math.PI) * (p.t === T.SOFT ? 0.22 : p.t === T.HEAVY ? 0.05 : 0.11) : 1;
      if (this.won) sy = 1 + Math.sin(now / 110 + k) * 0.035;
      g.save();
      if (sy !== 1) { g.translate(0, Y + ph * c); g.scale(1, sy); g.translate(0, -(Y + ph * c)); }
      const gold = this.level.items[p.i]?.gold;
      if (danger) g.translate(Math.sin(now / 28 + k) * c * 0.018, 0);
      drawPiece(g, man(p, k) ? 'snowman' : p.t, p.cells, X, p.t === T.BALLOON ? Y + Math.sin(now / 420 + p.i) * c * 0.02 : Y, c, mood === 'broken', false, { mood, now, seed: p.i, turn: (q[0] - q[1]) * Math.PI / 2, fix: p.fix });
      if (gold) goldMark(g, p.cells, X, Y, c, now);
      g.restore();
    };
    const inside = (p, k) => { // 바구니에 들어간 짐인가 (움직이는 중이면 바구니와 겹친 뒤부터)
      if (p.in == null) return false; const a = pos[k], b = pos[p.in]; return !a || !b || (Math.abs(a[0] - b[0]) < 0.45 && Math.abs(a[1] - b[1]) < 0.45); };
    this.st.placed.forEach((p, k) => { // 바구니 속 짐을 먼저, 작게
      if (!inside(p, k) || this.st.placed[p.in].t === T.SNOW) return; const q = pos[k] || [p.x, p.y], n = c * 0.62;
      drawPiece(g, p.t, p.cells, ox + (q[0] + 0.5) * c - n / 2, oy + q[1] * c - n * 0.2, n, false, false, { mood: this.won ? 'happy' : 'idle', now, seed: p.i });
    });
    this.st.placed.forEach((p, k) => { if (!inside(p, k)) drawOne(p, k); });
    if (!this.anim) for (const [, , x, y, dx] of this.pairs) heart(g, ox + (x + (dx ? 1 : 0.5)) * c, oy + (y + (dx ? 0.5 : 1)) * c, c * (0.15 + Math.sin(now / 200 + x) * 0.012));
    for (const f of this.flash) { const k = (now - f.t0) / 520; if (k < 0) continue;
      g.fillStyle = `rgba(255,250,215,${0.6 * (1 - k)})`; g.fillRect(ox, oy + f.y * c, w * c, c);
      g.fillStyle = `rgba(255,255,255,${0.75 * (1 - k)})`; const bx = ox + (w * c + c) * k - c; g.save(); g.beginPath(); g.rect(ox, oy + f.y * c, w * c, c); g.clip(); g.fillRect(bx, oy + f.y * c, c * 0.5, c); g.restore();
    }
    // 뚜껑 날개 (입구만 열림)
    const lidH = c * 0.3, lt = this.lidT;
    if (lt > 0) this.lidT = Math.min(1, lt + 0.06);
    const flap = (x, fw) => {
      if (fw < 2) return;
      g.fillStyle = '#efb163'; g.strokeStyle = '#8a4b1c'; g.lineWidth = line;
      rr(g, x, oy - lidH, fw, lidH, c * 0.09); g.fill(); g.stroke();
      const y1 = oy - lidH * 0.16, y2 = oy - lidH * 0.42, n = Math.max(2, Math.round(fw / (c * 0.13))), m = c * 0.08; // 골판지 물결
      g.lineWidth = Math.max(1, c * 0.025); g.beginPath();
      for (let k = 0; k <= n; k++) { const px = x + m + (fw - m * 2) * k / n; k ? g.lineTo(px, k % 2 ? y2 : y1) : g.moveTo(px, y1); }
      g.stroke(); g.beginPath(); g.moveTo(x + m, oy - lidH * 0.52); g.lineTo(x + fw - m, oy - lidH * 0.52); g.stroke();
    };
    if (ex > 0) flap(ox - wall, ex * c + wall);
    if (ex + ew < w) flap(ox + (ex + ew) * c, (w - ex - ew) * c + wall);
    if (lt > 0) { // 닫히는 뚜껑과 테이프
      const k = ease(this.lidT);
      flap(ox + ex * c - (ex ? 0 : wall), (ew * c + (ex ? 0 : wall) + (ex + ew < w ? 0 : wall)) * k);
      g.fillStyle = 'rgba(255,236,190,.95)'; g.fillRect(ox - wall, oy - lidH * 0.98, (w * c + wall * 2) * k, lidH * 0.36);
    } else { // 입구 표시
      g.strokeStyle = 'rgba(224,120,63,.85)'; g.lineWidth = 3; g.setLineDash([6, 5]);
      g.beginPath(); g.moveTo(ox + ex * c + 4, oy - lidH / 2); g.lineTo(ox + (ex + ew) * c - 4, oy - lidH / 2); g.stroke();
      g.setLineDash([]);
    }

    // 깨진 조각
    this.shards = this.shards.filter(s => s.life > 0);
    for (const s of this.shards) {
      s.x += s.vx * 0.016; s.y += s.vy * 0.016; s.vy += 12 * 0.016; s.life -= 0.012;
      g.fillStyle = `rgba(120,220,255,${Math.min(1, s.life * 1.5)})`;
      g.save(); g.translate(ox + s.x * c, oy + s.y * c); g.rotate(s.r + s.life * 6);
      g.beginPath(); g.moveTo(0, -c * 0.12); g.lineTo(c * 0.09, c * 0.08); g.lineTo(-c * 0.08, c * 0.06); g.closePath(); g.fill();
      g.restore();
    }

    // 다음 짐 (상자가 서 있고 멈췄을 때만)
    this.hit = null;
    let label = null;
    if (idle && !this.level.items[this.st.next]?.hide) {
      const cells = this.curCells();
      if (cells) {
        const [, ph] = dims(cells);
        const ok = this.canDrop();
        const y = oy - lidH - ph * c - c * 0.35 + Math.sin(now / 300) * 3;
        g.globalAlpha = ok ? 1 : 0.55;
        const selfBreak = pv.dropWhy && pv.dropK === this.st.placed.length;
        drawPiece(g, this.level.items[this.st.next].t, cells, ox + this.px * c + (selfBreak ? Math.sin(now / 28) * c * 0.02 : 0), y, c, false, false, { mood: selfBreak ? 'scared' : ok ? 'idle' : 'grit', now, seed: this.st.next });
        if (this.level.items[this.st.next].gold) goldMark(g, cells, ox + this.px * c, y, c, now);
        g.globalAlpha = 1;
        const bigShape = cells.length > 1 && rotations(cells).length > 1;
        if (pv.dropWhy) label = [tr('breakHere'), '#d63b41'];
        else if (!ok) label = [pv.turn ? tr('tapTurn') : tr('blocked'), '#a8562a'];
        else if (this.level.teach && bigShape && !this.rot && this.st.next < 2) label = [tr('tapHint'), '#8d7562'];
        if (label) label.push(L.cx + ox + (this.px + dims(cells)[0] / 2) * c, L.cy + y - c * 0.32);
        if (!ok) { // 못 넣음 표시
          g.strokeStyle = '#e5484d'; g.lineWidth = 4;
          const [pw] = dims(cells);
          const mx = ox + (this.px + pw / 2) * c, my = y + ph * c / 2;
          g.beginPath(); g.arc(mx, my, c * 0.32, 0, 7); g.moveTo(mx - c * 0.22, my - c * 0.22); g.lineTo(mx + c * 0.22, my + c * 0.22); g.stroke();
        } else { // 떨어질 자리 화살표
          const [pw] = dims(cells);
          g.fillStyle = '#e0783f';
          const ax = ox + (this.px + pw / 2) * c, ay = oy - lidH - c * 0.22;
          g.beginPath(); g.moveTo(ax - 7, ay - 6); g.lineTo(ax + 7, ay - 6); g.lineTo(ax, ay + 3); g.closePath(); g.fill();
        }
        this.hit = { x: L.cx + ox + this.px * c, y: L.cy + y, w: dims(cells)[0] * c, h: ph * c };
        // 입구에서 좌우로 옮길 수 있으면 작은 화살표
        const xs = spawnXs(this.level, cells);
        if (xs.length > 1) {
          g.fillStyle = 'rgba(110,70,30,.55)';
          const yy = y + ph * c / 2;
          if (this.px > xs[0]) tri(g, ox + this.px * c - c * 0.3, yy, -1, c * 0.16);
          if (this.px < xs[xs.length - 1]) tri(g, ox + (this.px + dims(cells)[0]) * c + c * 0.3, yy, 1, c * 0.16);
        }
      }
    }
    g.restore();

    // 덜컹 표지판: 이 짐을 넣으면 상자가 그쪽으로 기운다
    const bd = idle && this.level.items[this.st.next]?.b;
    if (bd) { const r = Math.min(c * 0.42, 24) * (1 + Math.sin(now / 160) * 0.06), x = L.cx + bd * Math.min(halfW + r * 0.2, this.W / 2 - r * 1.4 - 4); bumpSign(g, x, cy - h * c / 2 - c * 0.75, r, bd); }

    // 떠오르는 말
    this.pops = this.pops.filter(p => now - p.t0 < 950);
    for (const p of this.pops) {
      const k = (now - p.t0) / 950, z = k < 0.15 ? 0.6 + k * 3.4 : 1.11 - Math.min(0.11, (k - 0.15) * 0.8);
      g.save(); g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; g.translate(p.x, p.y - k * 34); g.scale(z, z);
      g.font = `${p.size}px ${FONT[lang()] || FONT.ko}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.strokeStyle = '#6b3f1f'; g.lineWidth = 6; g.strokeText(p.txt, 0, 0); g.fillStyle = p.col; g.fillText(p.txt, 0, 0); g.restore();
    }

    if (label) { // 짐 위 말풍선
      g.font = `15px ${FONT[lang()] || FONT.ko}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = g.measureText(label[0]).width + 22, x = Math.max(tw / 2 + 6, Math.min(this.W - tw / 2 - 6, label[2])), y = label[3] - 8;
      g.fillStyle = '#fffaf0'; rr(g, x - tw / 2, y - 14, tw, 28, 14); g.fill();
      g.strokeStyle = label[1]; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = label[1]; g.fillText(label[0], x, y + 1);
    }

    if (this.conf.length) {
      const dt = Math.min(0.05, (now - (this.confT || now)) / 1000);
      this.conf = this.conf.filter(p => (p.life -= dt) > 0);
      for (const p of this.conf) {
        p.vy += 620 * dt; p.vx *= 1 - dt; if (p.vy > 150) p.vy = 150; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.c;
        g.fillRect(-p.w / 2, -p.w * 0.3 * Math.abs(Math.cos(p.r * 2)), p.w, p.w * 0.6 * Math.abs(Math.cos(p.r * 2)) + 1); g.restore();
      }
    }
    this.confT = now;

    // 남은 짐 전부 (넣는 순서대로 왼쪽부터) — 미리 계획할 수 있게
    if (!this.won && !this.demo) {
      const dark = this.level.dark, q = dark ? [] : this.level.items.slice(this.st.next + 1, this.level.show ? this.st.next + 1 + this.level.show : undefined);
      g.font = `14px ${FONT[lang()] || FONT.ko}`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(62,47,37,.65)';
      g.fillText(dark ? `${tr('next')}  ? ? ?` : q.length ? tr('next') : tr('lastItem'), 14, 32);
      const sh = q.map(it => { const cells = parseShape(it.s); return [it.t, cells, ...dims(cells), it.gold, it.b]; });
      const cols = sh.reduce((a, b) => a + b[2] + (b[5] ? 1.1 : 0), 0), gap = 9;
      const qc = Math.min(17, (this.W - 36 - Math.max(50, 24 + g.measureText(tr('next')).width) - gap * sh.length) / Math.max(1, cols));
      let qx = Math.max(50, 24 + g.measureText(tr('next')).width);
      sh.forEach(([t, cells, pw, ph, gold, b], i) => {
        g.globalAlpha = i === 0 ? 1 : 0.8;
        drawPiece(g, t, cells, qx, 32 - ph * qc / 2, qc, false, true); if (gold) goldMark(g, cells, qx, 32 - ph * qc / 2, qc, now);
        qx += pw * qc + gap; if (b) { bumpSign(g, qx + qc * 0.35, 32, qc * 0.62, b); qx += qc * 1.1; }
      });
      g.globalAlpha = 1;
    }
  }

  // 햄스터 일꾼: 기우는 쪽 반대편에서 밀고, 상황에 따라 표정이 바뀐다
  drawHamster(g, now, cx, floor, halfW, c, ang) {
    const seg = this.anim?.segs[this.anim.i], tilting = this.anim && this.anim.segs.some(s => s.t === 'rot');
    if (tilting) { const r = this.anim.segs.find(s => s.t === 'rot'); if (!this.anim.segs.some(s => s.t === 'bump')) this.hamSide = r.b < 0 ? 1 : -1; } // 왼쪽으로 기울이려면 오른쪽에서 민다
    const side = this.hamSide ?? (this.hamSide = 1);
    const rest = (this.W - (this.level.w * c + c * 0.4)) / 2; // 상자가 서 있을 때 옆 자리
    const hw = Math.max(46, Math.min(rest + 2, c * 1.75, 120));
    const jolt = this.anim && this.anim.segs.some(s => s.t === 'bump'), push = tilting && !jolt && (ang !== 0 || seg?.t === 'rot');
    const want = side * (halfW + hw * (push ? 0.47 : 0.5));
    if (this.hamX == null || this.hamLv !== this.level) { this.hamX = want; this.hamLv = this.level; }
    this.hamX += (want - this.hamX) * 0.35;
    const run = Math.abs(want - this.hamX) > hw * 0.6;
    const broke = this.st.broken != null && !this.anim;
    const pose = broke || jolt ? 'surprised' : this.won ? 'cheer' : run || push ? (Math.floor(now / 150) % 2 ? 'push_a' : 'push_b')
      : now < (this.pointT || 0) ? 'point' : this.stuck ? 'stuck' : !this.anim && this.pv.dropWhy ? 'surprised'
      : now % 4300 < 140 ? 'idle_blink' : 'idle';
    const hop = this.won ? Math.abs(Math.sin(now / 170)) * hw * 0.22 : run ? Math.abs(Math.sin(now / 70)) * 5 : jolt ? Math.abs(Math.sin(now / 60)) * 9 : 0;
    g.fillStyle = 'rgba(120,70,25,.18)'; g.beginPath(); g.ellipse(cx + this.hamX, floor, hw * 0.42, hw * 0.07, 0, 0, 7); g.fill();
    Art.hamster(g, pose, cx + this.hamX, floor + 2 - hop, hw, side < 0);
  }

  // ---------- 입력 ----------
  bindInput() {
    let down = null;
    const at = e => { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const nearPiece = (x, y) => { const hb = this.hit, c = this.L?.c || 40; return hb && y > hb.y - c * 0.6 && y < hb.y + hb.h + c * 0.3 && x > hb.x - c * 1.2 && x < hb.x + hb.w + c * 1.2; };
    this.cv.addEventListener('pointerdown', e => {
      Sound.unlock();
      const [x, y] = at(e);
      down = { x, y, moved: 0, piece: nearPiece(x, y) };
      try { this.cv.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    });
    this.cv.addEventListener('pointermove', e => {
      if (!down || this.busy || down.done) return;
      const [x, y] = at(e), c = this.L?.c || 40, dx = x - down.x, dy = y - down.y;
      if (dy > 46 && dy > Math.abs(dx) * 1.4) { down.done = down.moved = 1; this.doDrop(); } // 아래로 쓸기 = 넣기
      else if (down.piece) { if (Math.abs(dx) > c * 0.8) { this.movePiece(Math.sign(dx)); down.x = x; down.y = y; down.moved = 1; } } // 짐을 잡고 옆으로 = 옮기기
      else if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) { down.done = down.moved = 1; this.doTilt(Math.sign(dx)); } // 상자를 옆으로 쓸기 = 기울이기
    });
    this.cv.addEventListener('pointercancel', () => { down = null; });
    this.cv.addEventListener('pointerup', e => {
      if (!down) return;
      const [x, y] = at(e), d = down; down = null;
      if (d.moved || this.busy || !nearPiece(x, y)) return;
      const hb = this.hit, c = this.L?.c || 40;
      // 짐을 톡 → 돌리기. 짐 양옆 화살표 → 옮기기
      if (x < hb.x - c * 0.1) this.movePiece(-1);
      else if (x > hb.x + hb.w + c * 0.1) this.movePiece(1);
      else this.rotate();
    });
    addEventListener('keydown', e => {
      if (!this.level || !this.cv.offsetParent || document.querySelector('#layer:not(.off)')) return;
      if (e.key === 'ArrowLeft') this.doTilt(-1);
      else if (e.key === 'ArrowRight') this.doTilt(1);
      else if (e.key === 'ArrowDown' || e.key === ' ') this.doDrop();
      else if (e.key === 'ArrowUp') this.rotate();
      else if (e.key === 'a') this.movePiece(-1);
      else if (e.key === 'd') this.movePiece(1);
      else if (e.key === 'z') this.undo();
      else return;
      e.preventDefault();
    });
  }
}

// ---------- 그리기 도우미 ----------
function goldMark(g, cells, x, y, c, now) { // 황금 짐: 별 딱지와 반짝임
  const p = cells.reduce((a, b) => b[1] < a[1] || (b[1] === a[1] && b[0] > a[0]) ? b : a), X = x + (p[0] + 0.8) * c, Y = y + (p[1] + 0.2) * c, r = c * (0.2 + Math.sin(now / 240) * 0.015);
  g.save(); g.translate(X, Y); g.rotate(Math.sin(now / 500) * 0.15); g.beginPath();
  for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.52 : r, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#8a4b00'; g.lineWidth = Math.max(1.5, c * 0.06); g.stroke(); g.fillStyle = '#ffdf3d'; g.fill(); g.restore();
}
export function bumpSign(g, x, y, r, dir) { // 노란 표지판: 기우는 쪽 화살표
  g.save(); g.translate(x, y); g.rotate(Math.PI / 4); const q = r * 0.82; rr(g, -q, -q, q * 2, q * 2, r * 0.3);
  g.fillStyle = '#ffd34f'; g.fill(); g.strokeStyle = '#6b3f1f'; g.lineWidth = Math.max(1.4, r * 0.13); g.stroke(); g.rotate(-Math.PI / 4); g.scale(dir < 0 ? -1 : 1, 1);
  g.lineWidth = Math.max(1.6, r * 0.2); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-r * 0.55, r * 0.22); g.lineTo(-r * 0.25, -r * 0.18); g.lineTo(0, r * 0.18); g.lineTo(r * 0.5, -r * 0.1); g.moveTo(r * 0.2, -r * 0.32); g.lineTo(r * 0.55, -r * 0.12); g.lineTo(r * 0.36, r * 0.24); g.stroke(); g.restore();
}
function drawLock(g, x, y, n) {
  g.fillStyle = '#7a4a86'; rr(g, x, y, n, n, n * 0.16); g.fill(); g.fillStyle = '#a878b8'; rr(g, x + n * .07, y + n * .07, n * .86, n * .86, n * .12); g.fill();
  g.fillStyle = '#ffd34f'; g.beginPath(); g.arc(x + n / 2, y + n * .43, n * .12, 0, 7); g.rect(x + n * .45, y + n * .45, n * .1, n * .25); g.fill();
}
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function tri(g, x, y, d, s) { g.beginPath(); g.moveTo(x + d * s, y); g.lineTo(x - d * s * 0.6, y - s); g.lineTo(x - d * s * 0.6, y + s); g.closePath(); g.fill(); }

function drawGhost(g, cells, x0, y0, c, bad, now) {
  g.save();
  g.globalAlpha = 0.55 + Math.sin(now / 260) * 0.15;
  g.fillStyle = bad ? 'rgba(255,74,64,.75)' : 'rgba(255,248,225,.42)';
  g.strokeStyle = bad ? '#ffd9cf' : '#fff6dc'; g.lineWidth = Math.max(2, c * 0.05); g.setLineDash([c * 0.14, c * 0.1]);
  const has = (x, y) => cells.some(p => p[0] === x && p[1] === y);
  for (const [cx, cy] of cells) g.fillRect(x0 + cx * c, y0 + cy * c, c, c);
  g.beginPath();
  for (const [cx, cy] of cells) {
    const x = x0 + cx * c, y = y0 + cy * c;
    if (!has(cx, cy - 1)) { g.moveTo(x, y); g.lineTo(x + c, y); }
    if (!has(cx, cy + 1)) { g.moveTo(x, y + c); g.lineTo(x + c, y + c); }
    if (!has(cx - 1, cy)) { g.moveTo(x, y); g.lineTo(x, y + c); }
    if (!has(cx + 1, cy)) { g.moveTo(x + c, y); g.lineTo(x + c, y + c); }
  }
  g.stroke(); g.restore();
}

// 얼굴 자리: 네모난 짐은 한가운데, 꺾인 짐은 가운데에 가장 가까운 칸
function faceAt(cells) {
  const [w, h] = dims(cells);
  const mx = cells.reduce((a, p) => a + p[0] + 0.5, 0) / cells.length, my = cells.reduce((a, p) => a + p[1] + 0.5, 0) / cells.length;
  if (w * h === cells.length) return [mx, my];
  const d = p => (p[0] + 0.5 - mx) ** 2 + (p[1] + 0.5 - my) ** 2;
  const b = cells.reduce((a, p) => d(p) < d(a) ? p : a);
  return [b[0] + 0.5, b[1] + 0.5];
}
function drawFace(g, t, x, y, c, { mood = 'idle', now = 1000, seed = 0 } = {}) {
  const ink = t === 'heavy' ? '#fff3d6' : t === 'glass' ? '#1f5568' : t === 'soft' ? '#8a2f50' : '#5b3517';
  g.save(); g.translate(x, y);
  g.fillStyle = ink; g.strokeStyle = ink; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = Math.max(1.5, c * 0.05);
  const ex = c * 0.16, line = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const smile = (w, k) => { g.beginPath(); g.moveTo(-w, c * 0.09); g.quadraticCurveTo(0, c * (0.09 + k), w, c * 0.09); g.stroke(); };
  const dot = (r) => { for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * ex, -c * 0.03, r * 0.85, r, 0, 0, 7); g.fill(); g.save(); g.fillStyle = t === 'heavy' ? '#4f6aa8' : '#fff'; g.beginPath(); g.arc(s * ex + r * 0.28, -c * 0.03 - r * 0.35, r * 0.32, 0, 7); g.fill(); g.restore(); } };
  const arcs = (up) => { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * ex, -c * 0.02 + (up ? 0 : -c * 0.04), c * 0.065, up ? Math.PI : 0, up ? 0 : Math.PI); g.stroke(); } };
  const blush = () => { g.save(); g.fillStyle = t === 'heavy' ? 'rgba(255,170,150,.45)' : 'rgba(240,95,105,.35)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * c * 0.29, c * 0.08, c * 0.065, c * 0.04, 0, 0, 7); g.fill(); } g.restore(); };
  if (mood === 'broken') { for (const s of [-1, 1]) { const q = c * 0.055; line(s * ex - q, -c * 0.03 - q, s * ex + q, -c * 0.03 + q); line(s * ex + q, -c * 0.03 - q, s * ex - q, -c * 0.03 + q); } smile(c * 0.08, -0.08); }
  else if (mood === 'scared' || mood === 'shock') {
    dot(c * 0.085); line(-ex - c * 0.06, -c * 0.15, -ex + c * 0.05, -c * 0.2); line(ex + c * 0.06, -c * 0.15, ex - c * 0.05, -c * 0.2);
    g.beginPath(); g.ellipse(0, c * 0.15, c * 0.05, c * 0.065, 0, 0, 7); g.fill();
    if (mood === 'scared') { g.fillStyle = '#4db4e6'; g.beginPath(); g.ellipse(c * 0.32, -c * 0.14, c * 0.04, c * 0.065, 0.3, 0, 7); g.fill(); }
  }
  else if (mood === 'grit') { line(-ex - c * 0.05, -c * 0.08, -ex + c * 0.05, -c * 0.02, -ex - c * 0.05, c * 0.04); line(ex + c * 0.05, -c * 0.08, ex - c * 0.05, -c * 0.02, ex + c * 0.05, c * 0.04); line(-c * 0.09, c * 0.14, -c * 0.03, c * 0.11, c * 0.03, c * 0.14, c * 0.09, c * 0.11); }
  else if (mood === 'slide') { dot(c * 0.07); g.beginPath(); g.ellipse(0, c * 0.13, c * 0.06, c * 0.05, 0, 0, 7); g.fill(); blush(); }
  else if (mood === 'happy') { arcs(true); g.beginPath(); g.moveTo(-c * 0.09, c * 0.08); g.quadraticCurveTo(0, c * 0.26, c * 0.09, c * 0.08); g.closePath(); g.fill(); blush(); }
  else if (t === 'soft') { arcs(false); smile(c * 0.06, 0.07); blush(); } // 쿠션은 늘 졸린 듯 폭신
  else {
    const blink = (now + seed * 1370) % 3900 < 130;
    if (blink) { for (const s of [-1, 1]) line(s * ex - c * 0.05, -c * 0.02, s * ex + c * 0.05, -c * 0.02); } else dot(c * (t === 'glass' ? 0.085 : 0.068));
    if (t === 'heavy') { line(-ex - c * 0.07, -c * 0.15, -ex + c * 0.06, -c * 0.12); line(ex + c * 0.07, -c * 0.15, ex - c * 0.06, -c * 0.12); line(-c * 0.06, c * 0.12, c * 0.06, c * 0.12); }
    else { smile(c * (t === 'glass' ? 0.04 : 0.07), 0.07); blush(); }
  }
  g.restore();
}

function heart(g, x, y, r) { // 단짝 표시
  g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, r * 0.9); g.bezierCurveTo(-r * 1.7, -r * 0.2, -r * 0.8, -r * 1.3, 0, -r * 0.45); g.bezierCurveTo(r * 0.8, -r * 1.3, r * 1.7, -r * 0.2, 0, r * 0.9); g.closePath();
  g.lineJoin = 'round'; g.strokeStyle = '#8f2340'; g.lineWidth = r * 0.42; g.stroke(); g.fillStyle = '#ff7f98'; g.fill(); g.restore();
}
function bow(g, cells, x0, y0, c, col) { // 아주 친해진 짐이 다는 리본
  const p = cells.reduce((a, b) => b[1] < a[1] || (b[1] === a[1] && b[0] < a[0]) ? b : a), r = c * 0.15;
  g.save(); g.translate(x0 + (p[0] + 0.23) * c, y0 + (p[1] + 0.15) * c); g.rotate(-0.3); g.lineJoin = 'round'; g.strokeStyle = '#6b2a20'; g.lineWidth = Math.max(1.2, c * 0.035); g.fillStyle = col;
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * r * 0.8, -r * 1.3, s * r * 1.5, -r * 0.7); g.quadraticCurveTo(s * r * 1.8, 0, s * r * 1.5, r * 0.7); g.quadraticCurveTo(s * r * 0.8, r * 1.1, 0, 0); g.closePath(); g.fill(); g.stroke(); }
  g.beginPath(); g.ellipse(0, 0, r * 0.38, r * 0.45, 0, 0, 7); g.fill(); g.stroke(); g.restore();
}
export function drawPiece(g, t, cells, x0, y0, c, broken, mini, face) {
  piece_(g, t, cells, x0, y0, c, broken, mini, face); const col = !mini && Art.charm.get(t); if (col) bow(g, cells, x0, y0, c, col);
}
function piece_(g, t, cells, x0, y0, c, broken, mini, face) {
  const has0 = (x, y) => cells.some(p => p[0] === x && p[1] === y);
  if (t === 'balloon') knot(g, cells, has0, x0, y0, c); // 몸통 뒤에
  if (t === 'sticky' && face?.fix) drips(g, cells, has0, x0, y0, c);
  if (Art.body(g, t, cells, x0, y0, c, t === 'ball' ? (face?.turn || 0) * 2 : 0)) { // 공은 한 칸에 반 바퀴 → 멈추면 늘 줄무늬가 가로
    if (mini) return;
    if (broken) cracks(g, cells, x0, y0, c);
    const [ax, ay] = faceAt(cells);
    Art.face(g, t, x0 + ax * c, y0 + ay * c, c, broken ? { mood: 'broken' } : face);
    return;
  }
  const col = COL[t] || COL.box;
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const has = (x, y) => set.has(x + ',' + y);
  if (t === 'ball') { drawBall(g, x0 + c / 2, y0 + c / 2, c * 0.475, face?.turn || 0); if (!mini) face_(g, t, cells, x0, y0, c, face); return; }
  const isNew = t === 'balloon' || t === 'sticky';
  const pad = Math.max(isNew ? 1 : 1.5, c * (isNew ? 0.03 : 0.06));
  // 몸통: 칸마다, 이웃과 붙은 쪽은 여백 없이
  const body = (inset, color) => {
    g.fillStyle = color;
    for (const [cx, cy] of cells) {
      const l = has(cx - 1, cy) ? 0 : inset, r = has(cx + 1, cy) ? 0 : inset;
      const tp = has(cx, cy - 1) ? 0 : inset, b = has(cx, cy + 1) ? 0 : inset;
      const rad = c * (col.rad || 0.16);
      const x = x0 + cx * c + l, y = y0 + cy * c + tp, w = c - l - r, h = c - tp - b;
      g.beginPath();
      // 바깥 모서리만 둥글게
      const tl = !l || !tp ? 0 : rad, trr = !r || !tp ? 0 : rad, br = !r || !b ? 0 : rad, bl = !l || !b ? 0 : rad;
      g.moveTo(x + tl, y); g.lineTo(x + w - trr, y); trr ? g.arcTo(x + w, y, x + w, y + trr, trr) : g.lineTo(x + w, y);
      g.lineTo(x + w, y + h - br); br ? g.arcTo(x + w, y + h, x + w - br, y + h, br) : g.lineTo(x + w, y + h);
      g.lineTo(x + bl, y + h); bl ? g.arcTo(x, y + h, x, y + h - bl, bl) : g.lineTo(x, y + h);
      g.lineTo(x, y + tl); tl ? g.arcTo(x, y, x + tl, y, tl) : g.lineTo(x, y);
      g.closePath(); g.fill();
    }
  };
  body(pad, col.d);
  body(pad + Math.max(1.5, c * 0.07), col.f);
  if (isNew) { newLook(g, t, cells, has, x0, y0, c, col, face); if (!mini) face_(g, t, cells, x0, y0, c, face); return; }
  if (mini) return;
  // 무늬
  for (const [cx, cy] of cells) {
    const x = x0 + cx * c, y = y0 + cy * c;
    if (t === 'box') { // 윗면 테이프
      if (!has(cx, cy - 1)) { g.fillStyle = 'rgba(255,240,205,.75)'; g.fillRect(x + c * 0.4, y + c * 0.13, c * 0.2, c * 0.13); }
    } else if (t === 'heavy') { // 책등 띠
      g.fillStyle = 'rgba(255,214,120,.85)';
      if (!has(cx, cy - 1)) g.fillRect(x + (has(cx - 1, cy) ? 0 : c * 0.13), y + c * 0.18, c - (has(cx - 1, cy) ? 0 : c * 0.13) - (has(cx + 1, cy) ? 0 : c * 0.13), c * 0.06);
      if (!has(cx, cy + 1)) { g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + (has(cx - 1, cy) ? 0 : c * 0.13), y + c * 0.79, c - (has(cx - 1, cy) ? 0 : c * 0.13) - (has(cx + 1, cy) ? 0 : c * 0.13), c * 0.06); }
    } else if (t === 'glass') { // 반짝
      if (!has(cx, cy - 1) && !has(cx - 1, cy)) { g.strokeStyle = col.l; g.lineWidth = Math.max(1.5, c * 0.06); g.lineCap = 'round'; g.beginPath(); g.moveTo(x + c * 0.2, y + c * 0.36); g.lineTo(x + c * 0.36, y + c * 0.2); g.stroke(); }
    } else if (t === 'soft') { // 바느질 선
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = Math.max(1, c * 0.035); g.setLineDash([c * 0.08, c * 0.07]);
      g.beginPath();
      if (!has(cx, cy - 1)) { g.moveTo(x + c * 0.2, y + c * 0.2); g.lineTo(x + c * 0.8, y + c * 0.2); }
      if (!has(cx, cy + 1)) { g.moveTo(x + c * 0.2, y + c * 0.8); g.lineTo(x + c * 0.8, y + c * 0.8); }
      g.stroke(); g.setLineDash([]);
    }
  }
  const [fx, fy] = faceAt(cells);
  drawFace(g, t, x0 + fx * c, y0 + fy * c, c, broken ? { mood: 'broken' } : face);
  if (broken) {
    g.strokeStyle = 'rgba(40,40,60,.8)'; g.lineWidth = 2;
    for (const [cx, cy] of cells) {
      const x = x0 + cx * c, y = y0 + cy * c;
      g.beginPath(); g.moveTo(x + c * 0.15, y + c * 0.2); g.lineTo(x + c * 0.45, y + c * 0.5); g.lineTo(x + c * 0.3, y + c * 0.85);
      g.moveTo(x + c * 0.45, y + c * 0.5); g.lineTo(x + c * 0.85, y + c * 0.4); g.stroke();
    }
  }
}
function cracks(g, cells, x0, y0, c) {
  for (const [col, lw] of [['rgba(20,90,120,.75)', c * 0.07], ['#fff', c * 0.035]]) {
    g.strokeStyle = col; g.lineWidth = Math.max(1, lw); g.lineJoin = 'round';
    for (const [cx, cy] of cells) {
      const x = x0 + cx * c, y = y0 + cy * c;
      g.beginPath(); g.moveTo(x + c * 0.1, y + c * 0.16); g.lineTo(x + c * 0.4, y + c * 0.3); g.lineTo(x + c * 0.3, y + c * 0.62); g.lineTo(x + c * 0.5, y + c * 0.92);
      g.moveTo(x + c * 0.4, y + c * 0.3); g.lineTo(x + c * 0.72, y + c * 0.2); g.lineTo(x + c * 0.92, y + c * 0.36); g.stroke();
    }
  }
}
function face_(g, t, cells, x0, y0, c, face) {
  const [ax, ay] = faceAt(cells), x = x0 + ax * c, y = y0 + ay * c;
  if (!Art.face(g, t, x, y, c, face)) drawFace(g, t === 'sticky' ? 'soft' : 'box', x, y, c, face);
}
function drawBall(g, x, y, r, a) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#fff4e2'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.save(); g.rotate(a); g.clip(); g.fillStyle = '#ff7a68'; // 비치볼 무늬
  for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 1.05, i * 2.094, i * 2.094 + 1.047); g.closePath(); g.fill(); }
  g.restore();
  g.fillStyle = 'rgba(255,244,226,.86)'; g.beginPath(); g.ellipse(0, r * 0.08, r * 0.8, r * 0.58, 0, 0, 7); g.fill(); // 얼굴 자리
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(-r * 0.45, -r * 0.62, r * 0.2, r * 0.11, -0.6, 0, 7); g.fill();
  g.strokeStyle = '#a8372a'; g.lineWidth = Math.max(1.5, r * 0.13); g.beginPath(); g.arc(0, 0, r * 0.94, 0, 7); g.stroke();
  g.restore();
}
function newLook(g, t, cells, has, x0, y0, c, col, face) {
  const tl = cells.reduce((a, p) => p[1] < a[1] || (p[1] === a[1] && p[0] < a[0]) ? p : a);
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.beginPath(); g.ellipse(x0 + (tl[0] + 0.27) * c, y0 + (tl[1] + 0.24) * c, c * 0.1, c * 0.055, -0.7, 0, 7); g.fill();
  g.beginPath(); g.arc(x0 + (tl[0] + 0.17) * c, y0 + (tl[1] + 0.38) * c, c * 0.028, 0, 7); g.fill();
  if (t === 'sticky') { // 젤리 거품
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (const [cx, cy] of cells) { g.beginPath(); g.arc(x0 + (cx + 0.8) * c, y0 + (cy + 0.74) * c, c * 0.05, 0, 7); g.arc(x0 + (cx + 0.2) * c, y0 + (cy + 0.82) * c, c * 0.032, 0, 7); g.fill(); }
  }
}
// 풍선 매듭과 끈: 짐이 돌아가도 늘 아래쪽
function knot(g, cells, has, x0, y0, c) {
  const low = cells.filter(p => !has(p[0], p[1] + 1)).reduce((a, p) => p[1] > a[1] ? p : a), x = x0 + (low[0] + 0.5) * c, y = y0 + (low[1] + 0.99) * c;
  g.strokeStyle = '#8a6a4a'; g.lineWidth = Math.max(1, c * 0.03); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + c * 0.1, y + c * 0.1, x, y + c * 0.2); g.stroke();
  g.fillStyle = '#5b0c96'; g.beginPath(); g.moveTo(x, y - c * 0.07); g.lineTo(x + c * 0.1, y + c * 0.06); g.lineTo(x - c * 0.1, y + c * 0.06); g.closePath(); g.fill();
}
// 붙은 젤리가 벽과 옆 짐에 남기는 자국
function drips(g, cells, has, x0, y0, c) {
  g.fillStyle = '#4f9d0a';
  const o = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
  for (const [cx, cy] of cells) { const X = x0 + cx * c, Y = y0 + cy * c;
    if (!has(cx, cy + 1)) for (const k of [0.25, 0.55, 0.8]) o(X + k * c, Y + c * 0.97, c * 0.1, c * 0.06);
    if (!has(cx - 1, cy)) for (const k of [0.35, 0.7]) o(X + c * 0.03, Y + k * c, c * 0.06, c * 0.1);
    if (!has(cx + 1, cy)) for (const k of [0.35, 0.7]) o(X + c * 0.97, Y + k * c, c * 0.06, c * 0.1); }
}
