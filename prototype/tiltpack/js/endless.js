// 끝없는 이사 — 규칙만(화면 없음). 짐이 끝없이 나오고, 언제 상자를 닫아 보낼지 직접 정한다.
// 기울일 때마다 힘 1. 꽉 채워 보낼수록 힘이 많이 돌아온다. 세 상자마다 도구 셋 중 하나를 고른다.
import { initState, clone, apply, actions, rotationsOf, dims } from './core.js?v=1224005634';

const SHAPES = [['00', 2], ['00 10', 5], ['00 10 20', 3], ['00 01 11', 3.4]];
const NEW = ['heavy', 'glass', 'balloon', 'cat', 'ball', 'sticky', 'basket', 'snow']; // 두 상자마다 하나씩 등장(순서는 매번 다름)
const WEIGHT = { box: 4, heavy: 1.6, glass: 1.5, balloon: 1.1, cat: 1.5, ball: 1.4, sticky: 1, basket: 1, snow: 1.5 };
const UNIT = { ball: 1, basket: 1, snow: 1 }; // 늘 한 칸인 짐
export const TOOLS = { // 도구: 최대 몇 번 고를 수 있나
  power: 9, door: 2, wrap: 2, undo: 9, skip: 9, gold: 2, eye: 2, small: 2, free: 2, early: 1, tape: 1,
  pal: 1, lunch: 2, ticket: 2, safe: 3, heart: 1, // safe·heart 는 쓰면 사라지고 다시 고를 수 있다
};
// 일꾼: 저마다 잘하는 것과 아쉬운 것이 하나씩. cost = 별 (오늘의 도전에서는 모두 똑같이)
export const CREW = {
  ham: { cost: 0, undo: 5 }, mochi: { cost: 20, tool: 'door', energy: 6, max: 10, need: -0.12 }, choco: { cost: 30, tool: 'free', undo: 1 },
  cloud: { cost: 40, pick: 1, more: 1, max: 11 }, berry: { cost: 50, gold: 0.22 },
};
export const MEDAL = [5, 10, 16], MEDALPAY = [3, 5, 10]; // 일꾼마다 보낸 상자 수로 받는 메달
// 갈림길: 세 상자마다 둘 중 하나를 고르면 다음 상자가 달라진다. mult = 점수 배율
export const ROADS = { mansion: { mult: 1.5, gain: 2 }, vault: { gold: 0.45 }, ice: { need: -0.1 }, night: { mult: 2 }, rest: { mult: 0.5, energy: 3 } };
const PAL = 30; // 같은 짐끼리 붙은 한 쌍의 점수
export const START = 10, NEED = 0.6, LOSS = 3;

