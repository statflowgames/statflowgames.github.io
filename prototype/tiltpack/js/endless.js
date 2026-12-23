// 끝없는 이사 — 규칙만(화면 없음). 짐이 끝없이 나오고, 언제 상자를 닫아 보낼지 직접 정한다.
// 기울일 때마다 힘 1. 꽉 채워 보낼수록 힘이 많이 돌아온다. 세 상자마다 도구 셋 중 하나를 고른다.
import { initState, clone, apply, actions, rotationsOf, dims } from './core.js?v=1223225540';

const SHAPES = [['00', 2], ['00 10', 5], ['00 10 20', 3], ['00 01 11', 3.4]];
const NEW = ['heavy', 'glass', 'balloon', 'cat', 'ball', 'sticky', 'basket']; // 두 상자마다 하나씩 등장(순서는 매번 다름)
const WEIGHT = { box: 4, heavy: 1.6, glass: 1.5, balloon: 1.1, cat: 1.5, ball: 1.4, sticky: 1, basket: 1 };
export const TOOLS = { // 도구: 최대 몇 번 고를 수 있나
  power: 9, door: 2, wrap: 2, undo: 9, skip: 9, gold: 2, eye: 2, small: 2, free: 2, early: 1, tape: 1,
};
export const START = 10, NEED = 0.6, LOSS = 3;

