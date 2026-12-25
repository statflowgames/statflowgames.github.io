// 은하 방역대 - 출동(한 판) 구성 (2.0)
// - 한 판 = 섹터 5개, 약 10분. 섹터마다 월드 하나: [해충 구간(환경 기믹) → 대장] → [해충 구간 → 보스]
// - 섹터 1~4: 열린 월드 중 무작위 (아직 다 안 열었으면 4번째는 처음 가 보는 월드), 섹터 5는 항상 해충 본부(마더 버그)
// - 보스를 처음 잡은 월드가 다음 판부터 열림 (Save.unlocked 를 그대로 씀: 월드 n 보스 → n*3+1)
// - 난이도는 월드가 아니라 '몇 번째 섹터인지'로 정한다 (G.dl: 해충 체력·탄 속도·공격 빈도 계산용)
// - 엔딩 뒤 '계속 방역하기'는 섹터 6부터 끝없이 (월드 무작위, 보스는 처음부터 분노)
const Run = {
  N: 5,
  WAVE_LEN: 27,
  DL: [0, 5, 10, 15, 21],
  BOSS_HP: [450, 1250, 2800, 5200, 9800],
  CHIEF_HP: [95, 330, 800, 1450, 2200],
  // 중간 섹터부터 시작할 때 채워 주는 레벨과 진화 수 (처음부터 했을 때 그 섹터에 도착하는 평균. 2026-12-24 자동 조종으로 잼)
  START_LV: [1, 10, 15, 20, 23, 26], // 마지막 값은 무한 모드 바로 시작
  START_EVO: [0, 0, 1, 2, 3, 4],
  // 월드 난이도: 0 순함(섹터 1부터) · 1 보통(섹터 2부터) · 2 매움(섹터 3부터). 첫 섹터 운으로 판이 갈리지 않게
  TIER: [0, 0, 1, 0, 2, 1, 2, 0, 2, 3],
  // 섹터 s에 나와도 되는 월드인지
  fits(w, s) { return this.TIER[w] <= s; },
  // 난이도에 맞게 차례를 정한다: 앞 섹터부터 들어갈 수 있는 월드를 뽑는다
  order(list, rnd = Math.random) {
    const pool = this.shuffle(list.slice(), rnd), out = [];
    while (pool.length) { let i = pool.findIndex(w => this.fits(w, out.length)); if (i < 0) i = pool.reduce((a, w, k) => (this.TIER[w] < this.TIER[pool[a]] ? k : a), 0); out.push(pool.splice(i, 1)[0]); }
    return out;
  },
  // 열린 월드 수 (본부 제외 9개 중). 처음에는 3개
  openCount() { return Math.min(9, Math.max(3, Math.floor((Save.unlocked - 1) / 3))); },
  shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; },
  plan(daily) {
    const n = this.openCount();
    if (daily) return [...this.order([0, 1, 2, 3, 4, 5, 6, 7, 8], Rng.make(Daily.seed())).slice(0, 4), 9];
    // 첫 판은 쉬운 순서로
    if (!Save.runs) return [0, 1, 2, 3, 9];
    const open = this.order([...Array(n).keys()]);
    return n < 9 ? [...open.slice(0, 3), n, 9] : [...open.slice(0, 4), 9];
  },
  worldAt(s) { while (G.plan.length <= s) G.plan.push((Math.random() * WORLDS.length) | 0); return G.plan[s]; },
  isNewWorld(w) { return w < 9 && w >= this.openCount(); },
  dl(s, part) { return (s < this.N ? this.DL[s] : 21 + (s - 4) * 4) + part * 2; },
  bossHp(s) { return s < this.N ? this.BOSS_HP[s] : 9800 * (1 + 0.2 * (s - 4)); },
  chiefHp(s) { return s < this.N ? this.CHIEF_HP[s] : 2200 * (1 + 0.2 * (s - 4)); },
  label() { return G.sec < this.N && !G.endless ? `SECTOR ${G.sec + 1}/${this.N}` : `∞ SECTOR ${G.sec + 1}`; },
};