// 오늘의 도전: 날마다 규칙 하나가 바뀐다. who = 소개하는 손님, t = 처음부터 나오는 짐
export const MODS = {
  cats: { who: 10, t: 'cat', w: 5 }, gold: { who: 11, gold: 0.3 }, glass: { who: 2, t: 'glass', w: 5, brk: 2, mult: 1.5, gain: 1, energy: 14 }, big: { who: 1, big: 1, gain: 3, energy: 15 },
  float: { who: 5, t: 'balloon', w: 3, gain: 1, energy: 13 }, narrow: { who: 7, ew: 1, mult: 1.5, gain: 2, need: 0.12 }, rush: { who: 13, energy: 5, mult: 2 },
};
export const modOf = day => Object.keys(MODS)[((day % 7) + 7) % 7];
// 씨앗이 있는 난수: 같은 날은 모두 같은 짐이 나온다(상태를 run.s 에 두어 이어하기도 된다)
export const seeded = run => () => { run.s = (run.s + 0x6D2B79F5) >>> 0; let x = run.s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
// 상자·도구·갈림길마다 씨앗을 새로 섞어서, 어떻게 두든 같은 씨앗이면 같은 짐이 온다
const mix = (a, b) => { let x = Math.imul((a ^ Math.imul(b + 1, 2654435761)) >>> 0, 1597334677) >>> 0; x ^= x >>> 15; return Math.imul(x, 2246822519) >>> 0; };
const reseed = (run, n) => { if (run.seed != null) run.s = mix(run.seed, n); };
export function dayRun(day) { const run = newRun(mix(day + 77, 5), modOf(day)); run.day = day; return run; }

export function newRun(R = Math.random, mod = null, crew = null) {
  const M = MODS[mod] || {}, W = CREW[crew] || {};
  const seed = typeof R === 'number' ? R : null, box0 = { seed, s: seed == null ? undefined : mix(seed, 9999) }; if (seed != null) R = seeded(box0);
  const order = NEW.filter(k => k !== M.t); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const run = Object.assign(box0, { R, order, no: 0, sent: 0, score: 0, energy: M.energy || W.energy || START, max: W.max || 15, mod, crew, road: null, combo: 0, undo: W.undo || 3, skip: 1, tool: W.tool ? { [W.tool]: 1 } : {}, perfect: 0, pals: 0, over: false, types: M.t ? ['box', M.t] : ['box'], base: M.t ? 2 : 1 });
  nextBox(run); return run;
}
const has = (run, k) => run.tool[k] || 0;
const rint = (R, a, b) => a + Math.floor(R() * (b - a + 1));
function wpick(R, list) { let r = R() * list.reduce((a, b) => a + b[1], 0); for (const [v, w] of list) if ((r -= w) < 0) return v; return list[0][0]; }

export function makeItem(run) { const it = rawItem(run); if ((run.no > 1 || MODS[run.mod]?.gold) && run.R() < (ROADS[run.road]?.gold || MODS[run.mod]?.gold || CREW[run.crew]?.gold || 0.08) * (1 + has(run, 'ticket'))) it.gold = 1; return it; } // 가끔 황금 짐
function rawItem(run) {
  const { R } = run, lv = run.lv, last = lv.items[lv.items.length - 1];
  const pool = run.types.map(t => [t, (MODS[run.mod]?.t === t ? MODS[run.mod].w : WEIGHT[t]) * (last && last.t === t && t !== 'box' ? 0.35 : 1)]);
  const t = wpick(R, pool);
  const s = UNIT[t] ? '00' : wpick(R, SHAPES.map(([s, w], i) => [s, i === 0 ? w * (1 + 1.5 * has(run, 'small')) : w]));
  return rotationsOf(s).some(r => dims(r.cells)[0] <= lv.ew && dims(r.cells)[1] <= lv.h - 1) ? { t, s } : { t, s: '00 10' };
}
export function nextBox(run) {
  const { R } = run, n = run.no++; run.road = null; reseed(run, n);
  const M = MODS[run.mod] || {}, big = n < 2 ? 0 : n < 6 ? 1 : 2;
  const w = M.big ? 5 : rint(R, 3, 3 + Math.min(2, big)), h = M.big ? rint(R, 4, 5) : rint(R, big ? 3 : 4, 4 + (big > 1 ? 1 : 0));
  const ew = Math.min(w, (M.ew || (n > 5 && R() < 0.3 ? 1 : 2)) + has(run, 'door')), ex = Math.floor(R() * (w - ew + 1));
  const walls = []; if (n > 3 && R() < 0.35) walls.push(`${Math.floor(R() * w)}${rint(R, 1, h - 1)}`);
  const know = run.base + Math.min(run.order.length, Math.floor(n / 2));
  run.fresh = know > run.types.length ? run.order[know - run.base - 1] : null;
  if (run.fresh) run.types.push(run.fresh);
  run.lv = { w, h, ex, ew, walls, items: [], endless: true, brk: (M.brk || 3) + has(run, 'wrap'), show: 3 + has(run, 'eye') * 2 };
  if (run.fresh) run.lv.items.push({ t: run.fresh, s: UNIT[run.fresh] ? '00' : '00 10' }); // 새 짐은 바로 만난다
  feed(run, 0); run.ask = n >= 2 && R() < 0.5 ? makeAsk(run) : null; return run.lv;
}
// 손님의 깜짝 부탁: 어떤 짐 몇 개 · 기울이기 몇 번 안에 · 90% 넘게
function makeAsk(run) {
  const { R } = run, who = Math.floor(R() * 16), r = R();
  if (r < 0.6) {
    const t = run.types[Math.floor(R() * run.types.length)], n = t === 'box' ? 3 : 2, items = run.lv.items;
    for (let miss = n - items.slice(0, 7).filter(i => i.t === t).length, k = 1; miss > 0 && k < 7; k += 2) if (items[k].t !== t) { items[k] = { ...items[k], t, s: UNIT[t] ? '00' : items[k].s }; miss--; }
    return { who, k: 'type', t, n };
  }
  return r < 0.8 ? { who, k: 'tilt', n: 2 } : { who, k: 'full', n: 90 };
}
export function askState(run, st) { // [지금, 이뤘나]
  const a = run.ask; if (!a) return [0, false];
  if (a.k === 'type') { const c = st.placed.filter(p => p.t === a.t).length; return [Math.min(a.n, c), c >= a.n]; }
  if (a.k === 'tilt') return [st.tilts, st.tilts <= a.n];
  const f = Math.floor(fill(st) * 100 + 1e-6); return [f, f >= a.n];
}
// 갈림길에서 고른 길을 이미 준비된 다음 상자에 입힌다
export const roads = run => { reseed(run, 2000 + run.sent); const k = Object.keys(ROADS), a = k.splice(Math.floor(run.R() * k.length), 1)[0]; return [a, k[Math.floor(run.R() * k.length)]]; };
export function takeRoad(run, k) {
  const lv = run.lv, first = run.fresh ? [lv.items[0]] : []; run.road = k; run.energy = Math.min(run.max, run.energy + (ROADS[k].energy || 0));
  if (k === 'mansion') { lv.w = lv.h = 5; lv.walls = []; }
  if (k === 'rest') { lv.w = 3; lv.h = 4; lv.walls = []; }
  if (k === 'vault') lv.ew = 1 + has(run, 'door');
  if (k === 'night') lv.dark = 1;
  lv.ew = Math.min(lv.ew, lv.w); lv.ex = Math.min(lv.ex, lv.w - lv.ew);
  if (k === 'vault' || k === 'rest') { lv.items = first; feed(run, 0); if (run.ask?.k === 'type') run.ask = null; }
}
// 단짝: 같은 특별한 짐끼리 붙은 쌍 [[a, b, 칸x, 칸y, 가로?], …]
export function pals(st) {
  const at = new Map(), out = [], seen = new Set();
  st.placed.forEach((p, k) => { if (p.in == null && p.t !== 'box') for (const [a, b] of p.cells) at.set((p.x + a) + ',' + (p.y + b), k); });
  for (const [xy, k] of at) { const [x, y] = xy.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [0, 1]]) { const q = at.get((x + dx) + ',' + (y + dy)), id = Math.min(k, q) + '-' + Math.max(k, q);
      if (q == null || q === k || st.placed[q].t !== st.placed[k].t || seen.has(id)) continue; seen.add(id); out.push([k, q, x, y, dx]); } }
  return out;
}
export const palGain = (run, n) => Math.floor(n / (has(run, 'pal') ? 2 : 3)); // 세 쌍마다 힘 1
export const ASK = 3; // 부탁을 들어주면 받는 힘
const golds = (run, st) => st.placed.filter(p => run.lv.items[p.i]?.gold).length;
export function feed(run, next) { while (run.lv.items.length < next + 9) run.lv.items.push(makeItem(run)); }

