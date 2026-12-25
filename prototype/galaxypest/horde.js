// 은하 방역대 - 떼 해충·대발생·황금 해충·폭주(FEVER)·보급 상자 뽑기 (2.0)
// - 떼 해충(fodder): 탄을 쏘지 않는 약한 해충이 무리 지어 내려온다. 쓸어버리는 맛과 경험치 담당
// - 대발생: 구간마다 한 번, 짧은 시간에 떼가 몰려온다
// - 황금 해충: 가끔 지나가고, 놓치기 전에 잡으면 백신과 큰 꽃가루
// - 폭주: 해충을 잡거나 탄을 스치면 게이지(기체 둘레 금색 고리)가 차고, 가득 차면 잠깐 무적 + 모든 무기 가속
const Horde = {
  // 월드마다 떼로 나오는 해충
  TYPE: ['mosquito', 'fly', 'roach', 'gnat', 'mosquito', 'aphid', 'roach', 'termite', 'roach', 'ant'],
  MAX: 70,
  start() { this.t = 0.8; this.burst = 0; this.burstT = 0; this.gold = Math.random() < 0.6 ? rand(7, Run.WAVE_LEN - 7) : 0; this.fillT = 1.5; this.crown = G.sec >= 2 ? rand(6, 11) : 0; this.crown2 = this.crown && Heat.on(13) ? this.crown + 7 : 0; },
  hp() { return 1.25 * (1 + (G.dl || 0) * 0.24) * (1 + 0.05 * (G.p.level - 1)) * DM('hp'); },
  one(x0, y0, o) {
    const key = this.TYPE[G.world] || 'fly', e = spawnEnemy(key, x0, y0, { fodder: true, mute: true });
    Object.assign(e, { x0, y0, a: 0, w: 2, ph: 0, dx: 0, v: 105, spin: 0, small: false, rotate: false, wait: 0, delay: 0 }, o);
    e.v *= 1 + (G.dl || 0) * 0.022; // 뒤로 갈수록 빨리 내려온다
    e.r = Math.max(9, e.def.r * 0.9); e.hp = e.maxHp = this.hp() * (G.daily ? 1.3 : 1);
    return e;
  },
  move(e, dt) {
    e.x0 += e.dx * dt; e.y0 += e.v * dt;
    if (e.x0 < 20 && e.dx < 0 || e.x0 > G.W - 20 && e.dx > 0) e.dx *= -1;
    if (e.spin) { e.x = e.x0 + Math.cos(e.t * e.spin + e.ph) * e.a; e.y = e.y0 + Math.sin(e.t * e.spin + e.ph) * e.a * 0.8; }
    else { e.x = e.x0 + Math.sin(e.t * e.w + e.ph) * e.a; e.y = e.y0; }
  },
  // 떼 모양
  FORM: [
    n => { const m = Math.min(n, 9); for (let i = 0; i < n; i++) Horde.one((i % m + 0.5) * G.W / m, -20 - Math.floor(i / m) * 30 - (i % 2) * 12, { a: 10, ph: i }); },
    n => { const x = rand(110, G.W - 110), w = rand(1.4, 2.2); for (let i = 0; i < n; i++) Horde.one(x, -20 - i * 22, { a: 80, w, ph: -i * 0.28, v: 115 }); },
    n => { const x = rand(110, G.W - 110), h = (n - 1) / 2; for (let i = 0; i < n; i++) Horde.one(x + (i - h) * 22, -20 - Math.abs(i - h) * 18, { v: 125 }); },
    n => { const x = rand(90, G.W - 90), s = Math.random() < 0.5 ? 1.8 : -1.8; for (let i = 0; i < n; i++) Horde.one(x, -70, { spin: s, a: i % 2 ? 52 : 30, ph: i / n * TAU, v: 80 }); },
    n => { for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; Horde.one(s > 0 ? 24 : G.W - 24, -20 - (i >> 1) * 24, { dx: s * 95, v: 95 }); } },
  ],
  wave(n) { if (G.enemies.length > this.MAX) return; this.FORM[(Math.random() * this.FORM.length) | 0](n); },
  size() { return 7 + Math.min(6, Math.floor((G.dl || 0) / 3.5)); },
  // 해충 구간: 계속 + 가운데에 대발생 한 번
  waves(dt) {
    if ((this.t -= dt) <= 0) { this.wave(this.size()); this.t = 2.5 - 0.9 * G.prog; }
    // 화면이 비면 바로 채운다: 강해질수록 떼가 더 빨리 몰려온다
    if ((this.fillT -= dt) <= 0) { let n = 0; for (const e of G.enemies) if (e.y > -90) n++; if (n < 13 + G.sec * 2 + (G.daily ? 4 : 0)) { this.wave(this.size()); this.fillT = 0.8; } else this.fillT = 0.25; }
    if (this.crown && G.stageT > this.crown) { this.crown = 0; this.crownBug(); }
    if (this.crown2 && G.stageT > this.crown2) { this.crown2 = 0; this.crownBug(); }
    if (!this.burst && G.stageT > Run.WAVE_LEN * 0.56) {
      this.burst = 1; this.left = 5 + Math.min(3, G.sec); this.burstT = 0.5;
      text(G.W / 2, G.H * 0.3, t('swarm'), '#ffd23f', 24); Sound.play('warn');
    }
    if (this.left > 0 && (this.burstT -= dt) <= 0) { this.left--; this.burstT = 0.55; this.wave(this.size() + 2); }
    if (this.gold && G.stageT > this.gold) { this.gold = 0; this.goldBug(); }
  },
  // 보스전: 경험치와 폭주 게이지용으로 조금씩
  boss(dt) { if ((this.t -= dt) <= 0) { this.t = 4.2; if (G.enemies.length < 24) this.wave(6); } },
  // 왕관 정예 (섹터 3부터 구간마다 하나): 크고 단단하고, 12초 안에 잡으면 보급 상자
  crownBug() {
    const bugs = WORLDS[G.world].bugs, key = bugs.find(k => ENEMIES[k].elite) || bugs[bugs.length - 1], e = spawnEnemy(key, rand(90, G.W - 90), -40, { crown: true });
    e.r = Math.max(22, e.def.r * 1.4); e.hp = e.maxHp = 70 * (1 + (G.dl || 0) * 0.3) * (1 + 0.04 * (G.p.level - 1)) * DM('hp'); e.x0 = e.x; e.fireT = 2; e.rotate = false; e.wait = 0; e.invul = false; e.ghost = false;
    text(G.W / 2, G.H * 0.26, '👑 → 🎁', '#ffd23f', 22); Sound.play('warn');
  },
  crownMove(e, dt) {
    if (e.t > 12) { e.y -= 150 * dt; if (e.y < -60) e.dead = true; return; }
    if (e.y < 120) e.y += 95 * dt;
    e.x = Math.max(34, Math.min(G.W - 34, e.x0 + Math.sin(e.t * 0.9) * 90));
    if ((e.fireT -= dt * G.fire * 0.55) <= 0 && e.y > 40) { e.fireT = 1.9; const a = Math.atan2(G.p.y - e.y, G.p.x - e.x); for (let i = -2; i <= 2; i++) eShoot(e.x, e.y + 14, a + i * 0.2, 125, { c: '#ffd23f', r: 5 }); e.flash = 0.05; }
  },
  // 황금 해충: 옆에서 들어와 물결치며 지나간다
  goldBug() {
    const s = Math.random() < 0.5 ? 1 : -1, e = spawnEnemy(WORLDS[G.world].bugs[0], s > 0 ? -20 : G.W + 20, rand(110, 190), { gold: true, mute: true, s });
    e.r = 15; e.hp = e.maxHp = 14 * (1 + (G.dl || 0) * 0.22) * DM('hp'); e.y0 = e.y; e.rotate = false; e.wait = 0;
    text(G.W / 2, G.H * 0.24, '✨ 💉 ✨', '#ffd23f', 20); Sound.play('chest');
  },
  goldMove(e, dt) {
    e.x += e.s * 52 * dt; e.y = e.y0 + Math.sin(e.t * 2.4) * 34;
    if (Math.random() < dt * 14) part(e.x + rand(-10, 10), e.y + rand(-10, 10), '#ffd23f', 1, 30, 3, 0.6);
    if (e.t > 3 && (e.x < -30 || e.x > G.W + 30)) e.dead = true;
  },
  goldDead(e) {
    Lab.earn(5, e.x, e.y - 16); ring(e.x, e.y, '#ffd23f', 90); part(e.x, e.y, '#ffd23f', 30, 220, 4); G.shake = Math.max(G.shake, 6);
    for (let i = 0; i < 6; i++) dropItem(e.x, e.y, 'xpBig');
    Sound.play('evolve'); Feats.add('gold');
  },
};

