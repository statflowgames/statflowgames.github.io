// 🆕 2026-12-04 출발 때 동료 정하기 — ✏️ 2026-12-07 「달의 궤도」로 새로 만듦 (예전 = 운명의 수레바퀴, 시안 tools/fate-orbit-draft.js)
//   동료는 캠프에서 고르지 않는다. 지도·탑·도전에서 「출발」을 누르면 검은 달 둘레의 궤도 셋이 함께 돌고 차례로 멈춘다.
//   - 멈춘 셋은 저마다 [동료 · 장비 · 빈 달]. 동료 0~2명 (지금 직업 말고 열린 직업 중에서) → 2명이면 주인공까지 셋이서 싸운다
//   - 장비는 같이 온 동료가 낀다 (첫째 무기 · 둘째 갑옷) — 이번 판에서만. 장비 = 그 동료 공격력 +%
//     장비 등급: 1~3장 희귀 · 4~6장 희귀~영웅 · 7~12장 희귀~전설, 강화 +0~+5
//   - 금테(10%): 금테 동료 = 그 동료가 끼는 장비 등급 +1 · 공격력 +15% / 금테 장비 = 등급 +1
//   - 금테 셋 = 달의 축복(1%): 두 동료 모두 최고 등급+1(전설까지) 무기 +5
//   - 셋 다 빈 달(혼자) = 단독 행군: 이기면 금화·경험치 +50% · 주인공 공격력 +10%
//   - 같은 스테이지는 결과가 고정 (Save.data.fate 에 저장 — 앱을 껐다 켜도 같다). 다시 돌리기 1회. 이기면 지운다
//   - 다른 직업이 하나도 안 열렸으면 궤도 없이 바로 출발 (보너스 없음). 훈련장·직업 체험은 늘 혼자
//   전투 쪽: game.js create 에서 cfg.fate → this.allies (Ally 여러 명), ally.js atkMul

const FATE = {
  count: [18, 50, 32],                                  // 동료 0·1·2명 (%)
  gearBy: { 1: [[0, 25], [1, 45], [2, 30]], 2: [[0, 40], [1, 60]] },   // 동료 수별 장비 칸 수 (%)
  gold: 0.10,                                            // 금테
  bless: 0.01,                                           // 금테 셋 = 달의 축복
  rerolls: 1,
  plus: [[0, 30], [1, 25], [2, 18], [3, 12], [4, 9], [5, 6]],
  rarTable(ch) { return ch <= 3 ? [[2, 100]] : ch <= 6 ? [[2, 75], [3, 25]] : [[2, 60], [3, 30], [4, 10]]; },
  power(rar, plus) { return ({ 2: 20, 3: 35, 4: 50 }[rar] || 10) + plus * 4; },   // 장비 하나가 주는 동료 공격력 +%
  goldComp: 15,
  solo: '단독 행군 · 금화·경험치 +50% · 주인공 공격력 +10%',
};
const fatePick = arr => { let r = Math.random() * arr.reduce((a, b) => a + b[1], 0); for (const [v, w] of arr) { r -= w; if (r < 0) return v; } return arr[0][0]; };
const fateShuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const FATE_RAR_COL = [0xfff4d8, 0x7ee07a, 0x6ab0ff, 0xc87aff, 0xff9a3a];
const fateCol = n => '#' + n.toString(16).padStart(6, '0');

// 궤도 셋: rx·ry 크기, n 메달 수, dir 도는 쪽, stop {칸: 멈추는 각도} (90도 = 바로 앞)
const FATE_ORBIT = { cy: 240, k: 0.86, rings: [{ rx: 335, ry: 84, n: 6, dir: 1, stop: { 0: 126 } }, { rx: 212, ry: 46, n: 4, dir: -1, stop: { 1: 90 } }, { rx: 465, ry: 122, n: 8, dir: 1, stop: { 2: 56 } }] };

