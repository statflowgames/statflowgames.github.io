// 은하 방역대 - 출동(한 판) 구성 (2.0)
// - 한 판 = 섹터 5개, 약 10분. 섹터마다 월드 하나: [해충 구간(환경 기믹) → 대장] → [해충 구간 → 보스]
// - 섹터 1~4: 열린 월드 중 무작위 (아직 다 안 열었으면 4번째는 처음 가 보는 월드), 섹터 5는 항상 해충 본부(마더 버그)
// - 보스를 처음 잡은 월드가 다음 판부터 열림 (Save.unlocked 를 그대로 씀: 월드 n 보스 → n*3+1)
// - 난이도는 월드가 아니라 '몇 번째 섹터인지'로 정한다 (G.dl: 해충 체력·탄 속도·공격 빈도 계산용)
// - 엔딩 뒤 '계속 방역하기'는 섹터 6부터 끝없이 (월드 무작위, 보스는 처음부터 분노)
const Run = {
  N: 5,
  WAVE_LEN: 20,
  DL: [0, 5, 10, 15, 21],
  BOSS_HP: [520, 1050, 1750, 2500, 3800],
  CHIEF_HP: [90, 230, 400, 600, 820],
  // 중간 섹터부터 시작할 때 채워 주는 레벨과 진화 수 (처음부터 했을 때 그 섹터에 도착하는 평균. 2026-12-24 자동 조종으로 잼)
  START_LV: [1, 10, 15, 20, 23],
  START_EVO: [0, 0, 0, 1, 1],
  // 열린 월드 수 (본부 제외 9개 중). 처음에는 3개
  openCount() { return Math.min(9, Math.max(3, Math.floor((Save.unlocked - 1) / 3))); },
  shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; },
  plan(daily) {
    const n = this.openCount();
    if (daily) return [...this.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], Rng.make(Daily.seed())).slice(0, 4), 9];
    // 첫 판은 쉬운 순서로
    if (!Save.runs) return [0, 1, 2, 3, 9];
    const open = this.shuffle([...Array(n).keys()]);
    return n < 9 ? [...open.slice(0, 3), n, 9] : [...open.slice(0, 4), 9];
  },
  worldAt(s) { while (G.plan.length <= s) G.plan.push((Math.random() * WORLDS.length) | 0); return G.plan[s]; },
  isNewWorld(w) { return w < 9 && w >= this.openCount(); },
  dl(s, part) { return (s < this.N ? this.DL[s] : 21 + (s - 4) * 4) + part * 2; },
  bossHp(s) { return s < this.N ? this.BOSS_HP[s] : 3800 * (1 + 0.3 * (s - 4)); },
  chiefHp(s) { return s < this.N ? this.CHIEF_HP[s] : 820 * (1 + 0.3 * (s - 4)); },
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
  REWARD: 15,
  d: { day: '', best: 0, done: 0, runs: 0 },
  today() { const n = new Date(); return `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`; },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.KEY) || '{}')); } catch (e) {} this.roll(); },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) {} },
  roll() { const day = this.today(); if (this.d.day !== day) { this.d = { day, best: 0, done: 0, runs: 0 }; this.save(); } },
  seed() { let h = 2166136261; for (const ch of 'gpc' + this.today()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; },
  get best() { this.roll(); return this.d.best; },
  // 판이 끝날 때: 기록 저장, 그날 첫 판이면 보상 (돌려준 값: 받은 백신)
  finish(score) {
    this.roll();
    this.d.runs++;
    if (score > this.d.best) this.d.best = score;
    let got = 0;
    if (!this.d.done) { this.d.done = 1; got = this.REWARD; Lab.d.vax += got; Lab.save(); }
    this.save();
    return got;
  },
};
Daily.load();
