// 규칙 엔진 — 브라우저와 Node(생성기·검증기) 양쪽에서 쓴다. DOM 없음.
// 격자: x 0..W-1 (왼→오), y 0..H-1 (위→아래). 입구는 맨 윗줄 [ex, ex+ew-1].

export const T = { BOX: 'box', HEAVY: 'heavy', GLASS: 'glass', SOFT: 'soft' };
export const BREAK_DIST = 3; // 유리가 한 번에 이만큼 움직이면 깨짐

// 모양: 'xy xy ...' 문자열 → [[x,y],...] (왼쪽 위 0,0 기준)
export function parseShape(s) {
  return s.trim().split(/\s+/).map(p => [+p[0], +p[1]]);
}
function norm(cells) {
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
export function rotateCells(cells) { // 시계 방향 90°
  return norm(cells.map(([x, y]) => [-y, x]));
}
export function shapeKey(cells) { return norm(cells).map(c => c.join('')).join(' '); }
export function rotations(cells) { // 서로 다른 회전만
  const out = [], seen = new Set();
  let c = norm(cells);
  for (let i = 0; i < 4; i++) {
    const k = shapeKey(c);
    if (!seen.has(k)) { seen.add(k); out.push({ rot: i, cells: c }); }
    c = rotateCells(c);
  }
  return out;
}
export const dims = cells => [Math.max(...cells.map(c => c[0])) + 1, Math.max(...cells.map(c => c[1])) + 1];

// 레벨 → 시작 상태
// level = { w, h, ex, ew, walls:['xy',...], items:[{t, s:'shape'}] }
export function initState(level) {
  return {
    lv: level,
    next: 0,
    placed: [], // {i, t, cells, x, y}
    broken: null, // 깨진 짐 번호
    tilts: 0,
  };
}
export function clone(st) {
  return { lv: st.lv, next: st.next, broken: st.broken, why: st.why, tilts: st.tilts,
    placed: st.placed.map(p => ({ ...p })) };
}

function grid(st, skip = -1) {
  const { w, h, walls = [] } = st.lv;
  const g = new Array(w * h).fill(-1);
  for (const s of walls) g[+s[1] * w + +s[0]] = -2;
  st.placed.forEach((p, k) => {
    if (k === skip) return;
    for (const [cx, cy] of p.cells) g[(p.y + cy) * w + p.x + cx] = k;
  });
  return g;
}

// 입구 안에서 짐을 놓을 수 있는 x 목록 (짐 폭이 입구보다 넓으면 없음)
export function spawnXs(level, cells) {
  const [pw] = dims(cells);
  const out = [];
  for (let x = level.ex; x + pw <= level.ex + level.ew; x++) out.push(x);
  return out;
}

export function isDone(st) { return st.broken == null && st.next >= st.lv.items.length; }
export function isWin(st) { return isDone(st); }

// 짐 넣기. 성공하면 {ok:true, steps:[...]} — steps 는 애니메이션용 단계 기록.
export function drop(st, rot, x) {
  if (st.broken != null || st.next >= st.lv.items.length) return { ok: false };
  const item = st.lv.items[st.next];
  let cells = norm(parseShape(item.s));
  for (let i = 0; i < rot; i++) cells = rotateCells(cells);
  if (!spawnXs(st.lv, cells).includes(x)) return { ok: false };
  const g = grid(st);
  const { w } = st.lv;
  for (const [cx, cy] of cells) if (g[cy * w + x + cx] !== -1) return { ok: false, blocked: true };
  st.placed.push({ i: st.next, t: item.t, cells, x, y: 0 });
  st.next++;
  const steps = [];
  settle(st, 0, 1, steps, 'down');
  return { ok: true, steps };
}

// 기울이기: dir = -1(왼쪽) / +1(오른쪽)
export function tilt(st, dir) {
  if (st.broken != null) return { ok: false };
  st.tilts++;
  const steps = [];
  settle(st, dir, 0, steps, dir < 0 ? 'left' : 'right');
  if (st.broken == null) settle(st, 0, 1, steps, 'down');
  return { ok: true, steps };
}

// 중력 (gx, gy) 방향으로 더 못 움직일 때까지 한 칸씩. 옆으로 기울일 땐 무거운 짐은 고정.
function settle(st, gx, gy, steps, phase) {
  const { w, h } = st.lv;
  const n = st.placed.length;
  const dist = new Array(n).fill(0);
  const sideways = gx !== 0;
  const frames = [];
  for (let guard = 0; guard < 64; guard++) {
    let moved = false;
    // 진행 방향 앞쪽 짐부터
    const order = [...st.placed.keys()].sort((a, b) => lead(st.placed[b], gx, gy) - lead(st.placed[a], gx, gy));
    const g = grid(st);
    const movedNow = [];
    for (const k of order) {
      const p = st.placed[k];
      if (sideways && p.t === T.HEAVY) continue;
      let ok = true;
      for (const [cx, cy] of p.cells) {
        const nx = p.x + cx + gx, ny = p.y + cy + gy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) { ok = false; break; }
        const v = g[ny * w + nx];
        if (v !== -1 && v !== k) { ok = false; break; }
      }
      if (ok) {
        for (const [cx, cy] of p.cells) g[(p.y + cy) * w + p.x + cx] = -1;
        p.x += gx; p.y += gy;
        for (const [cx, cy] of p.cells) g[(p.y + cy) * w + p.x + cx] = k;
        dist[k]++; moved = true; movedNow.push(k);
      }
    }
    if (!moved) break;
    frames.push(st.placed.map(p => [p.x, p.y]));
  }
  // 깨짐 검사
  const g = grid(st);
  const under = (p) => { // 진행 방향 바로 앞 칸에 있는 짐들
    const out = new Set();
    for (const [cx, cy] of p.cells) {
      const nx = p.x + cx + gx, ny = p.y + cy + gy;
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) { out.add('floor'); continue; }
      const v = g[ny * w + nx];
      if (v >= 0) out.add(v); else if (v === -2) out.add('wall');
    }
    return out;
  };
  let broke = null;
  st.placed.forEach((p, k) => {
    if (broke != null || p.t !== T.GLASS) return;
    if (dist[k] >= BREAK_DIST) {
      const u = [...under(p)];
      const soft = u.some(v => typeof v === 'number' && st.placed[v].t === T.SOFT);
      if (!soft) { broke = k; st.why = { k: 'far', dist: dist[k], side: sideways }; }
    }
  });
  if (broke == null && !sideways) {
    // 무거운 짐이 유리 바로 위에 있으면 깨짐
    st.placed.forEach((p, k) => {
      if (broke != null || p.t !== T.HEAVY) return;
      for (const v of under(p)) if (typeof v === 'number' && st.placed[v].t === T.GLASS) { broke = v; st.why = { k: 'heavy' }; break; }
    });
  }
  if (broke != null) st.broken = broke;
  steps.push({ phase, frames, broken: broke });
}
function lead(p, gx, gy) {
  let m = -1e9;
  for (const [cx, cy] of p.cells) m = Math.max(m, (p.x + cx) * gx + (p.y + cy) * gy);
  return m;
}