// 보스 필살 공격: 첫 보호막이 깨진 뒤부터 일정 간격으로. 자리를 붉게 예고한 다음 친다
// lane 세로 광선 (두 번에 걸쳐 칸이 바뀐다) · row 가로 광선 · ring 플레이어를 둘러싸고 좁혀 오는 탄 고리(틈 하나)
const Haz = {
  list: [],
  // lane 세로 광선 · row 가로 광선 · ring 조여드는 고리 · mark 쫓아오는 폭격. 세 번에 한 번은 다른 공격을 섞는다
  ALL: ['lane', 'ring', 'row', 'mark'],
  KIND: ['lane', 'ring', 'row', 'mark', 'ring', 'row', 'lane', 'mark', 'lane', null],
  COL: ['#ffb000', '#c77dff', '#ff8c42', '#47e0ff', '#c0cad8', '#b6ff6a', '#ffb347', '#ff9ad8', '#ff5a2a', '#ff5ad8'],
  reset() { this.list = []; this.cd = 3; this.n = 0; },
  update(dt) {
    const B = G.boss, p = G.p;
    if (B && !B.entering && (!B.def.chief || (Heat.on(8) && B.age > 6)) && (G.sec > 0 || D().hp >= 1.5) && B.gi >= 1 && !B.guarded && (this.cd -= dt) <= 0) {
      const own = this.KIND[G.world], k = own && this.n % 3 !== 2 ? own : this.ALL[(this.n + G.world + (own === this.ALL[(this.n + G.world) % 4] ? 1 : 0)) % 4];
      this.n++; this.cd = Heat.on(16) ? 5 : B.enraged || B.gi > 1 ? 6.5 : 8.5; this.cast(k);
    }
    for (const h of this.list) {
      const was = h.t; h.t += dt;
      if (h.k === 'mark' && was < 0 && h.t >= 0) { h.x = p.x; h.y = p.y; Sound.play('warn'); } // 표시가 뜨는 순간의 내 자리를 노린다
      if (h.t < h.warn) continue;
      if (was < h.warn) { if (h.k === 'ring') { this.close(h); h.gone = true; continue; } G.shake = Math.max(G.shake, 7); Sound.play('laser'); }
      if (h.t > h.warn + 0.45) { h.gone = true; continue; }
      if (h.k === 'mark') { if (h.t < h.warn + 0.2 && Math.hypot(p.x - h.x, p.y - h.y) < h.r) hurtPlayer(); continue; }
      if (h.k === 'lane' ? Math.abs(p.x - h.p) < h.w / 2 : Math.abs(p.y - h.p) < h.w / 2) hurtPlayer();
    }
    if (this.list.length) this.list = this.list.filter(h => !h.gone && (G.boss || h.k === 'none'));
  },
  cast(k) {
    const warn = G.diff === 'easy' ? 1.5 : 1.15, c = this.COL[G.world]; Sound.play('warn');
    if (k === 'lane') { const w = G.W / 5, odd = Math.random() < 0.5 ? 0 : 1; for (let i = 0; i < 5; i++) this.list.push({ k, p: (i + 0.5) * w, w: w + 4, t: i % 2 === odd ? 0 : -0.75, warn, c }); }
    else if (k === 'row') { const w = 70, y0 = G.H - 33, a = (Math.random() * 2) | 0; for (let i = 0; i < 5; i++) this.list.push({ k, p: y0 - i * 66, w, t: i % 2 === a ? 0 : -0.75, warn, c }); }
    else if (k === 'mark') for (let i = 0; i < 5; i++) this.list.push({ k, x: G.p.x, y: G.p.y, r: 46, t: -i * 0.42, warn: warn * 0.85, c });
    else this.list.push({ k: 'ring', x: G.p.x, y: G.p.y, a: Math.atan2(G.H * 0.6 - G.p.y, G.W / 2 - G.p.x) + rand(-0.6, 0.6) - 2 / 26 * TAU, r: 150, // 틈은 화면 안쪽으로
      t: 0, warn: warn * 0.8, c });
  },
  close(h) {
    const n = 26, gap = 5;
    for (let i = gap; i < n; i++) { const a = h.a + i / n * TAU; G.eb.push({ r: 5, c: h.c, x: h.x + Math.cos(a) * h.r, y: h.y + Math.sin(a) * h.r, vx: -Math.cos(a) * 82, vy: -Math.sin(a) * 82, a: a + Math.PI, life: 3.4 }); }
  },
};

