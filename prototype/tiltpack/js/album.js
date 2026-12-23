// 오늘의 목표 3개, 도장 12개(세 단계), 햄스터 모자
import { icon } from './icons.js?v=1223225540';
import { hatIcon, setHat } from './art.js?v=1223225540';
export const HATS = [['helmet', 8], ['bow', 10], ['party', 12], ['straw', 14], ['beanie', 16], ['flower', 20], ['chef', 24], ['santa', 28], ['wizard', 34], ['crown', 45]];
const POOL = [[['win', 3], ['three', 2], ['clean', 2]], [['send', 5], ['perfect', 1], ['run', 1]], [['daily', 1], ['row', 8], ['tilt', 25]]];
const GIFT = 2, ALL = 4;
const STAMPS = [ // 이름, 아이콘, 세 단계
  ['win', 'box', [10, 50, 150]], ['three', 'trophy', [10, 60, 150]], ['clean', 'check', [5, 30, 80]], ['streak', 'fire', [3, 7, 30]],
  ['send', 'truck', [10, 60, 200]], ['perfect', 'gold', [3, 20, 80]], ['far', 'eye', [6, 12, 20]], ['row', 'tape', [20, 150, 600]],
  ['tilt', 'free', [100, 1000, 5000]], ['break', 'wrap', [1, 10, 30]], ['fur', 'house', [3, 12, 24]], ['hat', 'shirt', [1, 5, 10]],
];
const PAY = [3, 5, 10];

export function makeAlbum(app) {
  const { $, $$, t, save, store, modal, toast, Sound, dayNo, wallet } = app;
  save.cnt ||= {}; save.stamp ||= {}; save.hats ||= {}; setHat(save.hat || null);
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
    far: () => save.run?.sent || 0, send: () => save.run?.total || 0, perfect: () => save.run?.perfect || 0, fur: () => Object.keys(save.house).length, hat: () => Object.keys(save.hats).length };
  const now = k => val[k] ? val[k]() : save.cnt[k] || 0;
  const lvOf = (k, T) => T.filter(x => now(k) >= x).length; // 이룬 단계
  const canClaim = () => STAMPS.some(([k, , T]) => lvOf(k, T) > (save.stamp[k] || 0));
  function open(tab = 'goal') {
    const G = today(), g = save.goal;
    const body = tab === 'goal'
      ? `<div class="goals">${G.map(([k, n]) => `<div class="${g.got[k] ? 'done' : ''}"><span>${t('g_' + k, { n })}</span><b>${g.got[k] ? icon('check', 22) : `${g.n[k] || 0}/${n}`}</b><u style="width:${Math.round(100 * (g.n[k] || 0) / n)}%"></u></div>`).join('')}</div><p>${t('goalTip', { n: GIFT, m: ALL })}</p>`
      : `<div class="stamps">${STAMPS.map(([k, ic, T]) => { const l = lvOf(k, T), got = save.stamp[k] || 0, nx = T[Math.min(2, got)], v = now(k);
        return `<button class="s${got}${l > got ? ' can' : ''}" data-s="${k}"><i>${icon(ic, 34)}</i><b>${t('s_' + k)}</b><small>${got >= 3 ? '★★★' : `${Math.min(v, nx)}/${nx}`}</small>${l > got ? `<em>★+${PAY[got]}</em>` : ''}</button>`; }).join('')}</div>`;
    modal(`<div class="tabs2"><button data-tab="goal" class="${tab === 'goal' ? 'on' : ''}">${t('goals')}</button><button data-tab="stamp" class="${tab === 'stamp' ? 'on' : ''}">${t('stamps')}</button></div>${body}<div class="btns"><button class="btn main" data-a="menu">${t('ok')}</button></div>`);
    $$('#layer [data-tab]').forEach(b => { b.onclick = () => { Sound.play('click'); open(b.dataset.tab); }; });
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
  const hatBuyable = () => HATS.some(([k, c]) => !save.hats[k] && c <= wallet());
  return { goal, open, closet, canClaim, hatBuyable, left: () => today().filter(x => !save.goal.got[x[0]]).length };
}
