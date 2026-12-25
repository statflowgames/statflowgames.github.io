// 은하 방역대 - 업적: 평생 쌓이는 목표. 단계마다 백신을 받고(직접 눌러서 받기), 다음 단계가 이어진다
// 문구는 오늘의 임무 문구(missions)를 되도록 그대로 쓴다 ({n} 자리)
const Feats = {
  KEY: 'bugbuster.feats',
  LIST: [
    { id: 'kill', icon: '🪲', goals: [300, 1000, 3000, 8000, 20000, 50000] },
    { id: 'boss', icon: '👑', goals: [5, 20, 60, 150, 400] },
    { id: 'evo', icon: '🧬', goals: [1, 3, 6, 9] },
    { id: 'clear', icon: '🏁', goals: [1, 3, 10, 30, 70] },
    { id: 'combo', icon: '🔗', goals: [50, 120, 250, 450], best: true },
    { id: 'fever', icon: '🔥', goals: [5, 25, 80, 200] },
    { id: 'gold', icon: '✨', goals: [3, 15, 40, 100] },
    { id: 'nohit', icon: '🛡️', goals: [1, 5, 20, 60] },
    { id: 'graze', icon: '💫', goals: [200, 1000, 4000, 12000] },
    { id: 'daily', icon: '📅', goals: [1, 5, 15, 40] },
    { id: 'dex', icon: '📖', goals: [10, 20, 30, 40], best: true },
  ],
  PAY: [10, 20, 40, 70, 120, 200],
  d: { n: {}, got: {}, evo: {} },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.KEY) || '{}')); } catch (e) {} for (const k of ['n', 'got', 'evo']) this.d[k] = this.d[k] || {}; },
  save() { this.dirty = 0; try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) {} },
  add(id, k = 1) { this.d.n[id] = (this.d.n[id] || 0) + k; this.touch(id); },
  best(id, v) { if (v > (this.d.n[id] || 0)) { this.d.n[id] = v; this.touch(id); } },
  // 목표를 막 넘은 순간에만 알림
  touch(id) {
    const f = this.LIST.find(x => x.id === id), g = f.goals[this.d.got[id] || 0], n = this.d.n[id];
    if (g && n >= g && (this.d.told || {})[id] !== g) {
      this.d.told = Object.assign(this.d.told || {}, { [id]: g });
      toast(`🏅 ${this.label(f, g)} · 💉 +${this.pay(f)}`); Sound.play('levelup'); this.save();
    } else if (++this.dirty >= 40) this.save();
  },
  dirty: 0,
  // 진화 발견
  foundEvo(id) { if (!this.d.evo[id]) { this.d.evo[id] = 1; this.best('evo', Object.keys(this.d.evo).length); this.save(); return true; } return false; },
  label(f, g) { return (tl('feats')[f.id] || tl('missions')[f.id] || '{n}').replace('{n}', fmt(g)); },
  tier(f) { return this.d.got[f.id] || 0; },
  pay(f) { return this.PAY[this.tier(f)]; },
  ready(f) { const g = f.goals[this.tier(f)]; return !!g && (this.d.n[f.id] || 0) >= g; },
  anyReady() { return this.LIST.some(f => this.ready(f)); },
  claim(f) {
    if (!this.ready(f)) return 0;
    const n = this.pay(f); this.d.got[f.id] = this.tier(f) + 1; this.save();
    Lab.d.vax += n; Lab.save(); return n;
  },
  // 가장 가까운 목표 (결과 화면용): 진행 비율이 높은 것
  near() {
    let best = null;
    for (const f of this.LIST) {
      const g = f.goals[this.tier(f)]; if (!g) continue;
      const k = Math.min(1, (this.d.n[f.id] || 0) / g);
      if (!best || k > best.k) best = { f, g, k, n: this.d.n[f.id] || 0 };
    }
    return best;
  },
};
Feats.load();
// 업적이 생기기 전 기록 이어받기: 깬 난이도 수와 도감
for (const [id, n] of [['clear', ['easy', 'normal', 'hard', 'nightmare'].filter(d => Save.isCleared(d)).length], ['dex', Save.count()]]) if (n > (Feats.d.n[id] || 0)) Feats.d.n[id] = n;

// 연구소 화면의 '업적' 칸
function renderFeats(box) {
  // 받을 수 있는 것부터
  Feats.LIST.slice().sort((a, b) => Feats.ready(b) - Feats.ready(a)).forEach(f => {
    const tier = Feats.tier(f), max = tier >= f.goals.length, g = f.goals[Math.min(tier, f.goals.length - 1)], n = Feats.d.n[f.id] || 0, ok = Feats.ready(f);
    const el = document.createElement('div'); el.className = 'labcard feat' + (max ? ' maxed' : ok ? ' ready' : '');
    el.innerHTML = `<div class="ic">${f.icon}</div><div class="tx"><div class="nm">${Feats.label(f, g)}</div><div class="dots">${f.goals.map((_, i) => `<i class="${i < tier ? 'on' : ''}"></i>`).join('')}</div>` +
      `<div class="ds">${fmt(Math.min(n, g))} / ${fmt(g)}</div></div>`;
    const b = document.createElement('button'); b.className = 'buy';
    b.textContent = max ? '🏅' : `💉 +${Feats.pay(f)}`; b.disabled = !ok; b.setAttribute('aria-label', t('claim'));
    b.onclick = () => { if (Feats.claim(f)) { Sound.play('levelup'); openLab(); syncLabBtn(); } };
    el.appendChild(b); box.appendChild(el);
  });
}
// 도감 위쪽의 '무기 진화': 재료(무기 + 짝 장비)는 처음부터 보이고, 해 본 진화는 금색
function renderEvoDex() {
  const L = tl('weapons'), n = Object.keys(Feats.d.evo).length;
  $('evoDex').innerHTML = `<h3>🧬 ${t('evoDex')} <b>${n}</b> / ${WEAPON_IDS.length}</h3>` + WEAPON_IDS.map(id => {
    const ok = Feats.d.evo[id];
    if (!armOpen(id)) return `<div class="evorow"><i>${W_ICON[id]}</i><u></u><i>🔒</i><u></u><div><b>${L[id][0]}</b><small>${t('weaponLock', { n: WORLDS[ARM_LOCK[id] - 1].title })}</small></div></div>`;
    return `<div class="evorow${ok ? ' on' : ''}"><i>${Sprites.iconHtml('w:' + id, W_ICON[id])}</i><u>+</u><i>${Sprites.iconHtml('p:' + EVO[id], P_ICON[EVO[id]])}</i><u>→</u><div><b>${ok ? L[id][2] : '???'}</b><small>${ok ? L[id][3] : `${L[id][0]} Lv 5 + ${tl('passives')[EVO[id]][0]} + 🎁`}</small></div></div>`;
  }).join('') + '<h3>🔗 SYNERGY</h3>' + Object.entries(SYN).map(([k, [a, b]]) => {
    const ok = (Feats.d.syn || {})[k], ic = w => `<i>${Sprites.iconHtml('w:' + w, W_ICON[w])}</i>`;
    return `<div class="evorow${ok ? ' on' : ''}">${ic(a)}<u>+</u>${ic(b)}<u>→</u><div><b>${L[a][2]} + ${L[b][2]}</b><small>${ok ? tl('syn')[k] : '???'}</small></div></div>`;
  }).join('');
}
document.addEventListener('visibilitychange', () => { if (document.hidden && Feats.dirty) Feats.save(); });
