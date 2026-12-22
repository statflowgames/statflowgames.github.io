// 규칙 엔진 — 브라우저와 Node(생성기·검증기) 양쪽에서 쓴다. DOM 없음.
// 격자: x 0..W-1 (왼→오), y 0..H-1 (위→아래). 입구는 맨 윗줄 [ex, ex+ew-1].

export const T = { BOX: 'box', HEAVY: 'heavy', GLASS: 'glass', SOFT: 'soft', BALLOON: 'balloon', STICKY: 'sticky', BALL: 'ball' };
// heavy: 옆으로 안 미끄러짐 · balloon: 늘 반대로(위로, 기운 반대쪽으로) · sticky: 처음 멈춘 자리에 붙음 · ball: 옆 아래가 비면 굴러 들어감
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
const rotCache = new Map();
export function rotationsOf(s) { let r = rotCache.get(s); if (!r) rotCache.set(s, r = rotations(parseShape(s))); return r; }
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
    placed: st.placed.map(p => ({ i: p.i, t: p.t, cells: p.cells, sk: p.sk, x: p.x, y: p.y, fix: p.fix })) };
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
export function drop(st, rot, x, rec = true) {
  if (st.broken != null || st.next >= st.lv.items.length) return { ok: false };
  const item = st.lv.items[st.next];
  let cells = rotationsOf(item.s).find(r => r.rot === rot)?.cells;
  if (!cells) { cells = norm(parseShape(item.s)); for (let i = 0; i < rot; i++) cells = rotateCells(cells); }
  if (!spawnXs(st.lv, cells).includes(x)) return { ok: false };
  const g = grid(st);
  const { w } = st.lv;
  for (const [cx, cy] of cells) if (g[cy * w + x + cx] !== -1) return { ok: false, blocked: true };
  const me = { i: st.next, t: item.t, cells, sk: shapeKey(cells), x, y: 0 };
  st.placed.push(me);
  st.next++;
  const steps = [];
  settle(st, 0, 1, steps, 'down', -1, rec);
  if (me.t === T.STICKY) me.fix = 1;
  return { ok: true, steps };
}

// 기울이기: dir = -1(왼쪽) / +1(오른쪽)
export function tilt(st, dir, rec = true) {
  if (st.broken != null) return { ok: false };
  st.tilts++;
  const steps = [];
  settle(st, dir, 0, steps, dir < 0 ? 'left' : 'right', dir, rec);
  if (st.broken == null) settle(st, 0, 1, steps, 'down', dir, rec);
  return { ok: true, steps };
}

// 중력 (gx, gy) 방향으로 더 못 움직일 때까지 한 칸씩. roll = 공이 먼저 굴러 볼 쪽.
function settle(st, gx, gy, steps, phase, roll, rec) {
  const { w, h } = st.lv;
  const n = st.placed.length;
  const dist = new Array(n).fill(0);
  const sideways = gx !== 0;
  const frames = [];
  const g = grid(st);
  const step = (p, k, dx, dy) => { // 한 칸 움직여 본다
    for (const [cx, cy] of p.cells) {
      const nx = p.x + cx + dx, ny = p.y + cy + dy;
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) return false;
      const v = g[ny * w + nx];
      if (v !== -1 && v !== k) return false;
    }
    for (const [cx, cy] of p.cells) g[(p.y + cy) * w + p.x + cx] = -1;
    p.x += dx; p.y += dy;
    for (const [cx, cy] of p.cells) g[(p.y + cy) * w + p.x + cx] = k;
    return true;
  };
  const free = (x, y) => x >= 0 && x < w && y >= 0 && y < h && g[y * w + x] === -1;
  for (let guard = 0; guard < 96; guard++) {
    let moved = false;
    // 진행 방향 앞쪽 짐부터
    const order = st.placed.map((p, k) => k).sort((a, b) => lead(st.placed[b], gx, gy) - lead(st.placed[a], gx, gy));
    for (const k of order) {
      const p = st.placed[k];
      if (p.fix || (sideways && p.t === T.HEAVY)) continue;
      const up = p.t === T.BALLOON ? -1 : 1;
      if (step(p, k, gx * up, gy * up)) { dist[k]++; moved = true; }
    }
    if (!moved && !sideways) { // 멈춘 공은 옆 아래가 비어 있으면 굴러 들어간다
      for (const k of order) {
        const p = st.placed[k];
        if (p.t !== T.BALL) continue;
        for (const d of [roll, -roll]) if (free(p.x + d, p.y) && free(p.x + d, p.y + 1)) { step(p, k, d, 0); moved = true; break; }
        if (moved) break;
      }
    }
    if (!moved) break;
    if (rec) frames.push(st.placed.map(p => [p.x, p.y]));
  }
  // 깨짐 검사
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
      const soft = u.some(v => typeof v === 'number' && (st.placed[v].t === T.SOFT || st.placed[v].t === T.BALLOON));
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
  return st.next + '|' + st.placed.map(p => p.x + ',' + p.y + ',' + p.sk).join(';');
}

// 가능한 모든 행동
export function actions(st) {
  const out = [{ k: 'L' }, { k: 'R' }];
  if (st.next < st.lv.items.length) {
    const item = st.lv.items[st.next];
    for (const r of rotationsOf(item.s))
      for (const x of spawnXs(st.lv, r.cells)) out.push({ k: 'D', rot: r.rot, x });
  }
  return out;
}
export function apply(st, a, rec = false) { // 풀이·검증용: 애니메이션 기록은 생략
  if (a.k === 'L') return tilt(st, -1, rec);
  if (a.k === 'R') return tilt(st, 1, rec);
  return drop(st, a.rot, a.x, rec);
}

// 너비 우선 탐색: 기울이기 횟수가 가장 적은 풀이 (0-1 BFS: 넣기=0, 기울이기=1)
export function solve(level, limit = 200000, from = null) {
  const s0 = from ? clone(from) : initState(level);
  const t0 = s0.tilts;
  let now = [[s0, null]], later = [];
  const best = new Map([[key(s0), t0]]);
  let visited = 0;
  while (now.length) {
    const node = now.pop(), st = node[0];
    if (isWin(st)) {
      const path = []; for (let q = node; q[1]; q = q[1]) path.unshift(q[2]);
      return { path, tilts: st.tilts - t0, visited };
    }
    if (best.get(key(st)) >= st.tilts) {
      if (++visited > limit) return null;
      for (const a of actions(st)) {
        const ns = clone(st);
        if (!apply(ns, a).ok || ns.broken != null) continue;
        const k = key(ns);
        if (best.has(k) && best.get(k) <= ns.tilts) continue;
        best.set(k, ns.tilts);
        (a.k === 'D' ? now : later).push([ns, node, a]);
      }
    }
    if (!now.length) { now = later; later = []; }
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

// 좌우를 뒤집은 판 (공이 없는 판은 풀이도 그대로 뒤집힌다)
export function mirror(lv) {
  const flip = s => { const c = parseShape(s), w = dims(c)[0]; return norm(c.map(([x, y]) => [w - 1 - x, y])).map(p => p.join('')).join(' '); };
  return { ...lv, ex: lv.w - lv.ex - lv.ew, walls: (lv.walls || []).map(s => `${lv.w - 1 - +s[0]}${s[1]}`), items: lv.items.map(it => ({ ...it, s: flip(it.s) })) };
}