const FateSlot = {
  gear(k, ch, slot, rar, plus) {
    const tier = Math.min(3, Math.floor((ch - 1) / 2)), g = DB.gear[k];
    return { cls: k, slot, tier, rar, plus, name: rar === 4 ? g.legend[slot].name : g.tiers[slot][tier], aff: [] };
  },
  pool(s) { return HERO_KEYS.filter(k => k !== s.hero && heroOpen(k, s) && typeof RIGS !== 'undefined' && RIGS[k]); },
  roll(s, ch) {
    const pool = this.pool(s), tab = FATE.rarTable(ch), top = tab[tab.length - 1][0];
    let comps, gears, bless = false;
    if (pool.length >= 2 && Math.random() < FATE.bless) {
      bless = true;
      comps = fateShuffle(pool).slice(0, 2).map(k => ({ k, gold: true }));
      gears = [{ rar: Math.min(4, top + 1), gold: true, plus: 5 }];
    } else {
      const n = Math.min(pool.length, fatePick(FATE.count.map((w, i) => [i, w])));
      comps = fateShuffle(pool).slice(0, n).map(k => ({ k, gold: Math.random() < FATE.gold }));
      const ng = n ? fatePick(FATE.gearBy[n]) : 0;
      gears = Array.from({ length: ng }, () => ({ rar: fatePick(tab), gold: Math.random() < FATE.gold, plus: fatePick(FATE.plus) }));
      const all = [...comps, ...gears];
      if (all.length === 3 && all.every(x => x.gold)) gears[gears.length - 1].gold = false;   // 우연한 금테 셋은 축복 확률(1%) 밖이라 막는다
    }
    comps.forEach(c => { c.items = []; });
    if (bless) { comps.forEach(c => c.items.push({ ...this.gear(c.k, ch, 'weapon', gears[0].rar, 5), up: 0 })); gears[0].item = comps[0].items[0]; }
    else gears.forEach(g => {   // 장비가 적은 동료부터 · 첫째 무기, 둘째 갑옷
      const c = comps.reduce((a, b) => (b.items.length < a.items.length ? b : a));
      const up = (g.gold ? 1 : 0) + (c.gold ? 1 : 0), rar = Math.min(4, g.rar + up);
      g.to = c.k;
      g.item = { ...this.gear(c.k, ch, c.items.length ? 'body' : 'weapon', rar, g.plus), up: rar - g.rar };
      c.items.push(g.item);
    });
    comps.forEach(c => { c.power = (c.gold ? FATE.goldComp : 0) + c.items.reduce((a, it) => a + FATE.power(it.rar, it.plus), 0); });
    const syms = [...comps.map(c => ({ t: 'comp', k: c.k, gold: c.gold })), ...gears.map(g => ({ t: 'gear', rar: g.item ? g.item.rar : Math.min(4, g.rar + (g.gold ? 1 : 0)), gold: g.gold, to: g.to, item: g.item }))];
    while (syms.length < 3) syms.push({ t: 'empty' });
    return { n: comps.length, comps, gears, reels: fateShuffle(syms), bless };
  },
  // 전투로 넘길 것만 (cfg.fate)
  pack(out, key) { return { key, solo: out.n === 0, comps: out.comps.map(c => ({ k: c.k, gold: !!c.gold, power: c.power || 0, items: c.items })) }; },
  // 방패 + 칼 (장비 그림이 없을 때)
  gearDoodle(sc, o, x, y, k, col) {
    const gg = sc.add.graphics(); gg.setPosition(x, y).setScale(k);
    const sh = [[-44, -30], [-4, -38], [-4, 14], [-24, 34], [-44, 14]].map(([a, b]) => new Phaser.Geom.Point(a + 10, b));
    gg.fillStyle(0x7a5a30, 1).fillPoints(sh, true).lineStyle(4, 0x2a1a0c).strokePoints(sh, true);
    gg.fillStyle(col, 1).fillCircle(-14, -6, 9);
    gg.lineStyle(11, 0x2a1a0c).lineBetween(-6, 30, 38, -40); gg.lineStyle(7, 0xe8e8f0).lineBetween(-6, 30, 38, -40);
    gg.lineStyle(7, 0xc99a3c).lineBetween(-16, 16, 6, 30); gg.lineStyle(6, 0x6a4a2a).lineBetween(-6, 30, -16, 44);
    o.add(gg);
  },
  moon(sc, x, y, size) {
    if (sc.textures.exists('icon/moon_yellow')) { const im = sc.add.image(x, y, 'icon/moon_yellow'); im.setScale(size / Math.max(im.width, im.height)); return im; }
    const g = sc.add.graphics(); g.fillStyle(0xffe27a, 1).fillCircle(x, y, size / 2); g.fillStyle(0x1c120c, 1).fillCircle(x + size * 0.2, y - size * 0.1, size * 0.4); return g;
  },
  filler(pool, ch) {
    const r = Math.random();
    if (!pool.length || r < 0.34) return { t: 'empty' };
    if (r < 0.67) { const rar = fatePick(FATE.rarTable(ch)), k = pool[Math.floor(Math.random() * pool.length)];
      return { t: 'gear', rar, gold: Math.random() < 0.1, item: this.gear(k, ch, Math.random() < 0.6 ? 'weapon' : 'body', rar, 0) }; }
    return { t: 'comp', k: pool[Math.floor(Math.random() * pool.length)], gold: Math.random() < 0.1 };
  },
  // 출발 → 달의 궤도 → start(cfg + fate). 다른 직업이 없으면 바로 start(cfg)
  //   key: 같은 판을 알아보는 이름 (이야기 = 스테이지·노드, 탑 = 층, 도전 = 이름)
  go(scene, cfg, start) {
    const s = Save.data;
    start = start || (c => scene.scene.start('game', c));
    if (!s || (cfg.def && cfg.def.drill) || cfg.trial || !this.pool(s).length) { start(cfg); return; }
    const key = cfg.def && cfg.def.tower ? 'tower:' + cfg.def.tower : cfg.def && cfg.def.mode ? cfg.def.mode + ':' + (cfg.def.name || '') : `${cfg.stage}:${cfg.node || ''}`;
    const ch = cfg.ch || s.ch || 1, name = cfg.def ? cfg.def.name : STAGES[cfg.stage] ? STAGES[cfg.stage].name : '';
    this.open(scene, key, name, ch, out => start({ ...cfg, fate: this.pack(out, key) }));
  },
  // 이기면 그 판의 결과를 지운다 (다음에 오면 새로 돌린다)
  clear(s, key) { if (s && s.fate && (!key || s.fate.key === key)) delete s.fate; },
  open(scene, key, name, ch, onGo) {
    if (scene._fateOpen) return;   // 출발을 두 번 눌러도 하나만
    scene._fateOpen = true;
    scene.events.once('shutdown', () => { scene._fateOpen = false; });
    const icons = [];   // 장비 메달 = 실제 장비 그림 → 나올 수 있는 동료 직업의 무기·갑옷 아이콘
    for (const k of this.pool(Save.data)) for (const slot of ['weapon', 'body']) for (let r = 2; r <= 4; r++) icons.push(UI.itemIcon(this.gear(k, ch, slot, r, 0)));
    const keys = [...new Set([...HERO_KEYS.map(k => 'portrait/' + k), 'icon/moon_yellow', 'fate/rays', ...icons])].filter(k => MAN[k]);
    Assets.ensure(scene, keys, () => this.build(scene, key, name, ch, onGo));
  },
  // ---- 그림 만들기 (캔버스) ----
  tex(sc, key, w, h, draw) { if (sc.textures.exists(key)) return key; const t = sc.textures.createCanvas(key, w, h); draw(t.getContext(), w, h); t.refresh(); return key; },
  moonTex(sc, gold) {
    return this.tex(sc, gold ? 'orb/moon_gold' : 'orb/moon', 360, 360, (g, w) => {
      const c = w / 2, R = 118;
      let a = g.createRadialGradient(c, c, R * 0.9, c, c, 178);
      a.addColorStop(0, gold ? 'rgba(255,214,110,.75)' : 'rgba(170,190,255,.55)'); a.addColorStop(0.35, gold ? 'rgba(255,180,60,.25)' : 'rgba(120,130,230,.2)'); a.addColorStop(1, 'rgba(90,90,200,0)');
      g.fillStyle = a; g.fillRect(0, 0, w, w);
      g.save(); g.beginPath(); g.arc(c, c, R, 0, 7); g.clip();
      a = g.createRadialGradient(c - 45, c - 50, 10, c, c, R * 1.15);
      const col = gold ? ['#fff3c0', '#f2bf4e', '#8a5418'] : ['#6d6f9c', '#33304f', '#0f0c1c'];
      a.addColorStop(0, col[0]); a.addColorStop(0.5, col[1]); a.addColorStop(1, col[2]); g.fillStyle = a; g.fillRect(0, 0, w, w);
      for (const [x, y, r] of [[-42, -30, 22], [26, -52, 13], [44, 8, 27], [-16, 34, 17], [-68, 24, 12], [14, 72, 20], [-34, 78, 10], [0, -12, 8], [70, -36, 10], [60, 56, 9]]) {
        g.fillStyle = gold ? 'rgba(120,70,10,.30)' : 'rgba(8,6,20,.42)'; g.beginPath(); g.arc(c + x, c + y, r, 0, 7); g.fill();
        g.strokeStyle = gold ? 'rgba(255,248,210,.55)' : 'rgba(170,175,225,.35)'; g.lineWidth = 2.5; g.beginPath(); g.arc(c + x + 1, c + y + 2, r, 0.3, 2.4); g.stroke();
      }
      g.restore();
      g.strokeStyle = gold ? '#fff0b0' : '#c9d2ff'; g.lineWidth = 4; g.beginPath(); g.arc(c, c, R - 1, Math.PI * 0.85, Math.PI * 1.75); g.stroke();   // 달 가장자리 빛
    });
  },
  // 얼굴을 동그랗게 잘라 담은 메달
  discTex(sc, key, ring, inner, portrait) {
    return this.tex(sc, key, 180, 180, (g, w) => {
      const c = w / 2, R = 76;
      let a = g.createRadialGradient(c, c, R * 0.8, c, c, 90); a.addColorStop(0, ring + 'aa'); a.addColorStop(1, ring + '00'); g.fillStyle = a; g.fillRect(0, 0, w, w);
      g.save(); g.beginPath(); g.arc(c, c, R, 0, 7); g.clip();
      a = g.createRadialGradient(c, c - 20, 8, c, c, R); a.addColorStop(0, inner[0]); a.addColorStop(1, inner[1]); g.fillStyle = a; g.fillRect(0, 0, w, w);
      if (portrait && sc.textures.exists(portrait)) { const im = sc.textures.get(portrait).getSourceImage(), s = Math.max(2 * R / im.width, 2 * R / im.height) * 1.08; g.drawImage(im, c - im.width * s / 2, c - R + 4, im.width * s, im.height * s); }
      g.restore();
      g.lineWidth = 9; g.strokeStyle = '#120c18'; g.beginPath(); g.arc(c, c, R, 0, 7); g.stroke();
      g.lineWidth = 5; g.strokeStyle = ring; g.beginPath(); g.arc(c, c, R, 0, 7); g.stroke();
    });
  },
  token(sc, sy) {
    const o = sc.add.container(0, 0); o.sy = sy;
    if (sy.t === 'comp') {
      o.add(sc.add.image(0, 0, this.discTex(sc, `orb/c_${sy.k}_${sy.gold ? 1 : 0}`, sy.gold ? '#ffd34d' : '#cfd8ff', sy.gold ? ['#6a4a18', '#24160a'] : ['#3a3a66', '#15132a'], 'portrait/' + sy.k)));
    } else if (sy.t === 'gear') {
      const col = fateCol(FATE_RAR_COL[sy.rar]);
      o.add(sc.add.image(0, 0, this.discTex(sc, `orb/g_${sy.rar}`, col, ['#2c2440', '#0e0a18'])));
      const ik = sy.item && UI.itemIcon(sy.item);
      if (ik && sc.textures.exists(ik)) {
        const tn = UI.iconTint && UI.iconTint(sy.item, ik), im = sc.add.image(0, 0, tn && typeof MoonW !== 'undefined' ? MoonW.lum(sc, ik) : ik);
        im.setScale(108 / Math.max(im.width, im.height)); if (tn) im.setTint(tn); o.add(im);
      } else this.gearDoodle(sc, o, 0, 0, 1, FATE_RAR_COL[sy.rar]);
      if (sy.item && sy.item.plus) o.add(UI.text(sc, 52, -62, '+' + sy.item.plus, 24, '#ffe27a', { bold: true, st: 5 }).setOrigin(0.5));
    } else {   // 빈 달: 그믐달
      o.add(sc.add.image(0, 0, this.tex(sc, 'orb/empty', 180, 180, (g, w) => {
        const c = w / 2, R = 62; g.fillStyle = 'rgba(20,16,36,.92)'; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
        g.strokeStyle = '#4a4668'; g.lineWidth = 3; g.stroke();
        g.fillStyle = '#7d7aa6'; g.beginPath(); g.arc(c, c, R - 4, Math.PI * 0.5, Math.PI * 1.5); g.bezierCurveTo(c - 34, c - 40, c - 34, c + 40, c, c + R - 4); g.fill();
      })));
    }
    if (sy.gold) o.add(this.moon(sc, sy.t === 'gear' ? -56 : 56, -56, 40));
    return o;
  },
  build(scene, key, stName, ch, onGo) {
    const O = this, s = Save.data, sc = scene, CX = W / 2, M = FATE_ORBIT, CY = M.cy, TAU = Math.PI * 2;
    const st = s.fate && s.fate.key === key ? s.fate : (s.fate = { key, out: null, rerolls: FATE.rerolls });
    const c = sc.add.container(0, 0).setDepth(9000).setScrollFactor(0);
    let closed = false, spinning = false, flash = null;
    c.add(UI.blocker(sc, 0.97));   // 시안처럼 밤하늘만 보이게
    // 밤하늘
    c.add(sc.add.image(CX, H / 2, O.tex(sc, 'orb/sky', 1280, 720, (g, w, h) => {
      const a = g.createRadialGradient(w / 2, 240, 40, w / 2, 260, 640); a.addColorStop(0, 'rgba(62,54,130,.75)'); a.addColorStop(0.5, 'rgba(30,24,70,.45)'); a.addColorStop(1, 'rgba(10,6,24,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h);
      let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(${200 + rnd() * 55 | 0},${205 + rnd() * 50 | 0},255,${0.2 + rnd() * 0.65})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 0.6 + rnd() * 1.5, 0, 7); g.fill(); }
    })));
    c.add(UI.text(sc, CX, 36, '달의 궤도', 40, '#e6ebff', { serif: true, st: 7 }).setOrigin(0.5));
    const sub = UI.fit(UI.text(sc, CX, 74, stName ? tf('{0} · 달빛이 누구를 비출까', stName) : '달빛이 누구를 비출까', 18, '#b9bfe0').setOrigin(0.5), 820); c.add(sub);
    // 궤도 (달과 메달을 앞뒤 순서로 한 통에 담는다)
    const ringG = sc.add.graphics(); c.add(ringG);
    const orbit = sc.add.container(0, 0); c.add(orbit);
    const moon = sc.add.container(CX, CY), mBlack = sc.add.image(0, 0, O.moonTex(sc, false)), mGold = sc.add.image(0, 0, O.moonTex(sc, true)).setAlpha(0);
    moon.add([mBlack, mGold]); moon.dz = 0; orbit.add(moon);
    mBlack.setInteractive(new Phaser.Geom.Circle(180, 180, 120), Phaser.Geom.Circle.Contains).on('pointerup', () => { if (!spinning && !st.out) spin(false); });
    // 앞자리를 비추는 달빛
    const beamTex = O.tex(sc, 'orb/beam', 240, 330, (g, w, h) => {   // 위가 좁고 아래가 넓은 부드러운 달빛
      for (let y = 0; y < h; y += 2) { const k = y / h, half = 34 + 78 * k, a = 0.55 * Math.min(1, k * 4) * Math.min(1, (1 - k) * 5), q = g.createLinearGradient(w / 2 - half, 0, w / 2 + half, 0);
        q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(w / 2 - half, y, half * 2, 2); }
      g.save(); g.translate(w / 2, h - 34); g.scale(1, 0.22); const e = g.createRadialGradient(0, 0, 5, 0, 0, 105); e.addColorStop(0, 'rgba(255,255,255,.8)'); e.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = e; g.fillRect(-120, -120, 240, 240); g.restore();
    });
    const rings = M.rings.map(q => ({ ...q, rot: Math.random() * TAU, prev: 0, v: 0 })), beams = [];
    rings.forEach(q => { for (const i in q.stop) { q.stop[i] = +q.stop[i]; const a = q.stop[i] * Math.PI / 180;
      beams[i] = sc.add.image(CX + Math.cos(a) * q.rx, CY + Math.sin(a) * q.ry + 66, beamTex).setOrigin(0.5, 0.9).setTint(0xbfcaff).setAlpha(0.22).setBlendMode(Phaser.BlendModes.ADD); c.add(beams[i]); } });
    const picksL = sc.add.container(0, 0); c.add(picksL);
    const res = sc.add.container(0, 0); c.add(res);
    const btns = sc.add.container(0, 0); c.add(btns);
    // 확률 (늘 보인다)
    const tab = FATE.rarTable(ch), tot = tab.reduce((a, b) => a + b[1], 0), g1 = FATE.gearBy[1], g2 = FATE.gearBy[2];
    c.add(UI.fit(UI.text(sc, CX, 630, [
      tf('동료 0명 {0}% · 1명 {1}% · 2명 {2}%  ·  금테(등급 +1) {3}%  ·  금테 셋 달의 축복 {4}%', FATE.count[0], FATE.count[1], FATE.count[2], Math.round(FATE.gold * 100), FATE.bless * 100),
      tf('장비: 동료 1명이면 0개 {0}% · 1개 {1}% · 2개 {2}%  ·  2명이면 0개 {3}% · 1개 {4}%', g1[0][1], g1[1][1], g1[2][1], g2[0][1], g2[1][1]),
      tf('장비 등급({0}장): {1}  ·  강화 +0~+5  ·  셋 다 빈 달이면 단독 행군 보너스', ch, tab.map(([r, w]) => `${tr(RARITY[r].ko)} ${Math.round(w / tot * 100)}%`).join(' · ')),
    ].join('\n'), 14, '#9aa0c0', { align: 'center', ls: 2 }).setOrigin(0.5, 0), 900));

    const pool = O.pool(s), R = { dim: 1 };
    let toks = [], picks = [], lastIdx = null;
    const fill = out => {   // 궤도마다 결과 + 나머지
      toks.forEach(t => t.destroy()); toks = [];
      rings.forEach((q, qi) => {
        const want = out ? Object.keys(q.stop).map(i => ({ sy: out.reels[i], i: +i })) : [], rest = () => ({ sy: O.filler(pool, ch), i: -1 });
        let list = want.slice(); while (list.length < q.n) list.push(rest());
        list = fateShuffle(list);
        list.forEach(({ sy, i }, j) => { const t = O.token(sc, sy); t.pick = i; t.q = q; t.a = j * TAU / q.n; orbit.add(t); toks.push(t); });
      });
    };
    const place = () => {
      ringG.clear();
      for (const q of rings) ringG.lineStyle(2, 0x8f9be8, 0.35 * (0.4 + 0.6 * R.dim)).strokeEllipse(CX, CY, q.rx * 2, q.ry * 2, 72);
      for (const t of toks) {
        const q = t.q, th = q.rot + t.a, sn = Math.sin(th), d = (sn + 1) / 2;
        t.x = CX + Math.cos(th) * q.rx; t.y = CY + sn * q.ry; t.dz = sn * q.ry; t.setScale((0.36 + 0.36 * d) * M.k).setAlpha((0.45 + 0.55 * d) * R.dim);
        const k = Math.min(1, Math.abs(q.v) / 9);   // 빠를수록 밝은 꼬리
        if (k <= 0.05 || t.sy.t === 'empty') continue;
        const len = 0.42 * k * Math.sign(q.v), col = t.sy.gold ? 0xffd34d : t.sy.t === 'gear' ? FATE_RAR_COL[t.sy.rar] : 0xaab6ff;
        for (let i = 0; i < 7; i++) {
          const a0 = th - len * i / 7, a1 = th - len * (i + 1) / 7;
          ringG.lineStyle((20 + 12 * Math.sin(a0)) * (1 - i / 7) * M.k, col, 0.3 * k * (1 - i / 7)).lineBetween(CX + Math.cos(a0) * q.rx, CY + Math.sin(a0) * q.ry, CX + Math.cos(a1) * q.rx, CY + Math.sin(a1) * q.ry);
        }
      }
      orbit.sort('dz');
    };
    const fast = on => { sc.tweens.timeScale = on ? 3 : 1; sc.time.timeScale = on ? 3 : 1; };   // 도는 중에 화면을 누르면 3배로
    const onTap = () => { if (spinning) fast(true); };
    sc.input.on('pointerdown', onTap);
    const tick = (time, dt) => {
      if (closed) return;
      const h = Math.max(0.001, dt / 1000);
      for (const q of rings) { if (!spinning) q.rot += h * q.dir * (st.out ? 0.12 : 0.28); q.v = (q.rot - q.prev) / h; q.prev = q.rot; }   // 쉬는 동안 천천히 돈다
      moon.y = CY + Math.sin(time / 900) * 3;
      if (spinning && toks.length) {   // 하나가 앞을 지날 때마다 톡
        const q = rings[rings.length - 1], idx = Math.floor((q.rot - Math.PI / 2) / (TAU / q.n));
        if (idx !== lastIdx) { lastIdx = idx; SFX.ui && SFX.ui('ui_tap'); }
      }
      place();
    };
    sc.events.on('update', tick);
    const close = () => { if (closed) return; closed = true; fast(false); sc.input.off('pointerdown', onTap); sc.events.off('update', tick); sc._fateOpen = false; sc.tweens.killTweensOf([R, ...rings, ...beams, moon, mGold, ...toks, ...picks]); c.destroy(); };
    c.once('destroy', () => { if (!closed) { if (sc.tweens && sc.time) fast(false); if (sc.input) sc.input.off('pointerdown', onTap); } closed = true; sc.events.off('update', tick); });

    const drawBtns = () => {
      btns.removeAll(true); if (spinning) return;
      if (!st.out) btns.add(UI.button(sc, CX, 572, '궤도 돌리기', () => spin(false), { w: 270, h: 62, size: 27, col: 0x3a3f8a }));
      else {
        if (st.rerolls > 0) btns.add(UI.button(sc, CX - 150, 590, tf('다시 돌리기 ({0}회)', st.rerolls), () => spin(true), { w: 250, h: 54, size: 21, col: 0x2a2a4a }));
        btns.add(UI.button(sc, CX + (st.rerolls > 0 ? 150 : 0), 590, '전투 시작', () => { const out = st.out; close(); onGo(out); }, { w: 250, h: 58, size: 24 }));
      }
    };
    c.add(UI.button(sc, CX + 560, 44, '취소', () => { if (!spinning) close(); }, { w: 96, h: 42, size: 18, col: 0x2a2a4a }));

    const label = sy => sy.t === 'comp' ? tf('{0} 합류!', DB.heroes[sy.k].name) : sy.t === 'gear' ? (sy.to ? tf('→ {0}', DB.heroes[sy.to].name) : '장비!') : '빈 달';
    const labelCol = sy => sy.t === 'comp' ? (sy.gold ? '#ffe27a' : '#fff4d8') : sy.t === 'gear' ? fateCol(FATE_RAR_COL[sy.rar]) : '#8b88b0';
    const spin = re => {
      if (spinning || closed) return;
      if (re) { if (st.rerolls <= 0) return; st.rerolls--; }
      spinning = true; res.removeAll(true); picksL.removeAll(true); picks = []; drawBtns(); sub.setVisible(true);
      if (flash) { flash.destroy(); flash = null; }
      sc.tweens.add({ targets: mGold, alpha: 0, duration: 300 }); sc.tweens.add({ targets: moon, scale: 1, duration: 300 });
      const out = st.out = O.roll(s, ch);
      Save.write();
      fill(out); R.dim = 1; SFX.ui && SFX.ui('chest_open');
      beams.forEach(b => b.setTint(0xbfcaff)); sc.tweens.add({ targets: [...new Set(beams)], alpha: 0.35, duration: 300 });
      // 살짝 뒤로 당겼다가 힘차게
      rings.forEach(q => sc.tweens.add({ targets: q, rot: q.rot - 0.22 * q.dir, duration: 240, ease: 'Sine.easeOut' }));
      sc.time.delayedCall(250, () => together(out));
    };
    const isTense = out => out.bless || (out.reels[0].t !== 'empty' && out.reels[1].t !== 'empty');
    const turnTo = (q, t, i, turns, dur, ease, done) => {   // t 가 칸 i 의 달빛 자리에 오도록 turns 바퀴 넘게 돌린다
      let target = q.stop[i] * Math.PI / 180 - t.a; const min = q.rot + q.dir * turns * TAU;
      target += (q.dir > 0 ? Math.ceil((min - target) / TAU) : Math.floor((min - target) / TAU)) * TAU;
      sc.tweens.add({ targets: q, rot: target, duration: dur, ease, onComplete: done });
    };
    const pulse = b => { b.setTint(0xffe2a0); sc.tweens.add({ targets: b, alpha: { from: 0.3, to: 0.75 }, yoyo: true, repeat: -1, duration: 260 }); };
    // 세 궤도가 같이 출발해 차례로 멈춘다 (앞의 두 칸이 다 차면 마지막 궤도를 더 오래)
    const together = out => {
      if (closed) return;
      const tok = i => toks.find(x => x.pick === i); let left = 3;
      const got = (i, t) => { if (closed) return; hold(i, t); if (--left === 0) sc.time.delayedCall(t.sy.t === 'empty' ? 260 : 520, () => gather(out)); };
      const tense = isTense(out), dur = [1500, 2050, tense ? 3500 : 2600], turns = [0.9, 1.4, tense ? 2 : 1.4];
      rings.forEach(q => { const i = +Object.keys(q.stop)[0], t = tok(i); turnTo(q, t, i, turns[i], dur[i], i === 2 && tense ? 'Quart.easeOut' : 'Cubic.easeOut', () => { got(i, t); if (i === 1 && tense && !closed) pulse(beams[2]); }); });
    };
    const light = (b, sy) => { sc.tweens.killTweensOf(b); b.setTint(sy.gold ? 0xffd34d : sy.t === 'gear' ? FATE_RAR_COL[sy.rar] : 0xbfcaff).setAlpha(sy.t === 'empty' ? 0.3 : 0.95); sc.tweens.add({ targets: b, alpha: 0.25, duration: 620 }); };
    const hold = (i, t) => {   // 그 자리에서 튀어나와 빛난다
      const sy = t.sy; toks = toks.filter(x => x !== t); orbit.remove(t); picksL.add(t); picks[i] = t; t.setAlpha(1); light(beams[i], sy);
      if (sy.t !== 'empty') { SFX.ui && SFX.ui('ui_equip'); burst(t.x, t.y, sy); }
      sc.tweens.add({ targets: t, scale: sy.t === 'empty' ? 0.66 : 0.94, duration: 240, ease: 'Back.easeOut' });
      res.add(UI.fit(UI.text(sc, t.x, t.y + (sy.t === 'empty' ? 62 : 86), label({ ...sy, to: null }), 18, labelCol(sy), { bold: true, st: 5 }).setOrigin(0.5), 170));
    };
    const burst = (x, y, sy) => {
      const col = sy.gold ? 0xffd34d : sy.t === 'gear' ? FATE_RAR_COL[sy.rar] : 0xcfd8ff;
      for (let i = 0; i < 2; i++) { const g = sc.add.circle(x, y, 60).setStrokeStyle(5 - i * 2, col, 0.9); g.isFilled = false; picksL.addAt(g, 0); sc.tweens.add({ targets: g, scale: 2 + i * 0.7, alpha: 0, duration: 480 + i * 160, ease: 'Cubic.easeOut', onComplete: () => g.destroy() }); }
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, p = sc.add.circle(x, y, 2 + i % 3, col); picksL.add(p); sc.tweens.add({ targets: p, x: x + Math.cos(a) * (90 + i % 4 * 18), y: y + Math.sin(a) * (60 + i % 3 * 16), alpha: 0, duration: 520, ease: 'Cubic.easeOut', onComplete: () => p.destroy() }); }
    };
    const GX = [CX - 210, CX, CX + 210], GY = 322;
    const gather = out => {   // 셋이 달 앞으로 모인다
      if (closed) return;
      res.removeAll(true); sc.tweens.killTweensOf(beams); sc.tweens.add({ targets: [...new Set(beams)], alpha: 0, duration: 250 });
      sc.tweens.add({ targets: R, dim: 0.16, duration: 420 });
      picks.forEach((t, i) => sc.tweens.add({ targets: t, x: GX[i], y: GY, scale: t.sy.t === 'empty' ? 0.72 : 1, duration: 420, delay: i * 70, ease: 'Back.easeOut' }));
      sc.time.delayedCall(480, () => { if (closed) return; spinning = false; fast(false); show(out, true); });
    };
    const show = (out, anim) => {
      res.removeAll(true);
      out.reels.forEach((sy, i) => { const t = UI.fit(UI.text(sc, GX[i], GY + 98, label(sy), 20, labelCol(sy), { bold: true, st: 5 }).setOrigin(0.5), 200); res.add(t); });
      if (out.n === 0) res.add(UI.fit(UI.text(sc, CX, 490, FATE.solo, 20, '#ffd38a', { bold: true, st: 4 }).setOrigin(0.5), 900));
      const BX = out.n === 2 ? [CX - 170, CX + 170] : [CX];
      out.comps.forEach((cp, j) => O.compCard(sc, res, BX[j], cp, anim));
      if (out.bless) bless(anim);
      else if (anim && out.comps.some(x => x.items.some(it => it.rar >= 4))) { sc.cameras.main.flash(220, 200, 210, 255); SFX.jingle && SFX.jingle('jgl_legendary'); }
      else if (anim && out.comps.some(x => x.items.some(it => it.rar >= 3))) SFX.jingle && SFX.jingle('jgl_rank_s');
      drawBtns();
    };
    const bless = anim => {   // 달의 축복: 검은 달이 금빛으로 물든다
      sub.setVisible(false); mGold.setAlpha(0); sc.tweens.add({ targets: mGold, alpha: 1, duration: anim ? 900 : 1 }); sc.tweens.add({ targets: moon, scale: 1.12, duration: 900, ease: 'Sine.easeOut' });
      flash = sc.add.container(0, 0); c.addAt(flash, c.getIndex(ringG));
      const rays = sc.add.image(CX, CY, 'fate/rays').setTint(0xffd98a).setAlpha(0.4).setScale(0.95).setBlendMode(Phaser.BlendModes.ADD); flash.add(rays); sc.tweens.add({ targets: rays, angle: 360, duration: 16000, repeat: -1 });
      const t = UI.text(sc, CX, 76, '달의 축복', 34, '#ffe27a', { serif: true, bold: true, st: 8 }).setOrigin(0.5); flash.add(t);
      if (anim) { sc.cameras.main.flash(420, 255, 236, 180); SFX.jingle && SFX.jingle('jgl_legendary'); t.setScale(0.4); sc.tweens.add({ targets: t, scale: 1, duration: 480, ease: 'Back.easeOut' }); }
    };
    fill(null); rings.forEach(q => { q.prev = q.rot; });
    if (st.out) { R.dim = 0.16; beams.forEach(b => b.setAlpha(0)); picks = st.out.reels.map((sy, i) => { const t = O.token(sc, sy).setPosition(GX[i], GY).setScale(sy.t === 'empty' ? 0.72 : 1); picksL.add(t); return t; }); show(st.out, false); }
    else drawBtns();
    place();
    if (typeof AppLife !== 'undefined') AppLife.modal(sc, c, close);
    c.each(o => o.setScrollFactor && o.setScrollFactor(0));
    return c;
  },
  // 동료 한 명: 이름 · 공격력 · 낀 장비
  compCard(sc, layer, x, cp, anim) {
    const k = sc.add.container(x, 0); layer.add(k);
    k.add(UI.fit(UI.text(sc, 0, 478, tf('{0}{1} · 동료 공격력 +{2}%', cp.gold ? '★ ' : '', DB.heroes[cp.k].name, cp.power), 17, cp.gold ? '#ffe27a' : '#9ae0ff', { bold: true, st: 4 }).setOrigin(0.5), 320));
    if (!cp.items.length) { k.add(UI.text(sc, 0, 514, '장비 없이 합류', 15, '#a89a88').setOrigin(0.5)); }
    cp.items.forEach((it, i) => {
      const ix = (i - (cp.items.length - 1) / 2) * 150;
      const sl = UI.itemSlot(sc, ix - 46, 520, it, 52); k.add(sl);
      k.add(UI.fit(UI.text(sc, ix - 14, 506, it.name, 14, RARITY[it.rar].col, { bold: true, st: 3 }), 104));
      k.add(UI.fit(UI.text(sc, ix - 14, 524, tf('{0} +{1}{2}', RARITY[it.rar].ko, it.plus, it.up ? tf(' (금테 +{0})', it.up) : ''), 13, '#e8dcc8'), 104));
    });
    if (anim) { k.setAlpha(0); sc.tweens.add({ targets: k, alpha: 1, duration: 260 }); }
  },
};
window.FateSlot = FateSlot; window.FATE = FATE;
