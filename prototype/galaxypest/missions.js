// 은하 방역대 - 오늘의 방역 임무: 날짜마다 3개, 다 채우면 하나에 백신 +15 (연구소 화면에서 확인)
// - 하루 동안 여러 판에 걸쳐 쌓인다 (한 판 기록형인 combo·level 은 그날 최고 값)
// - 날짜는 기기 시간 기준. 날짜가 바뀌면 새 임무 3개
// - 상은 바로 백신 보유량에 더한다 (그 판의 '2배 받기'에는 들어가지 않음)
const Missions = {
  KEY: 'bugbuster.missions',
  REWARD: 15,
  // best: 한 판 기록형 (그날 가장 높은 값)
  POOL: [
    { id: 'kill', goals: [250, 300, 400] },
    { id: 'graze', goals: [80, 100, 150] },
    { id: 'boss', goals: [2, 3] },
    { id: 'stage', goals: [4, 5, 6] },
    { id: 'bomb', goals: [4, 5] },
    { id: 'combo', goals: [40, 60], best: true },
    { id: 'level', goals: [8, 10], best: true },
  ],
  d: { day: '', list: [] },
  dirty: 0,
  today() { const n = new Date(); return `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`; },
  load() {
    try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.KEY) || '{}')); } catch (e) {}
    this.roll();
  },
  save() { this.dirty = 0; try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) {} },
  // 날짜가 바뀌었으면 새 임무: 날짜로 정한 순서라 그날은 몇 번 켜도 같은 임무
  roll() {
    const day = this.today();
    if (this.d.day === day && this.d.list.length) return;
    let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { h = (h * 1103515245 + 12345) >>> 0; return (h >>> 8) / 16777216; };
    const pool = this.POOL.slice(), list = [];
    while (list.length < 3) {
      const m = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
      list.push({ id: m.id, goal: m.goals[Math.floor(rnd() * m.goals.length)], n: 0, done: 0 });
    }
    this.d = { day, list };
    this.save();
  },
  // 판 안에서 부르는 곳: add(누적) / best(한 판 최고 값)
  add(id, k = 1) { this.bump(id, m => { m.n += k; }); },
  best(id, v) { this.bump(id, m => { if (v > m.n) m.n = v; }); },
  bump(id, fn) {
    const m = this.d.list.find(x => x.id === id);
    if (!m || m.done || G.state !== 'play') return;
    if (this.d.day !== this.today()) { this.roll(); return this.bump(id, fn); }
    fn(m);
    if (m.n >= m.goal) {
      m.n = m.goal; m.done = 1;
      Lab.d.vax += this.REWARD; Lab.save();
      toast(t('missionDone', { name: this.label(m), n: this.REWARD }));
      Sound.play('levelup');
      this.save();
    } else if (++this.dirty >= 20) this.save();
  },
  label(m) { return tl('missions')[m.id].replace('{n}', fmt(m.goal)); },
  doneCount() { return this.d.list.filter(m => m.done).length; },
};
Missions.load();

// 연구소 화면 위쪽의 임무 상자
function renderMissions() {
  Missions.roll();
  const all = Missions.doneCount() === Missions.d.list.length;
  $('missionBox').innerHTML = `<div class="mhead"><b>${t('missions')}</b><small>${all ? t('missionAll') : `💉 +${Missions.REWARD} × 3`}</small></div>` +
    Missions.d.list.map(m => {
      const pct = Math.min(100, m.n / m.goal * 100);
      return `<div class="mrow${m.done ? ' done' : ''}"><span>${m.done ? '✅' : '▫️'} ${Missions.label(m)}</span>` +
        `<small>${m.done ? '💉 +' + Missions.REWARD : `${fmt(m.n)} / ${fmt(m.goal)}`}</small><i style="width:${pct}%"></i></div>`;
    }).join('');
}
// 다른 앱으로 나갈 때 진행도 저장
document.addEventListener('visibilitychange', () => { if (document.hidden && Missions.dirty) Missions.save(); });
