// 판 만들기: 상자를 꾸미고, 풀리는지 확인하고, 링크로 보낸다
import { solve, rotationsOf, dims } from './core.js?v=1224005634';
import { icon } from './icons.js?v=1224005634';
const TY = { b: 'box', h: 'heavy', g: 'glass', s: 'soft', o: 'balloon', j: 'sticky', r: 'ball', c: 'cat', k: 'key', u: 'basket', n: 'snow' };
const SH = { 1: '00', 2: '00 10', 3: '00 10 20', L: '00 01 11' };
const tk = t => Object.keys(TY).find(k => TY[k] === t), sk = s => Object.keys(SH).find(k => SH[k] === s);
const MAXI = 12;
export function encode(lv) { return `${lv.w}${lv.h}${lv.ex}${lv.ew}.${lv.walls.join('')}.${(lv.locks || []).join('')}.${lv.items.map(i => tk(i.t) + sk(i.s)).join('')}`; }
export function decode(code) { // 남이 준 주소라 하나하나 확인한다. 이상하면 null
  const m = /^([3-6])([3-6])([0-5])([1-4])\.((?:[0-5]{2}){0,10})\.((?:[0-5]{2}){0,6})\.((?:[bhgsojrckun][123L]){1,12})$/.exec(code || ''); if (!m) return null;
  const [w, h, ex, ew] = m.slice(1, 5).map(Number); if (ex + ew > w) return null;
  const cells = s => [...new Set(s.match(/../g) || [])].filter(c => +c[0] < w && +c[1] < h && +c[1] > 0), walls = cells(m[5]), locks = cells(m[6]).filter(c => !walls.includes(c));
  const items = m[7].match(/../g).map(x => ({ t: TY[x[0]], s: /[run]/.test(x[0]) ? '00' : SH[x[1]] }));
  if (items.some(i => !rotationsOf(i.s).some(r => dims(r.cells)[0] <= ew && dims(r.cells)[1] <= h))) return null;
  return { w, h, ex, ew, walls, locks, items };
}
export function makeMaker(app) {
  const { $, $$, t, save, store, toast, Sound, drawPieceOn } = app;
  let lv = null, ty = 'box', tool = 'wall', best = null, okCode = null;
  const fresh = () => ({ w: 4, h: 4, ex: 0, ew: 2, walls: [], locks: [], items: [{ t: 'box', s: '00 10' }, { t: 'box', s: '00 01 11' }] });
  function open() { lv = decode(save.draft) || fresh(); app.show('maker'); draw(); }
  function changed() { best = null; save.draft = encode(lv); store(); draw(); }
  function draw() {
    $('#mkTitle').textContent = t('maker');
    const cell = Math.min(64, Math.floor((Math.min(innerWidth, 460) - 60) / lv.w), Math.floor((innerHeight - 470) / (lv.h + 0.4)), Math.floor(innerHeight * 0.36 / lv.h)) | 0 || 30;
    let g = ''; for (let x = 0; x < lv.w; x++) g += `<button class="door ${x >= lv.ex && x < lv.ex + lv.ew ? 'on' : ''}" data-d="${x}"></button>`;
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) { const s = '' + x + y; g += `<button class="cell ${lv.walls.includes(s) ? 'wall' : lv.locks.includes(s) ? 'lock' : ''}" data-c="${s}">${lv.locks.includes(s) ? icon('lock', cell * .7) : ''}</button>`; }
    const B = $('#mkBox'); B.style.cssText = `grid-template-columns:repeat(${lv.w},${cell}px);grid-auto-rows:${cell}px`; B.innerHTML = g;
    $('#mkSize').innerHTML = [['w', '↔'], ['h', '↕'], ['ew', icon('door', 22)]].map(([k, n]) => `<span>${n}<button data-z="${k}-">−</button><b>${lv[k]}</b><button data-z="${k}+">+</button></span>`).join('') + ['wall', 'lock'].map(k => `<button class="tl ${tool === k ? 'on' : ''}" data-tl="${k}">${k === 'wall' ? '<canvas width="50" height="50" data-ic="wall"></canvas>' : icon('lock', 24)}</button>`).join('');
    $('#mkItems').innerHTML = lv.items.map((it, i) => `<button data-i="${i}"><canvas width="84" height="84"></canvas><small>${i + 1}</small></button>`).join('') || `<p>${t('mkEmpty')}</p>`;
    $('#mkTypes').innerHTML = Object.values(TY).map(k => `<button class="${k === ty ? 'on' : ''}" data-t="${k}" aria-label="${t(k + '_n')}"><canvas width="72" height="72"></canvas></button>`).join('');
    const shapes = /^(ball|basket|snow)$/.test(ty) ? ['00'] : Object.values(SH);
    $('#mkShapes').innerHTML = shapes.map(s => `<button data-s="${s}"><canvas width="100" height="72"></canvas></button>`).join('');
    $('#mkGo').innerHTML = `<button class="btn" id="mkRand">${icon('redo', 18)} ${t('mkRand')}</button><button class="btn" id="mkPlay">${icon('play', 18)} ${t('mkPlay')}</button><button class="btn main" id="mkShare">${icon('share', 20)} ${t('mkShare')}</button>`;
    $$('#mkItems canvas').forEach((c, i) => drawPieceOn(c, lv.items[i])); $$('#mkTypes canvas').forEach((c, i) => drawPieceOn(c, { t: Object.values(TY)[i], s: '00' }));
    $$('#mkShapes canvas').forEach((c, i) => drawPieceOn(c, { t: ty, s: shapes[i] })); $$('#mkSize canvas').forEach(c => app.drawIcon(c, 'wall', 40));
    const click = (q, f) => $$(q).forEach(b => { b.onclick = () => { Sound.unlock(); Sound.play('click'); f(b); }; });
    click('#mkBox [data-c]', b => { const c = b.dataset.c; if (c[1] === '0') { toast(t('mkTop')); return; } const has = lv.walls.includes(c) || lv.locks.includes(c); lv.walls = lv.walls.filter(x => x !== c); lv.locks = lv.locks.filter(x => x !== c); if (!has) (tool === 'wall' ? lv.walls : lv.locks).length < (tool === 'wall' ? 10 : 6) && (tool === 'wall' ? lv.walls : lv.locks).push(c); changed(); });
    click('#mkBox [data-d]', b => { lv.ex = Math.max(0, Math.min(lv.w - lv.ew, +b.dataset.d - (lv.ew > 2 ? 1 : 0))); changed(); });
    click('#mkSize [data-z]', b => { const k = b.dataset.z.slice(0, -1), d = b.dataset.z.endsWith('+') ? 1 : -1, [lo, hi] = k === 'ew' ? [1, Math.min(4, lv.w)] : [3, 6]; lv[k] = Math.max(lo, Math.min(hi, lv[k] + d)); lv.ew = Math.min(lv.ew, lv.w); lv.ex = Math.min(lv.ex, lv.w - lv.ew); const inn = c => +c[0] < lv.w && +c[1] < lv.h; lv.walls = lv.walls.filter(inn); lv.locks = lv.locks.filter(inn); changed(); });
    click('#mkSize [data-tl]', b => { tool = b.dataset.tl; draw(); });
    click('#mkTypes [data-t]', b => { ty = b.dataset.t; draw(); });
    click('#mkShapes [data-s]', b => { if (lv.items.length >= MAXI) { toast(t('mkFull', { n: MAXI })); return; } lv.items.push({ t: ty, s: b.dataset.s }); changed(); const e = $('#mkItems'); e.scrollLeft = 9999; });
    click('#mkItems [data-i]', b => { lv.items.splice(+b.dataset.i, 1); changed(); });
    click('#mkRand', () => random()); click('#mkPlay', () => check(() => app.playMy({ ...lv, par: best.tilts }, encode(lv), true))); click('#mkShare', () => check(share));
  }
  // 풀리는지 확인한 뒤에만 해 보거나 보낼 수 있다
  function check(then) {
    if (!lv.items.length) { toast(t('mkEmpty')); return; }
    if (!decode(encode(lv))) { toast(t('mkDoor')); return; }
    const code = encode(lv); if (best && okCode === code) return then();
    toast(t('mkChecking')); setTimeout(() => { const s = solve(lv, 40000); if (!s) { Sound.play('bad'); toast(t('mkNo')); return; } best = s; okCode = code; then(); }, 60);
  }
  async function share() {
    const url = `${location.origin}${location.pathname}?m=${encode(lv)}`; app.goal('make');
    try { if (navigator.share) { await navigator.share({ title: t('title'), text: t('mkMsg', { n: best.tilts }), url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast(t('mkCopied')); } catch (e) { prompt(t('mkShare'), url); }
  }
  function random() { // 풀리는 판이 나올 때까지 굴린다
    const R = n => Math.floor(Math.random() * n), kinds = Object.values(TY), t0 = performance.now();
    while (performance.now() - t0 < 1500) {
      const w = 3 + R(3), h = 3 + R(2), ew = Math.min(w - 1, 1 + R(2)), pal = ['box', 'box', kinds[R(kinds.length)], kinds[R(kinds.length)]], q = { w, h, ex: R(w - ew + 1), ew, walls: R(3) ? [] : ['' + R(w) + (1 + R(h - 1))], locks: [], items: [] };
      let area = 0; const want = (w * h - q.walls.length) * (0.7 + Math.random() * 0.25);
      while (area < want - 1 && q.items.length < 8) { const k = pal[R(4)], s = /^(ball|basket|snow)$/.test(k) ? '00' : Object.values(SH)[[0, 1, 1, 2, 3, 3][R(6)]]; q.items.push({ t: k, s }); area += s.split(' ').length; }
      if (q.items.some(i => i.t === 'key')) { const c = '' + R(w) + (1 + R(h - 1)); if (!q.walls.includes(c)) q.locks = [c]; }
      if (!decode(encode(q))) continue; const s = solve(q, 2500); if (!s || s.tilts < 2) continue;
      lv = q; changed(); best = s; okCode = encode(q); toast(t('mkMade', { n: s.tilts })); return;
    }
    toast(t('mkNo'));
  }
  return { open, share: code => { lv = decode(code); best = { tilts: solve(lv, 40000)?.tilts || 0 }; okCode = code; share(); } };
}
