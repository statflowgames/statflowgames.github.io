// 은하 방역대 - 방역 연구소: 판마다 모은 백신(💉)으로 방역선을 영구 강화한다
// - 백신은 얻는 즉시 기기에 저장된다 (중간에 앱을 꺼도 그때까지 얻은 건 남음)
// - 얻는 법: 스테이지 클리어 +3, 대장 +3, 보스 +10 (무한 모드 보스 +15), 보스마다 첫 처치 +30, 해충 50마리마다 +1, 엔딩 +50
//   난이도 배율 쉬움 ×0.7 / 보통 ×1 / 어려움 ×1.5 (첫 처치 보너스에는 배율 없음)
// - 연구 효과는 새 판을 시작할 때 newGame 이 Lab.apply 로 붙인다. 판 안의 업그레이드 카드 단계와는 따로 계산
// - 돈으로 팔지 않는다 (결제는 광고 제거 하나뿐)
// - 화면은 '기본 연구 / 고급 연구' 두 칸 (ADV 에 든 것이 고급). '끝없는 연구'는 단계 끝이 없고 비용이 계속 오른다
const Lab = {
  KEY: 'bugbuster.lab',
  VAX_MUL: { easy: 0.7, normal: 1, hard: 1.5, nightmare: 2 },
  // val: 단계별 효과 수치 (문구의 {v} 자리)
  RESEARCH: [
    { id: 'dmg', icon: '💥', cost: [20, 40, 70, 110, 160], val: n => n * 6 },
    { id: 'rate', icon: '⚡', cost: [20, 40, 70, 110, 160], val: n => n * 4 },
    { id: 'magnet', icon: '🧲', cost: [15, 35, 60], val: n => n * 10 },
    { id: 'bomb', icon: '💣', cost: [40, 90, 160], val: n => n },
    { id: 'hp', icon: '❤️', cost: [120, 300], val: n => n },
    { id: 'vaxeff', icon: '🧪', cost: [60, 130, 220], val: n => n * 10 },
    { id: 'xp', icon: '✨', cost: [50, 100, 170, 260], val: n => n * 5 },
    { id: 'reroll', icon: '🎲', cost: [80, 200], val: n => n },
    { id: 'prep', icon: '🎯', cost: [400], val: n => n },
    { id: 'shield0', icon: '🛡️', cost: [300], val: n => n },
    { id: 'drone0', icon: '🐝', cost: [350], val: n => n },
    { id: 'bossdmg', icon: '👑', cost: [90, 180, 300], val: n => n * 6 },
    { id: 'bombpow', icon: '🧨', cost: [70, 150, 250], val: n => n * 30 },
    { id: 'dodge', icon: '⏱️', cost: [80, 180], val: n => +(n * 0.3).toFixed(1) },
    // 끝없는 연구: 단계 끝 없음, 비용 250 → 300 → 350 ...
    { id: 'endless', icon: '♾️', endless: true, cost: [], val: n => n * 2 },
  ],
  ADV: ['reroll', 'prep', 'shield0', 'drone0', 'bossdmg', 'bombpow', 'dodge', 'endless'],
  tab: 0, // 연구소 화면에서 보고 있는 칸 (0 기본, 1 고급)
  d: { vax: 0, lv: {}, boss: {}, v: 0 },
  load() {
    try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.KEY) || '{}')); } catch (e) {}
    // 처음 열 때: 이미 깬 스테이지 수 × 3 을 선물 (업데이트 전부터 하던 사람이 손해 보지 않게)
    if (!this.d.v) {
      this.d.v = 1;
      const done = Math.max(0, Save.unlocked - 1) + (Save.anyCleared() ? 1 : 0);
      this.gift = done * 3;
      this.d.vax += this.gift;
      this.save();
    }
  },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) {} },
  get vax() { return this.d.vax; },
  lv(id) { return this.d.lv[id] || 0; },
  info(id) { return this.RESEARCH.find(r => r.id === id); },
  // 다음 단계 비용 (다 올렸으면 0)
  cost(id) { const r = this.info(id), n = this.lv(id); if (r.endless) return 250 + n * 50; return n < r.cost.length ? r.cost[n] : 0; },
  canBuy(id) { const c = this.cost(id); return c > 0 && this.d.vax >= c; },
  anyBuyable() { return this.RESEARCH.some(r => this.canBuy(r.id)); },
  buy(id) {
    if (!this.canBuy(id)) return false;
    this.d.vax -= this.cost(id); this.d.lv[id] = this.lv(id) + 1; this.save();
    return true;
  },
  // 새 판 시작 때 (자동 보급 뒤에) 연구 효과를 붙인다
  apply(p) {
    p.dmg *= 1 + this.lv('dmg') * 0.06;
    p.haste *= 1 + this.lv('rate') * 0.04;
    p.magnet *= 1 + this.lv('magnet') * 0.1;
    p.bombs += this.lv('bomb');
    p.hpMax += this.lv('hp'); p.hp += this.lv('hp');
    G.rerolls = this.lv('reroll');
    // 출동 준비: 시작하자마자 업그레이드 카드 1장 고르기
    if (this.lv('prep')) { G.prep = true; G.pendingLv++; }
    // 고급 연구
    p.xpMul = 1 + this.lv('xp') * 0.05;
    if (this.lv('shield0')) { p.shieldMax += this.lv('shield0'); p.shield = p.shieldMax; }
    // 지원 드론: 꿀벌 드론 무기 1단계로 시작 (이미 있으면 한 단계 위)
    if (this.lv('drone0')) p.w.drone = Math.min(W_MAX, (p.w.drone || 0) + this.lv('drone0'));
    p.bossMul = 1 + this.lv('bossdmg') * 0.06;
    p.bombMul = 1 + this.lv('bombpow') * 0.3;
    p.dodge = this.lv('dodge') * 0.3;
    p.dmg *= 1 + this.lv('endless') * 0.02;
  },

  // ---- 판 안에서 백신 얻기 ----
  // G.vax: 이번 판에 얻은 양(소수), G.vaxBanked: 그중 이미 저장한 정수
  startRun() { G.vax = 0; G.vaxBanked = 0; G.vaxBonus = 0; G.vaxDoubled = false; },
  earn(n, x, y, raw) {
    if (!G.p) return;
    // 백신 배양기: 보스 첫 처치 보너스(raw)에는 붙지 않음
    const add = raw ? n : n * (this.VAX_MUL[G.diff] || 1) * (1 + this.lv('vaxeff') * 0.1) * (1 + Heat.vax(G.diff, G.heat || 0));
    G.vax += add;
    const whole = Math.floor(G.vax + 1e-6) - G.vaxBanked;
    if (whole > 0) { G.vaxBanked += whole; this.d.vax += whole; this.save(); }
    if (x !== undefined) text(x, y, `+${Math.round(add)} 💉`, '#7fe0ff', 15);
  },
  // 결과 화면 추천: 지금 살 수 있는 가장 싼 연구 (ok), 없으면 백신이 가장 조금 모자란 연구
  recommend() {
    let buy = null, near = null;
    for (const r of this.RESEARCH) {
      const c = this.cost(r.id);
      if (!c) continue;
      if (this.d.vax >= c) { if (!buy || c < buy.c) buy = { r, c, ok: true }; }
      else if (!near || c < near.c) near = { r, c };
    }
    return buy || near;
  },
  // 결과 화면 '백신 2배 받기': 판마다 1번, 그때까지 이번 판에 얻은 만큼 한 번 더
  // 광고 제거를 산 사람은 광고 없이 바로 받는다
  canDouble() { return (G.vaxBanked || 0) > (G.vaxBonus || 0) && (Purchase.adFree || Ads.canRevive()); },
  async double(id) {
    const b = $(id + 'X2');
    if (!b || b.disabled || !this.canDouble()) return;
    b.disabled = true;
    const ok = Purchase.adFree || await Ads.rewarded();
    if (!ok) { b.textContent = t('reviveFail'); return; }
    const n = G.vaxBanked - (G.vaxBonus || 0); // 2배 받고 부활했으면 그 뒤에 번 것만
    G.vaxDoubled = true; G.vaxBonus = G.vaxBanked; this.d.vax += n; this.save();
    Sound.play('levelup'); UI.vax(id); syncLabBtn();
  },
  // 보스(마더 버그 포함) 첫 처치 보너스: 보스마다 한 번 (무한 모드 보스는 제외)
  firstBoss(key, x, y) {
    if (this.d.boss[key]) return;
    this.d.boss[key] = 1;
    this.earn(30, x, y + 22, true);
  },
};
Lab.load();

