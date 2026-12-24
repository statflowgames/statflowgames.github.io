// 손님과 친해지기: 부탁을 들어줄수록 하트가 차고, 엽서가 오고, 우리 집에 놀러 온다
import { icon } from './icons.js?v=1224100335';
import { bgUrl, picUrl } from './art.js?v=1224100335';
export const HEARTS = [1, 4, 10], PAY = [2, 4, 8];
const SCENE = [0, 1, 2, 3, 4, 6, 7, 8, 9, 5, 6, 9, 7, 3, 0, 4, 2]; // 손님마다 엽서 배경
export const N = SCENE.length;
export function makeFriends(app) {
  const { $, $$, t, save, store, modal, toast, Sound, dayNo } = app;
  if (!save.fr) { save.fr = {}; for (let i = 0; i < N; i++) if (save.story['b' + i]) save.fr[i] = 1; } // 이미 이사를 끝내 준 손님은 처음부터 친구
  save.frGot ||= {};
  const n = i => save.fr[i] || 0, lv = i => HEARTS.filter(h => n(i) >= h).length, hearts = k => `<span class="hearts">${[1, 2, 3].map(x => `<i class="${x <= k ? 'on' : ''}">♥</i>`).join('')}</span>`;
  const canClaim = () => Array.from({ length: N }, (_, i) => i).some(i => lv(i) > (save.frGot[i] || 0));
  function add(i, k = 1) {
    if (!(i >= 0 && i < N)) return; const a = lv(i); save.fr[i] = n(i) + k; store();
    if (lv(i) > a) setTimeout(() => { toast(t('frUp')); Sound.play('pal'); }, 1300);
  }
  const count = () => Array.from({ length: N }, (_, i) => i).filter(i => lv(i) > 0).length;
  const list = () => `<div class="stamps friends">${Array.from({ length: N }, (_, i) => { const l = lv(i), got = save.frGot[i] || 0;
    return `<button class="s${got}${l > got ? ' can' : ''}${n(i) ? '' : ' hid'}" data-f="${i}">${app.portrait(i)}${hearts(l)}<small>${l >= 3 ? '♥ ' + n(i) : `${n(i)}/${HEARTS[l]}`}</small>${l > got ? `<em>★+${PAY[got]}</em>` : ''}</button>`; }).join('')}</div><p>${t('frTip')}</p>`;
  function bind() {
    $$('#layer [data-f]').forEach(b => { b.onclick = () => {
      const i = +b.dataset.f, got = save.frGot[i] || 0;
      if (!lv(i)) { Sound.play('bad'); toast(t('frNo')); return; }
      if (lv(i) > got) { save.frGot[i] = got + 1; save.bonus += PAY[got]; store(); Sound.play('buy'); toast(`★ +${PAY[got]}`); } else Sound.play('click');
      card(i, save.frGot[i]);
    }; });
  }
  const pic = src => new Promise((ok, no) => { const m = new Image(); m.onload = () => ok(m); m.onerror = no; m.src = src; });
  // 엽서: 하트 1 = 손님, 2 = 해미와 함께, 3 = 금빛 테두리
  async function paint(c, i, k) {
    const g = c.getContext('2d'), W = c.width, H = c.height;
    g.fillStyle = '#fff8ea'; g.fillRect(0, 0, W, H);
    const [bg, who] = await Promise.all([pic(bgUrl(SCENE[i])), pic(picUrl(`client/c${i + 1}_thanks.webp`))]);
    const m = W * 0.045, w = W - m * 2, h = H - m * 2, s = Math.max(w / bg.width, h / (bg.height * 0.55)), sw = w / s, sh = h / s;
    g.save(); g.beginPath(); g.roundRect(m, m, w, h, W * 0.03); g.clip(); g.drawImage(bg, (bg.width - sw) / 2, bg.height * 0.67 - sh * 0.8, sw, sh, m, m, w, h);
    g.fillStyle = 'rgba(255,240,205,.28)'; g.fillRect(m, m, w, h);
    const z = h * (k > 1 ? 0.92 : 1), x = k > 1 ? m + w * 0.02 : (W - z) / 2; g.drawImage(who, x, m + h - z, z, z);
    g.restore();
    if (k > 1) { const q = Object.assign(document.createElement('canvas'), { width: Math.round(h * 0.8), height: Math.round(h * 0.8) }); app.drawHam(q, k > 2 ? 'cheer' : 'carry', undefined, true); g.save(); g.beginPath(); g.roundRect(m, m, w, h, W * 0.03); g.clip(); g.drawImage(q, m + w - h * 0.82, m + h * 0.21); g.restore(); }
    if (k > 2) { g.strokeStyle = '#ffc93c'; g.lineWidth = W * 0.024; g.beginPath(); g.roundRect(m * 0.62, m * 0.62, W - m * 1.24, H - m * 1.24, W * 0.04); g.stroke(); g.strokeStyle = '#fff3c4'; g.lineWidth = W * 0.006; g.stroke(); }
    const r = W * 0.052, X = W - m * 1.7 - r, Y = m * 1.7 + r; // 우표 자리의 하트
    g.save(); g.translate(X, Y); g.rotate(0.1); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-r * 1.15, -r * 1.3, r * 2.3, r * 2.6, r * 0.18); g.fill(); g.strokeStyle = '#e2b88a'; g.lineWidth = 3; g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#ff7f98'; g.beginPath(); g.moveTo(0, r * 0.8); g.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.7, -r * 1.2, 0, -r * 0.35); g.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.5, -r * 0.2, 0, r * 0.8); g.fill(); g.restore();
  }
  function card(i, k) {
    modal(`<canvas class="post" width="840" height="640"></canvas>${hearts(k)}<p class="say">${t((k > 1 ? 'b' : 'a') + i)}</p>${k < 3 ? `<p class="modname">${t(k > 1 ? 'frNext3' : 'frNext2', { n: HEARTS[k] })}</p>` : ''}<div class="btns"><button class="btn" id="postSend">${icon('share', 20)} ${t('mkShare')}</button><button class="btn main" id="postOk">${t('ok')}</button></div>`);
    const c = $('#layer .post'); paint(c, i, k).catch(() => {});
    $('#postOk').onclick = () => { Sound.play('click'); app.openAlbum('pal'); };
    $('#postSend').onclick = () => app.sendPic(c, t('postMsg'), location.origin + location.pathname);
  }
  // 오늘 놀러 온 손님 (친한 손님 중에서 날마다 한 명)
  const visitor = () => { const L = Array.from({ length: N }, (_, i) => i).filter(i => lv(i) > 0); return L.length ? L[(dayNo() * 7 + 3) % L.length] : null; };
  const visited = () => save.visit === dayNo();
  function greet() { // 하루 한 번 인사하면 별 하나와 하트
    const v = visitor(); if (v == null) return 0; if (visited()) return 0; save.visit = dayNo(); save.bonus += 1; save.cnt.visit = (save.cnt.visit || 0) + 1; save.fr[v] = n(v) + 1; store(); return 1;
  }
  return { add, count, list, bind, canClaim, visitor, visited, greet, card, paint, lv };
}