// 상태 키 (검증기용)
export function key(st) {
  return st.next + '|' + st.placed.map(p => p.x + ',' + p.y + ',' + shapeKey(p.cells)).join(';');
}

// 가능한 모든 행동
export function actions(st) {
  const out = [{ k: 'L' }, { k: 'R' }];
  if (st.next < st.lv.items.length) {
    const item = st.lv.items[st.next];
    for (const r of rotations(parseShape(item.s)))
      for (const x of spawnXs(st.lv, r.cells)) out.push({ k: 'D', rot: r.rot, x });
  }
  return out;
}
export function apply(st, a) {
  if (a.k === 'L') return tilt(st, -1);
  if (a.k === 'R') return tilt(st, 1);
  return drop(st, a.rot, a.x);
}

// 너비 우선 탐색: 기울이기 횟수가 가장 적은 풀이 (0-1 BFS: 넣기=0, 기울이기=1)
export function solve(level, limit = 200000, from = null) {
  const s0 = from ? clone(from) : initState(level);
  const t0 = s0.tilts;
  const dq = [[s0, []]];
  const best = new Map([[key(s0), s0.tilts]]);
  let visited = 0;
  while (dq.length) {
    const [st, path] = dq.shift();
    if (isWin(st)) return { path, tilts: st.tilts - t0, visited };
    if (++visited > limit) return null;
    for (const a of actions(st)) {
      const ns = clone(st);
      const r = apply(ns, a);
      if (!r.ok || ns.broken != null) continue;
      const k = key(ns);
      if (best.has(k) && best.get(k) <= ns.tilts) continue;
      best.set(k, ns.tilts);
      const item = [ns, [...path, a]];
      if (a.k === 'D') dq.unshift(item); else dq.push(item);
    }
  }
  return null;
}

// 지금 상태에서 끝까지 담을 수 있나? true / false / undefined(limit 안에 모름)
export function canWin(from, limit = 6000) {
  if (from.broken != null) return false;
  const stack = [clone(from)], seen = new Set([key(from)]);
  let n = 0;
  while (stack.length) {
    const st = stack.pop();
    if (isWin(st)) return true;
    if (++n > limit) return undefined;
    for (const a of actions(st)) {
      const ns = clone(st);
      if (!apply(ns, a).ok || ns.broken != null) continue;
      const k = key(ns);
      if (!seen.has(k)) { seen.add(k); stack.push(ns); }
    }
  }
  return false;
}