// ---- 연구소 화면 ----
function openLab() {
  const box = $('labList'); box.innerHTML = '';
  renderMissions();
  $('labVax').textContent = fmt(Lab.vax);
  // 기본 / 고급 칸: 살 수 있는 연구가 있는 칸에 빨간 점
  const inTab = (r, k) => k < 2 && Lab.ADV.includes(r.id) === (k === 1);
  [0, 1, 2].forEach(k => {
    const tb = $(['labTabB', 'labTabA', 'labTabF'][k]);
    tb.classList.toggle('on', Lab.tab === k);
    tb.classList.toggle('dot', k === 2 ? Feats.anyReady() : Lab.RESEARCH.some(r => inTab(r, k) && Lab.canBuy(r.id)));
    tb.onclick = () => { if (Lab.tab !== k) { Lab.tab = k; Sound.play('select'); openLab(); } };
  });
  if (Lab.tab === 2) { renderFeats(box); $('lab').hidden = false; return; }
  const list = Lab.RESEARCH.filter(r => inTab(r, Lab.tab));
  list.forEach(r => {
    const n = Lab.lv(r.id), max = r.endless ? Infinity : r.cost.length, cost = Lab.cost(r.id), [name, desc] = tl('lab')[r.id];
    const v = n >= max ? r.val(n) : n === 0 ? r.val(1) : `${r.val(n)}→${r.val(n + 1)}`;
    const el = document.createElement('div'); el.className = 'labcard' + (n >= max ? ' maxed' : '');
    const dots = r.endless ? `<small>Lv ${fmt(n)}</small>` : Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
    el.innerHTML = `<div class="ic">${r.icon}</div><div class="tx"><div class="nm">${name}</div><div class="dots">${dots}</div>` +
      `<div class="ds">${desc.replace('{v}', v)}</div></div>`;
    const b = document.createElement('button');
    b.className = 'buy';
    if (!cost) { b.textContent = t('labMax'); b.disabled = true; }
    else {
      b.textContent = `💉 ${fmt(cost)}`;
      b.disabled = !Lab.canBuy(r.id);
      if (b.disabled) b.title = t('labNeed', { n: fmt(cost - Lab.vax) });
      b.onclick = () => {
        if (!Lab.buy(r.id)) return;
        Sound.play('levelup');
        openLab();
        const c = box.children[list.indexOf(r)]; if (c) c.classList.add('flash');
        syncLabBtn();
      };
    }
    el.appendChild(b);
    box.appendChild(el);
  });
  $('lab').hidden = false;
}
// 타이틀의 연구소 버튼: 강화할 수 있는 게 있으면 빨간 점
function syncLabBtn() { $('labBtn').classList.toggle('dot', Lab.anyBuyable() || Feats.anyReady()); }