// 오늘의 도전: 날마다 규칙 하나가 바뀐다. who = 소개하는 손님, t = 처음부터 나오는 짐
export const MODS = {
  cats: { who: 10, t: 'cat', w: 5 }, gold: { who: 11, gold: 0.3 }, glass: { who: 2, t: 'glass', w: 5, brk: 2, mult: 1.5, gain: 1, energy: 14 }, big: { who: 1, big: 1, gain: 3, energy: 15 },
  float: { who: 5, t: 'balloon', w: 3, gain: 1, energy: 13 }, narrow: { who: 7, ew: 1, mult: 1.5, gain: 2, need: 0.12 }, rush: { who: 13, energy: 5, mult: 2 },
};
export const modOf = day => Object.keys(MODS)[((day % 7) + 7) % 7];
// 씨앗이 있는 난수: 같은 날은 모두 같은 짐이 나온다(상태를 run.s 에 두어 이어하기도 된다)
export const seeded = run => () => { run.s = (run.s + 0x6D2B79F5) >>> 0; let x = run.s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
export function dayRun(day) { const seed = { s: Math.imul(day + 77, 2654435761) >>> 0 }, run = newRun(seeded(seed), modOf(day)); run.s = seed.s; run.day = day; run.R = seeded(run); return run; }

export function newRun(R = Math.random, mod = null) {
  const M = MODS[mod] || {};
  const order = NEW.filter(k => k !== M.t); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const run = { R, order, no: 0, sent: 0, score: 0, energy: M.energy || START, max: 15, mod, combo: 0, undo: 3, skip: 1, tool: {}, perfect: 0, over: false, types: M.t ? ['box', M.t] : ['box'], base: M.t ? 2 : 1 };
  nextBox(run); return run;
}
const has = (run, k) => run.tool[k] || 0;
const rint = (R, a, b) => a + Math.floor(R() * (b - a + 1));
function wpick(R, list) { let r = R() * list.reduce((a, b) => a + b[1], 0); for (const [v, w] of list) if ((r -= w) < 0) return v; return list[0][0]; }

export function makeItem(run) { const it = rawItem(run); if ((run.no > 1 || MODS[run.mod]?.gold) && run.R() < (MODS[run.mod]?.gold || 0.08)) it.gold = 1; return it; } // 가끔 황금 짐
function rawItem(run) {
  const { R } = run, lv = run.lv, last = lv.items[lv.items.length - 1];
  const pool = run.types.map(t => [t, (MODS[run.mod]?.t === t ? MODS[run.mod].w : WEIGHT[t]) * (last && last.t === t && t !== 'box' ? 0.35 : 1)]);
  const t = wpick(R, pool);
  const s = t === 'ball' || t === 'basket' ? '00' : wpick(R, SHAPES.map(([s, w], i) => [s, i === 0 ? w * (1 + 1.5 * has(run, 'small')) : w]));
  return rotationsOf(s).some(r => dims(r.cells)[0] <= lv.ew && dims(r.cells)[1] <= lv.h - 1) ? { t, s } : { t, s: '00 10' };
}
export function nextBox(run) {
  const { R } = run, n = run.no++;
  const M = MODS[run.mod] || {}, big = n < 2 ? 0 : n < 6 ? 1 : 2;
  const w = M.big ? 5 : rint(R, 3, 3 + Math.min(2, big)), h = M.big ? rint(R, 4, 5) : rint(R, big ? 3 : 4, 4 + (big > 1 ? 1 : 0));
  const ew = Math.min(w, (M.ew || (n > 5 && R() < 0.3 ? 1 : 2)) + has(run, 'door')), ex = Math.floor(R() * (w - ew + 1));
  const walls = []; if (n > 3 && R() < 0.35) walls.push(`${Math.floor(R() * w)}${rint(R, 1, h - 1)}`);
  const know = run.base + Math.min(run.order.length, Math.floor(n / 2));
  run.fresh = know > run.types.length ? run.order[know - run.base - 1] : null;
  if (run.fresh) run.types.push(run.fresh);
  run.lv = { w, h, ex, ew, walls, items: [], endless: true, brk: (M.brk || 3) + has(run, 'wrap'), show: 3 + has(run, 'eye') * 2 };
  if (run.fresh) run.lv.items.push({ t: run.fresh, s: run.fresh === 'ball' || run.fresh === 'basket' ? '00' : '00 10' }); // 새 짐은 바로 만난다
  feed(run, 0); run.ask = n >= 2 && R() < 0.5 ? makeAsk(run) : null; return run.lv;
}
// 손님의 깜짝 부탁: 어떤 짐 몇 개 · 기울이기 몇 번 안에 · 90% 넘게
function makeAsk(run) {
  const { R } = run, who = Math.floor(R() * 15), r = R();
  if (r < 0.6) {
    const t = run.types[Math.floor(R() * run.types.length)], n = t === 'box' ? 3 : 2, items = run.lv.items;
    for (let miss = n - items.slice(0, 7).filter(i => i.t === t).length, k = 1; miss > 0 && k < 7; k += 2) if (items[k].t !== t) { items[k] = { ...items[k], t, s: t === 'ball' || t === 'basket' ? '00' : items[k].s }; miss--; }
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
export const ASK = 3; // 부탁을 들어주면 받는 힘
const golds = (run, st) => st.placed.filter(p => run.lv.items[p.i]?.gold).length;
export function feed(run, next) { while (run.lv.items.length < next + 9) run.lv.items.push(makeItem(run)); }

export function fill(st) { const { w, h, walls = [] } = st.lv; return Math.min(1, st.placed.reduce((a, p) => a + p.cells.length, 0) / (w * h - walls.length)); }
// 닫을 수 있는 최소 채움: 세 상자마다 조금씩 올라간다
export const need = run => Math.min(0.85, NEED + Math.floor(run.sent / 3) * 0.03) - (has(run, 'early') ? 0.1 : 0) - (MODS[run.mod]?.need || 0);
export const power = (run, st) => run.energy - Math.max(0, st.tilts - has(run, 'free')); // 지금 남은 힘
export const isPerfect = (run, f) => f >= (has(run, 'tape') ? 0.9 : 0.999);
export function gain(run, f) { // 보내면 돌아오는 힘. 상자를 많이 보낼수록 조금씩 줄어든다
  const g = (isPerfect(run, f) ? 7 : f >= 0.88 ? 5 : f >= 0.74 ? 3 : 2) + (MODS[run.mod]?.gain || 0);
  return Math.max(isPerfect(run, f) ? 1 : run.sent < 18 ? 1 : 0, g - Math.floor(run.sent / 5));
}
export function send(run, st) { // 상자 보내기
  const f = fill(st), perfect = isPerfect(run, f), cells = st.placed.reduce((a, p) => a + p.cells.length, 0);
  run.combo = f >= 0.8 ? run.combo + 1 : 0;
  const mult = 1 + Math.min(10, Math.max(0, run.combo - 1)) * 0.2;
  let pts = cells * 10 + Math.round(f * 100); if (perfect) pts += 100 * (1 + has(run, 'gold')); pts = Math.round(pts * mult);
  const gd = golds(run, st), asked = !!run.ask && askState(run, st)[1]; pts += gd * 60 + (asked ? 150 : 0); pts = Math.round(pts * (MODS[run.mod]?.mult || 1));
  const g = gain(run, f) + gd + (asked ? ASK : 0), before = power(run, st);
  run.energy = Math.min(run.max, before + g); run.score += pts; run.sent++; if (perfect) run.perfect++;
  const r = { f, perfect, pts, gain: run.energy - before, combo: run.combo, asked, gold: gd, pick: run.sent % 3 === 0 };
  nextBox(run); return r;
}
export function lose(run, st) { // 유리를 깼거나 상자를 비움
  run.energy = Math.max(0, power(run, st) - LOSS); run.combo = 0; const dead = run.energy <= 0; if (dead) run.over = true; else nextBox(run); return dead;
}
export const canPlace = (run, st) => actions(st).some(a => a.k === 'D' && apply(clone(st), a).ok);
// 더 할 수 있는 게 없나: 힘도 없고, 보낼 수도 없고, 넣을 수도 없음
export const isOver = (run, st) => run.over || (power(run, st) <= 0 && fill(st) < need(run) && !canPlace(run, st) && !(run.skip > 0));
export function choices(run) { // 도구 셋
  const pool = Object.keys(TOOLS).filter(k => has(run, k) < TOOLS[k] && (k !== 'wrap' || run.types.includes('glass') || run.no > 4)), out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(run.R() * pool.length), 1)[0]);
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
