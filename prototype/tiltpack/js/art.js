// 그림 불러오기와 짐·햄스터 그리기. 그림이 아직 없거나 못 불러오면 false 를 돌려주고, game.js 가 코드 그림으로 대신한다.
import { MAP } from './art-map.js?v=1224005634';
export const ART_V = '1224005634';
const url = f => new URL(`../art/${f}?v=${ART_V}`, import.meta.url).href;
export const picUrl = f => url(f);
export const bgUrl = ch => url(`bg_${ch + 1}.webp`);

const sheet = new Image();
let ready = false;
export const artReady = new Promise(res => {
  sheet.onload = () => { ready = true; res(true); };
  sheet.onerror = () => res(false);
  sheet.src = url('sprites.webp');
});

// 나중에 더 그린 그림 (tools/build_extra.py)
const extra = new Image(), MORE = { snow_1: [0, 0, 160, 160], snowman_1: [176, 0, 160, 160] }; extra.src = url('extra.webp');
export function sprite(g, name, x, y, w, h) {
  if (MORE[name]) { if (!extra.naturalWidth) return false; g.imageSmoothingQuality = 'high'; g.drawImage(extra, ...MORE[name], x, y, w, h); return true; }
  const m = ready && MAP[name]; if (!m) return false;
  g.imageSmoothingQuality = 'high';
  g.drawImage(sheet, m[0], m[1], m[2], m[3], x, y, w, h);
  return true;
}

// 없는 표정은 가장 가까운 표정으로
const ALT = {
  box: { grit: 'shock', scared: 'shock', broken: 'shock' },
  heavy: { slide: 'grit', scared: 'shock', broken: 'shock' },
  glass: { grit: 'idle', shock: 'scared' },
  soft: { grit: 'slide', scared: 'shock', broken: 'shock', blink: 'idle' },
  balloon: { grit: 'slide', scared: 'shock', broken: 'shock' },
  sticky: { grit: 'slide', scared: 'shock', broken: 'shock', blink: 'idle' },
  ball: { grit: 'slide', scared: 'shock', broken: 'shock' },
  cat: { grit: 'slide', scared: 'shock', broken: 'shock' },
  key: { grit: 'shock', scared: 'shock', broken: 'shock' },
  basket: { grit: 'shock', scared: 'shock', broken: 'shock' },
};
const turnCache = new Map();
// 칸 모양 → [그림, 시계 방향 회전 수]
function shapeOf(cells) {
  const key = cells.map(c => c.join('')).sort().join(' ');
  let r = turnCache.get(key); if (r) return r;
  const w = Math.max(...cells.map(c => c[0])) + 1, h = Math.max(...cells.map(c => c[1])) + 1;
  if (w * h === cells.length) r = [String(cells.length), h > w ? 1 : 0, w, h];
  else {
    let base = [[0, 0], [0, 1], [1, 1]];
    for (let k = 0; k < 4 && !r; k++) {
      if (base.every(b => cells.some(c => c[0] === b[0] && c[1] === b[1]))) r = ['L', k, 2, 2];
      base = base.map(([x, y]) => [1 - y, x]);
    }
  }
  turnCache.set(key, r); return r;
}
export function body(g, t, cells, x0, y0, c, turn = 0) {
  if (!ready) return false;
  const s = shapeOf(cells); if (!s || !(MAP[`${t}_${s[0]}`] || MORE[`${t}_${s[0]}`] && extra.naturalWidth)) return false;
  const [n, k, w, h] = s, in_ = c * 0.025;
  const pw = (k % 2 ? h : w) * c - in_ * 2, ph = (k % 2 ? w : h) * c - in_ * 2;
  g.save(); g.translate(x0 + w * c / 2, y0 + h * c / 2); g.rotate(k * Math.PI / 2 + turn);
  sprite(g, `${t}_${n}`, -pw / 2, -ph / 2, pw, ph);
  g.restore(); return true;
}
export function face(g, t, x, y, c, { mood = 'idle', now = 1000, seed = 0 } = {}) {
  if (mood === 'idle' && (now + seed * 1370) % 3900 < 130) mood = 'blink';
  if (t === 'snowman') { y -= c * 0.17; c *= 0.6; } if (t === 'snow' || t === 'snowman') t = 'box';
  return sprite(g, `${t}:${ALT[t]?.[mood] || mood}`, x - c / 2, y - c / 2, c, c);
}
// (x, y) = 발 가운데, w = 몸 너비. 그림은 왼쪽을 본다
export const HAM_BOX = { l: 0.17, r: 0.805, top: 0.06, foot: 0.934 };
// 모자: 동작마다 머리 자리 [x, y, 기울기°], 모자마다 크기
const HEAD = { push_a: [0.492, 0.235, 6], push_b: [0.475, 0.275, 4] }, HAT = { helmet: 0.44, straw: 0.62, party: 0.34, bow: 0.36, crown: 0.36, beanie: 0.44, flower: 0.46, chef: 0.42, wizard: 0.56, santa: 0.46 };
let hat = null;
export const setHat = h => { hat = HAT[h] ? h : null; };
export const hatIcon = h => `<img src="${url(`hat/${h}.webp`)}" alt="" draggable="false" />`;
// 일꾼: 털과 옷 색이 다른 햄스터 (tools/build_crew.py). 3×3칸
const POSES = ['carry', 'cheer', 'idle', 'idle_blink', 'point', 'push_a', 'push_b', 'stuck', 'surprised'], crews = {};
let crew = null;
export function loadCrew(k) { // 그림을 다 받으면 이뤄지는 약속
  if (!k || k === 'ham') return artReady; if (crews[k]) return crews[k].done;
  const c = crews[k] = { im: new Image(), ok: false }; c.done = new Promise(r => { c.im.onload = () => { c.ok = true; r(true); }; c.im.onerror = () => r(false); }); c.im.src = url(`crew/${k}.webp`); return c.done;
}
export const setCrew = k => { crew = k && k !== 'ham' ? k : null; return loadCrew(crew); };
// 짐이 다는 리본: 짐 이름 → 색
export const charm = new Map();
export function hamster(g, pose, x, y, w, flip, who = crew) {
  const s = w / (HAM_BOX.r - HAM_BOX.l);
  g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
  const C = who && crews[who], n9 = POSES.indexOf(pose), hx0 = -s * (HAM_BOX.l + HAM_BOX.r) / 2; let ok;
  if (C?.ok && n9 >= 0) { g.imageSmoothingQuality = 'high'; g.drawImage(C.im, n9 % 3 * 340, Math.floor(n9 / 3) * 340, 340, 340, hx0, -s * HAM_BOX.foot, s, s); ok = true; }
  else ok = sprite(g, `ham:${pose}`, hx0, -s * HAM_BOX.foot, s, s);
  if (ok && hat) {
    const [hx, hy, a] = HEAD[pose] || [0.5, 0.195, 8], n = s * HAT[hat];
    g.translate(s * (hx - (HAM_BOX.l + HAM_BOX.r) / 2), s * (hy - HAM_BOX.foot)); g.rotate(a * Math.PI / 180);
    sprite(g, `hat:${hat}`, -n / 2, -n * 262 / 320, n, n);
  }
  g.restore(); return ok;
}
