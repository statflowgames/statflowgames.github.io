// 오늘의 목표 3개, 도장 12개(세 단계), 햄스터 모자
import { icon } from './icons.js?v=1224100335';
import { makeFriends } from './friends.js?v=1224100335';
import { hatIcon, setHat, charm } from './art.js?v=1224100335';
export const HATS = [['helmet', 8], ['bow', 10], ['party', 12], ['straw', 14], ['beanie', 16], ['flower', 20], ['chef', 24], ['santa', 28], ['wizard', 34], ['crown', 45]];
const POOL = [[['win', 3], ['three', 2], ['clean', 2]], [['send', 5], ['perfect', 1], ['run', 1], ['pals', 4], ['flash', 1]], [['daily', 1], ['row', 8], ['tilt', 25]]];
const GIFT = 2, ALL = 4;
const STAMPS = [ // 이름, 아이콘, 세 단계
  ['win', 'box', [10, 50, 150]], ['three', 'trophy', [10, 60, 150]], ['clean', 'check', [5, 30, 80]], ['streak', 'fire', [3, 7, 30]],
  ['send', 'truck', [10, 60, 200]], ['perfect', 'gold', [3, 20, 80]], ['far', 'eye', [6, 12, 20]], ['row', 'tape', [20, 150, 600]],
  ['tilt', 'free', [100, 1000, 5000]], ['break', 'wrap', [1, 10, 30]], ['fur', 'house', [3, 12, 24]], ['hat', 'shirt', [1, 5, 10]],
  ['pals', 'pal', [10, 60, 200]], ['crew', 'heart', [2, 4, 5]], ['gift', 'gift', [3, 14, 40]], ['snow', 'ice', [5, 30, 100]], ['duel', 'trophy', [1, 5, 20]], ['make', 'pencil', [1, 5, 15]],
  ['boss', 'boss', [1, 8, 30]], ['fuse', 'f_magnet', [1, 4, 7]], ['friend', 'pal', [3, 9, 17]],
];
const PAY = [3, 5, 10];
// 짐 도감: 담을수록 친해진다. 세 단계를 다 채우면 리본을 단다
const PACK = [20, 100, 300], PACKPAY = [2, 4, 8], RIBBON = { box: '#6cc0ea', heavy: '#ffd34f', glass: '#ff9db4', soft: '#fff3c4', balloon: '#ffd34f', sticky: '#ff8d7a', ball: '#6cc0ea', snow: '#ff8d7a', cat: '#ff7f98', key: '#8a7be8', basket: '#ff8d7a' };