// 정해진 순서의 난수 (오늘의 도전: 그날은 모두 같은 월드 순서·같은 레벨업 카드). 해충 등장은 평소처럼 무작위
const Rng = {
  make(seed) {
    let h = seed >>> 0;
    return () => { h = (h + 0x6D2B79F5) >>> 0; let x = h; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  },
};

// 오늘의 도전: 하루 한 판 기록 + 그날 처음 끝내면 백신 보상
const Daily = {
  KEY: 'bugbuster.daily',
  // 연속으로 온 날마다 커지는 보상 (7일째 뒤에는 다시 1일째부터)
  PAY: [20, 25, 30, 40, 50, 60, 100],
  d: { day: '', best: 0, done: 0, runs: 0, streak: 0, last: '' },
  // 끊기지 않은 연속 일수 (오늘 끝냈거나 어제 끝낸 것)
  get streak() { this.roll(); return this.d.last === this.d.day || this.d.last === this.today(-1) ? this.d.streak || 0 : 0; },
  get REWARD() { return this.PAY[this.streak % 7]; },
  // 오늘의 보급: 그날만 붙는 좋은 효과 두 가지 (문구는 연구소 것을 쓴다)
  MODS: [
    ['dmg', 25, p => { p.dmg *= 1.25; }], ['rate', 25, p => { p.haste *= 1.25; }], ['xp', 40, p => { p.xpMul = (p.xpMul || 1) * 1.4; }],
    ['bossdmg', 40, p => { p.bossMul = (p.bossMul || 1) * 1.4; }], ['bomb', 4, p => { p.bombs = Math.min(9, p.bombs + 4); }], ['hp', 2, p => { p.hpMax += 2; p.hp += 2; }],
    ['shield0', 2, p => { p.shieldMax += 2; p.shield = p.shieldMax; }], ['drone0', 3, p => { p.w.drone = Math.min(W_MAX, (p.w.drone || 0) + 4); }], ['bombpow', 150, p => { p.bombMul = (p.bombMul || 1) * 2.5; }],
  ],
  mods() { return Run.shuffle(this.MODS.slice(), Rng.make(this.seed() + 3)).slice(0, 2); },
  modText() { return this.mods().map(([id, v]) => `${Lab.info(id).icon} ${tl('lab')[id][1].replace('{v}', v)}`); },
  applyMods(p) { for (const m of this.mods()) m[2](p); if (this.curse().hp) { p.hpMax--; p.hp--; } },
  // 오늘의 고비: 보급 두 가지와 함께 붙는 나쁜 효과 하나
  CURSES: [{ id: 'fire', fire: 1.2, icon: '☄️' }, { id: 'fast', fast: 1.25, icon: '💨' }, { id: 'hp', hp: 1, icon: '💔' }],
  curse() { return this.CURSES[(Rng.make(this.seed() + 11)() * 3) | 0]; },
  curseText() { const c = this.curse(); return `${c.icon} ${c.id === 'hp' ? tl('lab').hp[1].replace('+{v}', '−1') : t(c.id === 'fire' ? 'curseFire' : 'curseFast')}`; },
  // 어디까지 갔는지에 따라 나눠 받는다: 섹터 1 = 30%, 섹터 3 = 70%, 끝까지 = 100% + 20
  steps(base) { return [[1, Math.round(base * 0.3)], [3, Math.round(base * 0.7)], [5, base + 20]]; },
  get base() { return this.d.done ? this.PAY[(Math.max(1, this.d.streak) - 1) % 7] : this.REWARD; },
  at: 0, // 도전을 시작한 때: 자정을 넘겨도 그 판은 시작한 날 것으로 계산한다
  today(off = 0) { const n = new Date(this.at || Date.now()); n.setDate(n.getDate() + off); return `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`; },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.KEY) || '{}')); } catch (e) {} this.roll(); },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) {} },
  roll() { const day = this.today(); if (this.d.day !== day) { this.d = { day, best: 0, done: 0, runs: 0, paid: 0, streak: this.d.streak || 0, last: this.d.last || '', gift: this.d.gift || 0, max: Math.max(this.d.max || 0, this.d.streak || 0) }; this.save(); } },
  seed() { let h = 2166136261; for (const ch of 'gpc' + this.today()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; },
  get best() { this.roll(); return this.d.best; },
  // 판이 끝날 때: 기록 저장, 그날 첫 판이면 보상 (돌려준 값: 받은 백신)
  finish(score, secs, cleared, again) {
    this.roll();
    if (!again) this.d.runs++; // 부활한 판은 한 번만 센다
    if (score > this.d.best) this.d.best = score;
    let got = 0;
    // 섹터 1 보스를 잡아야 그날 한 것으로 친다 (연속 기록)
    const base = this.base, due = this.steps(base).reduce((a, [s, v]) => (secs >= s || (s === 5 && cleared) ? v : a), 0);
    if (secs >= 1 && !this.d.done) { this.d.streak = this.streak + 1; this.d.last = this.d.day; this.d.done = 1; this.d.paid = 0; Feats.add('daily'); }
    if (this.d.paid == null) this.d.paid = 999; // 예전 방식으로 이미 다 받은 날
    if (cleared && !this.d.gifted) { this.d.gift = 1; this.d.gifted = this.d.day; } // 끝까지 깨면 다음 보통 출동에 황금 카드 하나
    if (due > this.d.paid) { got = due - this.d.paid; this.d.paid = due; Lab.d.vax += got; Lab.save(); }
    this.save();
    return got;
  },
};
Daily.load();

// 갈림길: 섹터를 깨면 다음 월드를 두 곳 중에서 고른다. 매운 월드일수록 보상이 크다
// 보상: 💉 백신 1.5배 · ✨ 경험치 1.3배 · 🎁 보스 상자 하나 더
const Route = {
  BONUS: ['vax', 'xp', 'chest'], ICON: { vax: '💉 ×1.5', xp: '✨ ×1.3', chest: '🎁 +1' },
  ask(go) {
    G.route = null;
    const s = G.sec + 1, cur = G.plan[s];
    // 오늘의 도전(모두 같은 순서)·본부·무한 모드는 고르지 않는다
    if (G.daily || G.endless || s >= Run.N - 1 || cur == null) { go(); return; }
    const used = new Set(G.plan), alt = [...Array(Run.openCount()).keys()].filter(w => !used.has(w) && Run.fits(w, s));
    // 열린 월드가 적은 초반에는 다음다음 월드와 순서를 바꾸는 선택
    const swap = s + 1 < Run.N - 1 ? G.plan[s + 1] : null, other = alt.length ? alt[(Math.random() * alt.length) | 0] : swap;
    if (other == null) { go(); return; }
    const opts = Run.shuffle([cur, other]).map(w => {
      const n = Run.isNewWorld(w) ? 2 : Run.TIER[w] >= 2 ? 2 : 1, b = {};
      Run.shuffle(this.BONUS.slice()).slice(0, n).forEach(k => { b[k] = 1; });
      return { w, b };
    });
    G.state = 'route';
    UI.showRoute(opts, o => { if (!alt.length && o.w !== cur) G.plan[s + 1] = cur; G.plan[s] = o.w; G.route = o.b; G.state = 'play'; go(); });
  },
};