const Fever = {
  DUR: 7,
  start() { Object.assign(G, { fever: 0, fvG: 0, fvNeed: 135, fevers: 0 }); },
  add(v) { if (G.fever > 0 || G.state !== 'play') return; G.fvG = Math.min(1, G.fvG + v / G.fvNeed); },
  update(dt) {
    const p = G.p;
    if (G.fever > 0) {
      G.fever -= dt;
      const R = 46;
      // 탄을 지울 때마다 남은 시간이 조금씩 준다 (탄막 속에서 오래 버티지 못하게)
      for (const b of G.eb) if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < R * R) { G.score += 10; G.fever -= 0.09; }
      clearBullets(p.x, p.y, R, true);
      if (Math.random() < 0.6) part(p.x + rand(-12, 12), p.y + rand(0, 16), ['#ffd23f', '#ff8c42', '#ffffff'][(Math.random() * 3) | 0], 1, 60, 3, 0.5);
      if (G.fever <= 0) { G.fever = 0; p.inv = Math.max(p.inv, 1.2); ring(p.x, p.y, '#ffd23f', 70); Sound.play('shield'); }
      return;
    }
    // 가득 차면 저절로. 쓸 데가 없을 때(정리 중)는 다음 해충이 나올 때까지 기다린다
    if (G.fvG >= 1 && (G.phase === 'waves' || (G.phase === 'boss' && G.boss && !G.boss.entering))) {
      G.fever = G.phase === 'boss' ? 4 : this.DUR; G.fvG = 0; G.fvNeed = Math.min(700, G.fvNeed * 1.3); G.fevers++;
      G.flash = 0.35; G.shake = 10; ring(p.x, p.y, '#ffd23f', 220); clearBullets(p.x, p.y, 150);
      text(G.W / 2, G.H * 0.34, 'FEVER!!', '#ffd23f', 38); Sound.play('fever'); Feats.add('fever');
    }
  },
  // 폭주 중 몸으로 들이받기
  ram(e) { if ((e.ramT || 0) > G.time) return; e.ramT = G.time + 0.15; G.src = 'fever'; damage(e, 8 + Arms.D(G.p) * 7); part(e.x, e.y, '#ffd23f', 6, 160, 3, 0.3); },
};

