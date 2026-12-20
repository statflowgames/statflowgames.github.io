// 캔버스 판: 상자 그리기, 애니메이션, 입력.
import { T, initState, clone, drop, tilt, isWin, parseShape, rotateCells, spawnXs, dims, solve } from './core.js?v=1220221543';
import { Sound } from './audio.js?v=1220221543';

const COL = {
  box: { f: '#d9a46a', d: '#b07c45', l: '#efc794' },
  heavy: { f: '#4f6aa8', d: '#33497e', l: '#7690cc' },
  glass: { f: 'rgba(170,225,240,.78)', d: '#5aa9c2', l: 'rgba(255,255,255,.9)' },
  soft: { f: '#f29bb5', d: '#cc6d8c', l: '#ffc8d8' },
};
const ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

export class Game {
  constructor(cv, hooks) {
    this.cv = cv; this.ctx = cv.getContext('2d');
    this.hooks = hooks; // {onChange, onWin, onBreak}
    this.anim = null; this.shake = 0; this.shards = [];
    this.lidT = 0;
    this.speed = 1; // 테스트용 배속
    this.resize();
    addEventListener('resize', () => this.resize());
    this.bindInput();
    // requestAnimationFrame 이 멈추는 환경(숨은 탭 등)에서도 애니메이션이 끝나도록 타이머로 보조
    this.lastF = 0;
    const loop = (t) => { this.lastF = performance.now(); this.frame(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    setInterval(() => { const n = performance.now(); if (n - this.lastF > 120) { this.lastF = n; this.frame(n); } }, 50);
  }

  // ---------- 상태 ----------
  load(level) {
    this.level = level;
    this.st = initState(level);
    this.hist = [];
    this.rot = 0; this.px = null;
    this.anim = null; this.shards = []; this.lidT = 0; this.won = false;
    this.disp = [];
    this.fitPos();
    this.hooks.onChange?.();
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
  canDrop() {
    const c = this.curCells();
    if (!c || this.st.broken != null) return false;
    if (!spawnXs(this.level, c).includes(this.px)) return false;
    const s2 = clone(this.st);
    return drop(s2, this.rot, this.px).ok;
  }
  rotate() {
    if (this.busy || !this.curCells() || this.st.broken != null) return;
    this.rot = (this.rot + 1) % 4; this.fitPos();
    Sound.play('rot'); this.hooks.onChange?.();
  }
  movePiece(d) {
    const c = this.curCells(); if (!c || this.busy) return;
    const xs = spawnXs(this.level, c);
    const i = xs.indexOf(this.px);
    if (i < 0) return;
    const j = Math.max(0, Math.min(xs.length - 1, i + d));
    if (j !== i) { this.px = xs[j]; Sound.play('rot'); this.hooks.onChange?.(); }
  }
  doDrop() {
    if (this.busy || this.won) return;
    if (!this.canDrop()) { Sound.play('bad'); this.shake = 0.25; return; }
    const before = this.st.placed.map(p => [p.x, p.y]);
    const c = this.curCells(); const [, ph] = dims(c);
    this.hist.push({ st: clone(this.st), rot: this.rot, px: this.px });
    const r = drop(this.st, this.rot, this.px);
    before.push([this.px, -ph - 0.4]);
    Sound.play('drop');
    this.rot = 0; this.px = null; this.fitPos();
    this.play(before, r.steps, [this.st.placed.length - 1]);
  }
  doTilt(dir) {
    if (this.busy || this.won || this.st.broken != null) return;
    const before = this.st.placed.map(p => [p.x, p.y]);
    this.hist.push({ st: clone(this.st), rot: this.rot, px: this.px });
    const r = tilt(this.st, dir);
    Sound.play('tilt');
    this.play(before, r.steps, null);
  }
  undo() {
    if (this.busy || !this.hist.length) return;
    const h = this.hist.pop();
    this.st = h.st; this.rot = h.rot; this.px = h.px; this.won = false; this.lidT = 0;
    this.shards = []; this.fitPos();
    Sound.play('undo'); this.hooks.onChange?.();
  }
  restart() { if (!this.busy) { this.load(this.level); Sound.play('undo'); } }

  // 힌트: 지금 상태에서 다음 한 수. {k:'D'|'L'|'R'} 또는 null(되돌려야 함)
  hint() {
    if (this.busy || this.won) return undefined;
    if (this.st.broken != null) return null;
    const sol = solve(this.level, 150000, this.st);
    if (!sol) return null;
    const a = sol.path[0];
    if (a?.k === 'D') { this.rot = a.rot; this.px = a.x; this.hooks.onChange?.(); }
    return a;
  }

  // 풀이 보여주기 (테스트·힌트용): 현재 상태에서 풀 수 없으면 처음부터
  async autoSolve() {
    let sol = solve({ ...this.level }, 200000);
    if (!sol) return false;
    this.load(this.level);
    for (const a of sol.path) {
      while (this.busy) await new Promise(r => setTimeout(r, 30));
      if (a.k === 'D') { this.rot = a.rot; this.px = a.x; this.doDrop(); }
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
      if (steps[0]?.frames.length || true) { segs.push({ t: 'move', a: cur, b: to, d: 140 }); cur = to; }
    }
    for (const s of steps) {
      const want = s.phase === 'left' ? -Math.PI / 2 : s.phase === 'right' ? Math.PI / 2 : 0;
      if (want !== ang) { segs.push({ t: 'rot', a: ang, b: want, d: 260, pos: cur }); ang = want; }
      s.frames.forEach((f, i) => {
        const nxt = f.map(p => p.slice());
        segs.push({ t: 'move', a: cur, b: nxt, d: Math.max(34, 70 - i * 8), last: i === s.frames.length - 1 });
        cur = nxt;
      });
      if (s.frames.length) segs.push({ t: 'land', pos: cur, d: 0, phase: s.phase });
      if (s.broken != null) { segs.push({ t: 'break', k: s.broken, pos: cur, d: 450 }); break; }
    }
    if (ang !== 0 && this.st.broken == null) segs.push({ t: 'rot', a: ang, b: 0, d: 220, pos: cur });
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
      else if (s.t === 'land' && !s.done) { s.done = true; Sound.play(s.phase === 'down' ? 'thud' : 'slide'); A.pos = s.pos; }
      else if (s.t === 'break' && !s.done) { s.done = true; A.pos = s.pos; this.burst(s.k, s.pos); Sound.play('glass'); this.shake = 0.5; }
      if (k < 1) return;
      A.i++; A.t0 = now;
    }
  }
  afterAnim() {
    this.hooks.onChange?.();
    if (this.st.broken != null) { this.hooks.onBreak?.(); return; }
    if (isWin(this.st)) { this.won = true; this.lidT = 0.0001; Sound.play('lid'); Sound.play('win'); setTimeout(() => this.hooks.onWin?.(this.st.tilts), 750 / this.speed); }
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
    const { w, h } = this.level;
    const top = 3.4; // 상자 위 여유(칸)
    const m = Math.max(w, h);
    // 돌려도 같은 크기: 정사각 m×m 영역 + 위 여유
    const c = Math.floor(Math.min(this.W * 0.86 / (m + 0.6), this.H / (m + top + 1.0)));
    const cx = this.W / 2;
    const cy = top * c + (this.H - top * c) / 2;
    return { c, cx, cy };
  }
  frame(now) {
    if (!this.level) return;
    if (this.anim) this.stepAnim(now);
    if (this.r0 && this.W !== this.cv.getBoundingClientRect().width) this.resize();
    this.r0 = true;
    const g = this.ctx, { w, h, ex, ew, walls = [] } = this.level;
    g.clearRect(0, 0, this.W, this.H);
    const L = this.layout(); this.L = L;
    const c = L.c;
    const ang = this.anim ? this.anim.ang : 0;
    const pos = this.anim ? this.anim.pos : this.st.placed.map(p => [p.x, p.y]);
    let sx = 0;
    if (this.shake > 0) { sx = Math.sin(now / 25) * this.shake * 10; this.shake = Math.max(0, this.shake - 0.02); }

    g.save();
    g.translate(L.cx + sx, L.cy);
    g.rotate(ang);
    const ox = -w * c / 2, oy = -h * c / 2;
    // 그림자
    g.fillStyle = 'rgba(80,50,20,.18)';
    rr(g, ox - c * 0.18 + 6, oy + 10, w * c + c * 0.36, h * c + c * 0.2, c * 0.2); g.fill();
    // 상자 안쪽
    g.fillStyle = '#8a5a2e';
    rr(g, ox - c * 0.18, oy - 2, w * c + c * 0.36, h * c + c * 0.2, c * 0.16); g.fill();
    g.fillStyle = '#c99561';
    g.fillRect(ox, oy, w * c, h * c);
    // 바닥 줄무늬(골판지)
    g.strokeStyle = 'rgba(120,80,40,.18)'; g.lineWidth = 1;
    for (let i = 1; i < w; i++) { g.beginPath(); g.moveTo(ox + i * c, oy); g.lineTo(ox + i * c, oy + h * c); g.stroke(); }
    for (let i = 1; i < h; i++) { g.beginPath(); g.moveTo(ox, oy + i * c); g.lineTo(ox + w * c, oy + i * c); g.stroke(); }
    // 칸막이
    for (const s of walls) {
      const x = ox + +s[0] * c, y = oy + +s[1] * c;
      g.fillStyle = '#6b4424'; rr(g, x + 1, y + 1, c - 2, c - 2, c * 0.12); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.15)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + c * 0.2, y + c * 0.35); g.lineTo(x + c * 0.8, y + c * 0.35); g.moveTo(x + c * 0.2, y + c * 0.65); g.lineTo(x + c * 0.8, y + c * 0.65); g.stroke();
    }
    // 짐
    this.st.placed.forEach((p, k) => {
      const q = pos[k] || [p.x, p.y];
      drawPiece(g, p.t, p.cells, ox + q[0] * c, oy + q[1] * c, c, this.st.broken === k && (!this.anim || this.anim.segs.slice(0, this.anim.i + 1).some(s => s.t === 'break')));
    });
    // 뚜껑 날개 (입구만 열림)
    const lidH = c * 0.28;
    g.fillStyle = '#b5824f';
    const lt = this.lidT;
    if (lt > 0) { this.lidT = Math.min(1, lt + 0.06); }
    if (ex > 0) { rr(g, ox - c * 0.18, oy - lidH, ex * c + c * 0.18, lidH, 4); g.fill(); }
    if (ex + ew < w) { rr(g, ox + (ex + ew) * c, oy - lidH, (w - ex - ew) * c + c * 0.18, lidH, 4); g.fill(); }
    // 입구 테두리 표시
    g.strokeStyle = 'rgba(255,240,200,.9)'; g.lineWidth = 3; g.setLineDash([6, 5]);
    g.beginPath(); g.moveTo(ox + ex * c + 2, oy - lidH / 2); g.lineTo(ox + (ex + ew) * c - 2, oy - lidH / 2); g.stroke();
    g.setLineDash([]);
    if (lt > 0) { // 닫히는 뚜껑
      const k = ease(this.lidT);
      g.fillStyle = '#b5824f';
      rr(g, ox + ex * c, oy - lidH, ew * c * k, lidH, 4); g.fill();
      g.fillStyle = '#e8cf9a';
      g.fillRect(ox - c * 0.18, oy - lidH * 0.65, (w * c + c * 0.36) * k, lidH * 0.3);
    }
    // 테이프 무늬
    g.fillStyle = 'rgba(255,236,190,.45)';
    g.fillRect(ox - c * 0.18, oy + h * c * 0.45, c * 0.18, c * 0.5);
    g.fillRect(ox + w * c, oy + h * c * 0.45, c * 0.18, c * 0.5);

    // 깨진 조각
    this.shards = this.shards.filter(s => s.life > 0);
    for (const s of this.shards) {
      s.x += s.vx * 0.016; s.y += s.vy * 0.016; s.vy += 12 * 0.016; s.life -= 0.012;
      g.fillStyle = `rgba(190,235,250,${s.life})`;
      g.save(); g.translate(ox + s.x * c, oy + s.y * c); g.rotate(s.r + s.life * 6);
      g.beginPath(); g.moveTo(0, -c * 0.12); g.lineTo(c * 0.09, c * 0.08); g.lineTo(-c * 0.08, c * 0.06); g.closePath(); g.fill();
      g.restore();
    }

    // 다음 짐 (상자가 서 있고 멈췄을 때만)
    if (!this.anim && !this.won && this.st.broken == null) {
      const cells = this.curCells();
      if (cells) {
        const [, ph] = dims(cells);
        const ok = this.canDrop();
        const y = oy - lidH - ph * c - c * 0.35 + Math.sin(now / 300) * 3;
        g.globalAlpha = ok ? 1 : 0.55;
        drawPiece(g, this.level.items[this.st.next].t, cells, ox + this.px * c, y, c, false);
        g.globalAlpha = 1;
        if (!ok) { // 못 넣음 표시
          g.strokeStyle = '#e5484d'; g.lineWidth = 4;
          const [pw] = dims(cells);
          const mx = ox + (this.px + pw / 2) * c, my = y + ph * c / 2;
          g.beginPath(); g.arc(mx, my, c * 0.32, 0, 7); g.moveTo(mx - c * 0.22, my - c * 0.22); g.lineTo(mx + c * 0.22, my + c * 0.22); g.stroke();
        } else { // 떨어질 자리 화살표
          const [pw] = dims(cells);
          g.fillStyle = 'rgba(255,240,200,.95)';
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

    // 대기열 (오른쪽 위): 그다음 짐 2개
    if (!this.won) {
      const q = this.level.items.slice(this.st.next + 1, this.st.next + 3);
      const qc = Math.max(10, Math.min(18, c * 0.32));
      let qx = this.W - 12, qy = 10;
      g.font = `${Math.round(qc * 0.9)}px Jua, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'top';
      g.fillStyle = 'rgba(59,51,64,.55)';
      const left = this.level.items.length - this.st.next;
      g.fillText(`남은 짐 ${left}`, qx, qy);
      qy += qc * 1.4;
      for (const it of q) {
        const cells = parseShape(it.s); const [pw, ph] = dims(cells);
        drawPiece(g, it.t, cells, qx - pw * qc, qy, qc, false, true);
        qy += ph * qc + 6;
      }
    }
  }

  // ---------- 입력 ----------
  bindInput() {
    let down = null;
    this.cv.addEventListener('pointerdown', e => {
      Sound.unlock();
      const r = this.cv.getBoundingClientRect();
      down = { x: e.clientX - r.left, y: e.clientY - r.top, moved: 0 };
    });
    this.cv.addEventListener('pointermove', e => {
      if (!down || this.busy) return;
      const r = this.cv.getBoundingClientRect();
      const x = e.clientX - r.left;
      const c = this.L?.c || 40;
      const dx = x - down.x;
      if (Math.abs(dx) > c * 0.8) { this.movePiece(Math.sign(dx)); down.x = x; down.moved = 1; }
    });
    this.cv.addEventListener('pointerup', e => {
      if (!down) return;
      const r = this.cv.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      const d = down; down = null;
      if (d.moved || this.busy) return;
      const hb = this.hit; const c = this.L?.c || 40;
      // 짐 근처를 톡 → 돌리기. 짐 양옆 화살표 → 옮기기
      if (hb && y > hb.y - c * 0.6 && y < hb.y + hb.h + c * 0.6) {
        if (x < hb.x - c * 0.1) this.movePiece(-1);
        else if (x > hb.x + hb.w + c * 0.1) this.movePiece(1);
        else this.rotate();
      }
    });
    addEventListener('keydown', e => {
      if (!this.level || document.querySelector('#layer:not(.off)')) return;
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
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function tri(g, x, y, d, s) { g.beginPath(); g.moveTo(x + d * s, y); g.lineTo(x - d * s * 0.6, y - s); g.lineTo(x - d * s * 0.6, y + s); g.closePath(); g.fill(); }

export function drawPiece(g, t, cells, x0, y0, c, broken, mini) {
  const col = COL[t] || COL.box;
  const set = new Set(cells.map(([x, y]) => x + ',' + y));
  const has = (x, y) => set.has(x + ',' + y);
  const pad = Math.max(1.5, c * 0.06);
  // 몸통: 칸마다, 이웃과 붙은 쪽은 여백 없이
  const body = (inset, color) => {
    g.fillStyle = color;
    for (const [cx, cy] of cells) {
      const l = has(cx - 1, cy) ? 0 : inset, r = has(cx + 1, cy) ? 0 : inset;
      const tp = has(cx, cy - 1) ? 0 : inset, b = has(cx, cy + 1) ? 0 : inset;
      const rad = c * 0.16;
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
  if (mini) return;
  // 무늬
  for (const [cx, cy] of cells) {
    const x = x0 + cx * c, y = y0 + cy * c;
    if (t === 'box') { // 테이프
      g.fillStyle = 'rgba(255,238,200,.55)';
      g.fillRect(x + c * 0.42, y + (has(cx, cy - 1) ? 0 : c * 0.13), c * 0.16, c - (has(cx, cy - 1) ? 0 : c * 0.13) - (has(cx, cy + 1) ? 0 : c * 0.13));
    } else if (t === 'heavy') { // 책 줄무늬
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = Math.max(1, c * 0.04);
      for (let i = 1; i <= 3; i++) { g.beginPath(); g.moveTo(x + c * 0.2, y + c * i / 4); g.lineTo(x + c * 0.8, y + c * i / 4); g.stroke(); }
      g.fillStyle = 'rgba(255,214,120,.8)'; g.fillRect(x + c * 0.16, y + c * 0.2, c * 0.06, c * 0.6);
    } else if (t === 'glass') { // 반짝
      g.strokeStyle = col.l; g.lineWidth = Math.max(1.5, c * 0.06); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x + c * 0.28, y + c * 0.62); g.lineTo(x + c * 0.5, y + c * 0.3); g.stroke();
      g.beginPath(); g.moveTo(x + c * 0.5, y + c * 0.7); g.lineTo(x + c * 0.62, y + c * 0.52); g.stroke();
    } else if (t === 'soft') { // 단추
      g.fillStyle = col.d; g.beginPath(); g.arc(x + c / 2, y + c / 2, c * 0.07, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = Math.max(1, c * 0.04);
      g.beginPath(); g.arc(x + c / 2, y + c / 2, c * 0.24, Math.PI * 1.1, Math.PI * 1.6); g.stroke();
    }
  }
  // 성질 표시: 유리는 깨짐 주의(금), 무거움은 추 모양 — 대표 칸 하나에
  const [ax, ay] = cells[0];
  const bx = x0 + ax * c, by = y0 + ay * c;
  if (t === 'heavy') {
    g.fillStyle = '#ffd86b';
    g.beginPath(); g.moveTo(bx + c * 0.62, by + c * 0.18); g.lineTo(bx + c * 0.86, by + c * 0.18); g.lineTo(bx + c * 0.92, by + c * 0.42); g.lineTo(bx + c * 0.56, by + c * 0.42); g.closePath(); g.fill();
    g.beginPath(); g.arc(bx + c * 0.74, by + c * 0.15, c * 0.05, 0, 7); g.fill();
  }
  if (t === 'glass') {
    g.strokeStyle = '#e5484d'; g.lineWidth = Math.max(1.2, c * 0.045); g.lineCap = 'round';
    // 와인잔
    const gx = bx + c * 0.76, gy = by + c * 0.22;
    g.beginPath(); g.moveTo(gx - c * 0.08, gy - c * 0.06); g.quadraticCurveTo(gx, gy + c * 0.12, gx + c * 0.08, gy - c * 0.06); g.moveTo(gx, gy + c * 0.05); g.lineTo(gx, gy + c * 0.15); g.moveTo(gx - c * 0.05, gy + c * 0.15); g.lineTo(gx + c * 0.05, gy + c * 0.15); g.stroke();
  }
  if (broken) {
    g.strokeStyle = 'rgba(40,40,60,.8)'; g.lineWidth = 2;
    for (const [cx, cy] of cells) {
      const x = x0 + cx * c, y = y0 + cy * c;
      g.beginPath(); g.moveTo(x + c * 0.15, y + c * 0.2); g.lineTo(x + c * 0.45, y + c * 0.5); g.lineTo(x + c * 0.3, y + c * 0.85);
      g.moveTo(x + c * 0.45, y + c * 0.5); g.lineTo(x + c * 0.85, y + c * 0.4); g.stroke();
    }
  }
}