export function makeAlbum(app) {
  const { $, $$, t, save, store, modal, toast, Sound, dayNo, wallet } = app;
  save.cnt ||= {}; save.stamp ||= {}; save.hats ||= {}; save.pack ||= {}; save.packGot ||= {}; setHat(save.hat || null);
  const friends = makeFriends(app);
  const packLv = k => PACK.filter(n => (save.pack[k] || 0) >= n).length;
  const dress = () => { charm.clear(); const s = app.xmasBox?.(); if (s) charm.set('box', s); for (const k in RIBBON) if ((save.packGot[k] || 0) >= 3) charm.set(k, RIBBON[k]); };
  function packed(list) { for (const { t: k } of list) save.pack[k] = (save.pack[k] || 0) + 1; store(); }
  const today = () => { // 날마다 정해지는 목표 세 개
    const d = dayNo(); if (save.goal?.d !== d) save.goal = { d, n: {}, got: {} };
    return POOL.map((P, i) => P[(d * 7 + i * 5 + (d >> 2)) % P.length]);
  };
  function goal(k, n = 1) {
    const G = today(), g = save.goal; save.cnt[k] = (save.cnt[k] || 0) + n;
    const hit = G.find(x => x[0] === k);
    if (hit && !g.got[k]) {
      g.n[k] = Math.min(hit[1], (g.n[k] || 0) + n);
      if (g.n[k] >= hit[1]) {
        g.got[k] = 1; const all = G.every(x => g.got[x[0]]); save.bonus += GIFT + (all ? ALL : 0);
        setTimeout(() => { toast(`✓ ${t('g_' + k, { n: hit[1] })}  ★ +${GIFT + (all ? ALL : 0)}`); Sound.play('buy'); }, 900);
      }
    }
    store();
  }
  const val = { win: () => Object.keys(save.stars).length, three: () => Object.values(save.stars).filter(v => v === 3).length, streak: () => Math.max(save.cnt.streak || 0, save.daily.streak || 0),
    far: () => save.run?.sent || 0, send: () => save.run?.total || 0, perfect: () => save.run?.perfect || 0, crew: () => 1 + Object.keys(save.crews || {}).length, fur: () => Object.keys(save.house).length, hat: () => Object.keys(save.hats).length, fuse: () => Object.keys(save.fuse || {}).length, friend: () => friends.count() };
  const now = k => val[k] ? val[k]() : save.cnt[k] || 0;
  const lvOf = (k, T) => T.filter(x => now(k) >= x).length; // 이룬 단계
  const canClaim = () => friends.canClaim() || Object.keys(RIBBON).some(k => packLv(k) > (save.packGot[k] || 0)) || STAMPS.some(([k, , T]) => lvOf(k, T) > (save.stamp[k] || 0));
  function open(tab = 'goal') {
    const G = today(), g = save.goal;
    const body = tab === 'goal'
      ? `<div class="goals">${G.map(([k, n]) => `<div class="${g.got[k] ? 'done' : ''}"><span>${t('g_' + k, { n })}</span><b>${g.got[k] ? icon('check', 22) : `${g.n[k] || 0}/${n}`}</b><u style="width:${Math.round(100 * (g.n[k] || 0) / n)}%"></u></div>`).join('')}</div><p>${t('goalTip', { n: GIFT, m: ALL })}</p>`
      : tab === 'pal' ? friends.list() : tab === 'book' ? `<div class="stamps book">${Object.keys(RIBBON).map(k => { const n = save.pack[k] || 0, got = save.packGot[k] || 0, l = packLv(k), nx = PACK[Math.min(2, got)];
        return `<button class="s${got}${l > got ? ' can' : ''}${n ? '' : ' hid'}" data-p="${k}"><i><canvas width="110" height="110"></canvas></i><b>${n ? t(k + '_n') : '???'}</b><small>${got >= 3 ? '♥♥♥' : `${Math.min(n, nx)}/${nx}`}</small>${l > got ? `<em>★+${PACKPAY[got]}</em>` : ''}</button>`; }).join('')}</div><p>${t('bookTip')}</p>`
      : `<div class="stamps">${STAMPS.map(([k, ic, T]) => { const l = lvOf(k, T), got = save.stamp[k] || 0, nx = T[Math.min(2, got)], v = now(k);
        return `<button class="s${got}${l > got ? ' can' : ''}" data-s="${k}"><i>${icon(ic, 34)}</i><b>${t('s_' + k)}</b><small>${got >= 3 ? '★★★' : `${Math.min(v, nx)}/${nx}`}</small>${l > got ? `<em>★+${PAY[got]}</em>` : ''}</button>`; }).join('')}</div>`;
    modal(`<div class="tabs2"><button data-tab="goal" class="${tab === 'goal' ? 'on' : ''}">${t('goals')}</button><button data-tab="stamp" class="${tab === 'stamp' ? 'on' : ''}">${t('stamps')}</button><button data-tab="book" class="${tab === 'book' ? 'on' : ''}">${t('book')}</button><button data-tab="pal" class="${tab === 'pal' ? 'on' : ''}">${t('friends')}</button></div>${body}<div class="btns"><button class="btn main" data-a="menu">${t('ok')}</button></div>`);
    $$('#layer [data-tab]').forEach(b => { b.onclick = () => { Sound.play('click'); open(b.dataset.tab); }; });
    if (tab === 'pal') friends.bind();
    $$('#layer [data-p]').forEach(b => { const k = b.dataset.p; app.drawIcon(b.querySelector('canvas'), k, 96); b.onclick = () => {
      const got = save.packGot[k] || 0; if (!save.pack[k]) { Sound.play('bad'); return; }
      if (packLv(k) <= got) { Sound.play('click'); app.showKind(k); return; }
      save.packGot[k] = got + 1; save.bonus += PACKPAY[got]; store(); dress(); Sound.play('buy'); open('book'); $(`#layer [data-p="${k}"]`).classList.add('stampin'); if (got === 2) toast(t('ribbon', { x: t(k + '_n') }));
    }; });
    $$('#layer [data-s]').forEach(b => { b.onclick = () => {
      const k = b.dataset.s, [, , T] = STAMPS.find(s => s[0] === k), got = save.stamp[k] || 0;
      if (lvOf(k, T) <= got) { Sound.play('click'); toast(t('S_' + k, { n: T[Math.min(2, got)] })); return; }
      save.stamp[k] = got + 1; save.bonus += PAY[got]; store(); Sound.play('buy'); open('stamp'); $(`#layer [data-s="${k}"]`).classList.add('stampin');
    }; });
  }
  // 모자 가게 (우리 집에서 연다)
  function closet() {
    modal(`<h2>${t('hats')} <small class="wal">★ ${wallet()}</small></h2><canvas class="ham" width="260" height="300"></canvas><div class="hats">${[['', 0], ...HATS].map(([k, c]) => { const own = !k || save.hats[k], on = (save.hat || '') === k;
      return `<button data-h="${k}" class="${on ? 'on' : own ? '' : 'no'}" aria-label="${k ? t('h_' + k) : t('noHat')}">${k ? hatIcon(k) : icon('trash', 26)}${own ? '' : `<small class="${c <= wallet() ? 'can' : ''}">★${c}</small>`}</button>`; }).join('')}</div><div class="btns"><button class="btn main" data-a="close">${t('ok')}</button></div>`);
    app.drawHam($('#layer .ham'), save.hat ? 'cheer' : 'idle');
    $$('#layer [data-h]').forEach(b => { b.onclick = () => {
      const k = b.dataset.h, c = HATS.find(h => h[0] === k)?.[1] || 0;
      if (k && !save.hats[k]) { if (c > wallet()) { Sound.play('bad'); toast(t('need', { n: c - wallet() })); return; } save.hats[k] = 1; save.spent += c; Sound.play('buy'); } else Sound.play('rot');
      save.hat = k || null; setHat(save.hat); store(); closet(); app.onHat?.();
    }; });
  }
  // 오늘의 선물: 세 번 두드리면 열린다
  function gift() {
    if (save.gift === dayNo()) { toast(t('giftDone')); return; }
    let n = 0; const xmas = app.xmasBox?.() && !save.hats.santa, r = Math.random(), win = r < 0.6 ? 2 : r < 0.88 ? 4 : r < 0.98 ? 7 : 15;
    modal(`<h2>${t('giftDay')}</h2><button id="gbox">${icon('gift', 170)}</button><p>${t('giftTap')}</p>`);
    $('#gbox').onclick = () => {
      const b = $('#gbox'); n++; b.classList.remove('wig'); void b.offsetWidth; b.classList.add('wig'); app.Buzz.go(15); Sound.play(n < 3 ? 'thud' : 'win'); if (n !== 3) return;
      save.gift = dayNo(); save.cnt.gift = (save.cnt.gift || 0) + 1; if (xmas) { save.hats.santa = 1; save.hat = 'santa'; setHat('santa'); app.onHat?.(); } else save.bonus += win; store();
      setTimeout(() => { modal(`<h2>${t(xmas ? 'hiXmas' : 'giftGot')}</h2><canvas class="ham" width="260" height="300"></canvas><p class="gift">${xmas ? t('giftHat') : `★ +${win}`}</p><div class="btns"><button class="btn main" data-a="menu">${t('ok')}</button></div>`); app.drawHam($('#layer .ham'), 'cheer'); }, 420);
    };
  }
  const hatBuyable = () => HATS.some(([k, c]) => !save.hats[k] && c <= wallet());
  return { friends, goal, packed, dress, gift, open, closet, canClaim, hatBuyable, left: () => today().filter(x => !save.goal.got[x[0]]).length };
}