// 보급 상자: 진화가 먼저, 없으면 가진 무기·장비가 1·3·5개 오른다 (70/25/5%)
const Chest = {
  open() {
    const p = G.p; if (!p || p.hp <= 0) return;
    const ev = Arms.evolvable(p);
    Sound.play('chest');
    if (ev.length > 1) { G.evoPick = ev; G.pendingLv++; return; }
    if (ev.length) { Arms.evolve(p, ev[0]); return; }
    const r = (G.crand || Math.random)(), n = r < 0.05 ? 5 : r < 0.3 ? 3 : 1, got = [];
    for (let i = 0; i < n; i++) {
      const own = Arms.pool(p).filter(([k, id]) => (k === 'w' ? p.w[id] : p.ps[id])), pick = own.length ? own[((G.crand || Math.random)() * own.length) | 0] : null;
      if (!pick) break;
      const c = Arms.card(pick[0], pick[1]); c.apply(p); p.lv[c.id] = (p.lv[c.id] || 0) + 1;
      got.push({ kind: pick[0], id: pick[1], lv: pick[0] === 'w' ? p.w[pick[1]] : p.ps[pick[1]] });
    }
    if (!got.length) { Lab.earn(5, p.x, p.y - 30); return; }
    got.forEach((g, i) => { g.stop = 0.95 + i * 0.32; });
    G.chestFx = { got, t: 0, end: 1.6 + got.length * 0.32, reel: [...Object.keys(p.w).map(k => 'icon_w_' + k), ...Object.keys(p.ps).map(k => 'icon_p_' + k)] }; G.state = 'chest';
  },
  // 여는 연출 (그동안 게임은 멈춘다). 화면을 누르면 바로 넘어간다
  update(dt) {
    const f = G.chestFx; if (!f) { G.state = 'play'; return; }
    // 돌림판: 아이콘이 돌다가 왼쪽 칸부터 하나씩 멈춘다
    const t0 = f.t; f.t += dt;
    for (const g of f.got) if (t0 < g.stop && f.t >= g.stop) Sound.play(f.got.length > 1 ? 'levelup' : 'select');
    if (f.t < f.got[f.got.length - 1].stop && Math.floor(t0 / 0.08) !== Math.floor(f.t / 0.08)) Sound.play('hit');
    if (f.t >= f.end) this.done();
  },
  // 화면 누르기: 첫 번째는 돌림판을 모두 멈추고, 두 번째는 닫는다
  tap() {
    const f = G.chestFx, last = f.got[f.got.length - 1].stop;
    if (f.t < last) { f.t = last; Sound.play('levelup'); } else if (f.t > last + 0.25) this.done();
  },
  done() {
    const p = G.p, f = G.chestFx; G.chestFx = null; G.state = 'play'; p.inv = Math.max(p.inv, 0.8);
    ring(p.x, p.y, '#ffd23f', 60 + f.got.length * 15);
  },
};