export function fill(st) { const { w, h, walls = [] } = st.lv; return Math.min(1, st.placed.reduce((a, p) => a + p.cells.length, 0) / (w * h - walls.length)); }
// 닫을 수 있는 최소 채움: 세 상자마다 조금씩 올라간다
export const need = run => Math.min(0.85, NEED + Math.floor(run.sent / 3) * 0.03) - (has(run, 'early') ? 0.1 : 0) - (MODS[run.mod]?.need || 0) - (CREW[run.crew]?.need || 0) - (ROADS[run.road]?.need || 0);
export const power = (run, st) => run.energy - (run.road === 'ice' ? 0 : Math.max(0, st.tilts - has(run, 'free'))); // 지금 남은 힘
export const isPerfect = (run, f) => f >= (has(run, 'tape') ? 0.9 : 0.999);
export function gain(run, f) { // 보내면 돌아오는 힘. 상자를 많이 보낼수록 조금씩 줄어든다
  const g = (isPerfect(run, f) ? 7 : f >= 0.88 ? 5 : f >= 0.74 ? 3 : 2) + (MODS[run.mod]?.gain || 0) + (ROADS[run.road]?.gain || 0) + (f >= 0.88 ? has(run, 'lunch') : 0);
  return Math.max(isPerfect(run, f) ? 1 : run.sent < 18 ? 1 : 0, g - Math.floor(run.sent / 5));
}
export function send(run, st) { // 상자 보내기
  const f = fill(st), perfect = isPerfect(run, f), cells = st.placed.reduce((a, p) => a + p.cells.length, 0);
  run.combo = f >= 0.8 ? run.combo + 1 : 0;
  const mult = 1 + Math.min(10, Math.max(0, run.combo - 1)) * 0.2;
  let pts = cells * 10 + Math.round(f * 100); if (perfect) pts += 100 * (1 + has(run, 'gold')); pts = Math.round(pts * mult);
  const gd = golds(run, st), asked = !!run.ask && askState(run, st)[1]; const pl = pals(st).length; pts += gd * 60 + (asked ? 150 : 0) + pl * PAL * (1 + has(run, 'pal')); pts = Math.round(pts * (MODS[run.mod]?.mult || 1) * (ROADS[run.road]?.mult || 1)); run.pals += pl;
  const g = gain(run, f) + gd + (asked ? ASK : 0) + palGain(run, pl), before = power(run, st);
  run.energy = Math.min(run.max, before + g); run.score += pts; run.sent++; if (perfect) run.perfect++;
  const r = { f, perfect, pts, gain: run.energy - before, combo: run.combo, asked, gold: gd, pals: pl, pick: run.sent % 3 === 0, fork: run.sent > 3 && run.sent % 3 === 1 };
  nextBox(run); return r;
}
export function lose(run, st) { // 유리를 깼거나 상자를 비움
  const safe = has(run, 'safe'); if (safe) run.tool.safe--;
  run.energy = Math.max(0, power(run, st) - (safe ? 0 : LOSS)); run.combo = 0; const dead = run.energy <= 0 && !revive(run); if (dead) run.over = true; else nextBox(run); return dead;
}
export function revive(run) { if (!has(run, 'heart')) return false; run.tool.heart--; run.energy += 5; return true; } // 비상 간식
export const canPlace = (run, st) => actions(st).some(a => a.k === 'D' && apply(clone(st), a).ok);
// 더 할 수 있는 게 없나: 힘도 없고, 보낼 수도 없고, 넣을 수도 없음
export const isOver = (run, st) => run.over || (power(run, st) <= 0 && fill(st) < need(run) && !canPlace(run, st) && !(run.skip > 0));
export function choices(run) { // 도구 셋
  reseed(run, 1000 + run.sent);
  const pool = Object.keys(TOOLS).filter(k => has(run, k) < TOOLS[k] && (k !== 'wrap' || run.types.includes('glass') || run.no > 4)), out = [];
  while (out.length < 3 + (CREW[run.crew]?.more || 0) && pool.length) out.push(pool.splice(Math.floor(run.R() * pool.length), 1)[0]);
  return out;
}
export function take(run, k) {
  run.tool[k] = has(run, k) + 1;
  if (k === 'power') { run.max += 3; run.energy = Math.min(run.max, run.energy + 5); }
  if (k === 'undo') run.undo += 3;
  if (k === 'skip') run.skip += 3;
  if (k === 'door' || k === 'wrap' || k === 'eye') { const lv = run.lv; // 이미 준비된 다음 상자에도 바로 적용
    if (k === 'wrap') lv.brk++; if (k === 'eye') lv.show += 2;
    if (k === 'door' && lv.ew < lv.w) { lv.ew++; if (lv.ex + lv.ew > lv.w) lv.ex--; } }
}
export const starsFor = run => Math.min(6, Math.floor(run.sent / 3)); // 끝나고 받는 별
export { initState };
