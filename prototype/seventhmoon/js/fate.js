// 🆕 2026-12-04 운명의 수레바퀴 — 게임에 넣음 (시안 tools/fate-slot-draft.js 2차·그림 적용판에서 옮김)
//   동료는 이제 캠프에서 고르지 않는다. 지도·탑·도전에서 「출발」을 누르면 수레바퀴 3칸이 돈다.
//   - 칸마다 [동료 · 장비 · 꽝]. 동료 0~2명 (지금 직업 말고 열린 직업 중에서) → 2명이면 주인공까지 셋이서 싸운다
//   - 장비는 같이 온 동료가 낀다 (첫째 무기 · 둘째 갑옷) — 이번 판에서만. 장비 = 그 동료 공격력 +%
//     장비 등급: 1~3장 희귀 · 4~6장 희귀~영웅 · 7~12장 희귀~전설, 강화 +0~+5
//   - 금테(10%): 금테 동료 = 그 동료가 끼는 장비 등급 +1 · 공격력 +15% / 금테 장비 = 등급 +1
//   - 금테 셋 = 잭팟(1%): 두 동료 모두 최고 등급+1(전설까지) 무기 +5
//   - 꽝꽝꽝(혼자) = 단독 행군: 이기면 금화·경험치 +50% · 주인공 공격력 +10%
//   - 같은 스테이지는 결과가 고정 (Save.data.fate 에 저장 — 앱을 껐다 켜도 같다). 다시 돌리기 1회. 이기면 지운다
//   - 다른 직업이 하나도 안 열렸으면 수레바퀴 없이 바로 출발 (보너스 없음). 훈련장·직업 체험은 늘 혼자
//   전투 쪽: game.js create 에서 cfg.fate → this.allies (Ally 여러 명), ally.js atkMul

const FATE = {
  count: [18, 50, 32],                                  // 동료 0·1·2명 (%)
  gearBy: { 1: [[0, 25], [1, 45], [2, 30]], 2: [[0, 40], [1, 60]] },   // 동료 수별 장비 칸 수 (%)
  gold: 0.10,                                            // 금테
  jackpot: 0.01,                                         // 금테 셋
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

const FateSlot = {
  gear(k, ch, slot, rar, plus) {
    const tier = Math.min(3, Math.floor((ch - 1) / 2)), g = DB.gear[k];
    return { cls: k, slot, tier, rar, plus, name: rar === 4 ? g.legend[slot].name : g.tiers[slot][tier], aff: [] };
  },
  pool(s) { return HERO_KEYS.filter(k => k !== s.hero && heroOpen(k, s) && typeof RIGS !== 'undefined' && RIGS[k]); },
  roll(s, ch) {
    const pool = this.pool(s), tab = FATE.rarTable(ch), top = tab[tab.length - 1][0];
    let comps, gears, jackpot = false;
    if (pool.length >= 2 && Math.random() < FATE.jackpot) {
      jackpot = true;
      comps = fateShuffle(pool).slice(0, 2).map(k => ({ k, gold: true }));
      gears = [{ rar: Math.min(4, top + 1), gold: true, plus: 5 }];
    } else {
      const n = Math.min(pool.length, fatePick(FATE.count.map((w, i) => [i, w])));
      comps = fateShuffle(pool).slice(0, n).map(k => ({ k, gold: Math.random() < FATE.gold }));
      const ng = n ? fatePick(FATE.gearBy[n]) : 0;
      gears = Array.from({ length: ng }, () => ({ rar: fatePick(tab), gold: Math.random() < FATE.gold, plus: fatePick(FATE.plus) }));
      const all = [...comps, ...gears];
      if (all.length === 3 && all.every(x => x.gold)) gears[gears.length - 1].gold = false;   // 우연한 금테 셋은 잭팟 확률(1%) 밖이라 막는다
    }
    comps.forEach(c => { c.items = []; });
    if (jackpot) { comps.forEach(c => c.items.push({ ...this.gear(c.k, ch, 'weapon', gears[0].rar, 5), up: 0 })); gears[0].item = comps[0].items[0]; }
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
    return { n: comps.length, comps, gears, reels: fateShuffle(syms), jackpot };
  },
  // 전투로 넘길 것만 (cfg.fate)
  pack(out, key) { return { key, solo: out.n === 0, comps: out.comps.map(c => ({ k: c.k, gold: !!c.gold, power: c.power || 0, items: c.items })) }; },
  // ---- 칸 그림 (fate/frame_comp·frame_moon·frame_gear·empty — 가운데 구멍 위치는 manifest hole) ----
  FS: 190,   // 칸 그림 크기 (판 창에 맞춰 build 가 다시 정한다)
  sym(sc, sy) {
    const fk = sy.t === 'comp' ? (sy.gold ? 'fate/frame_moon' : 'fate/frame_comp') : sy.t === 'gear' ? 'fate/frame_gear' : 'fate/empty';
    if (!sc.textures.exists(fk)) return this.symOld(sc, sy);
    const o = sc.add.container(0, 0), f = this.FS / 320, g = sc.add.graphics(); o.add(g);
    const hole = (MAN[fk] && MAN[fk].hole) || [40, 40, 240, 200];
    const hx = (hole[0] + hole[2] / 2 - 160) * f, hy = (hole[1] + hole[3] / 2 - 160) * f, hw = hole[2] * f + 4, hh = hole[3] * f + 4;
    const plateY = 265 * f - this.FS / 2 + 1;   // 아래 글자 띠
    if (sy.t === 'comp') {
      g.fillStyle(sy.gold ? 0x3a2810 : 0x22160e, 1).fillRect(hx - hw / 2, hy - hh / 2, hw, hh);
      if (sy.gold) g.fillStyle(0xffd34d, 0.18).fillCircle(hx, hy, hw * 0.45);
      const key = 'portrait/' + sy.k;
      if (sc.textures.exists(key)) {   // 구멍을 꽉 채우고 넘치는 부분은 잘라낸다 (얼굴이 위쪽이라 위를 남긴다)
        const im = sc.add.image(0, 0, key), iw = im.width, ih = im.height, s = Math.max(hw / iw, hh / ih), vw = hw / s, vh = hh / s;
        const cx = (iw - vw) / 2, cy = (ih - vh) * 0.15;
        im.setScale(s).setCrop(cx, cy, vw, vh).setPosition(hx - (cx + vw / 2 - iw / 2) * s, hy - (cy + vh / 2 - ih / 2) * s); o.add(im);
      }
    } else if (sy.t === 'gear') {
      const col = FATE_RAR_COL[sy.rar];
      g.fillStyle(0x140c08, 1).fillRect(hx - hw / 2, hy - hh / 2, hw, hh);
      g.fillStyle(col, 0.22).fillCircle(hx, hy, hh * 0.42).fillStyle(col, 0.12).fillCircle(hx, hy, hh * 0.5);
      const ik = sy.item && UI.itemIcon(sy.item);
      if (ik && sc.textures.exists(ik)) {   // 실제 장비 그림
        const tn = UI.iconTint && UI.iconTint(sy.item, ik);
        const im = sc.add.image(hx, hy, tn && typeof MoonW !== 'undefined' ? MoonW.lum(sc, ik) : ik); im.setScale(hh * 0.86 / Math.max(im.width, im.height)); if (tn) im.setTint(tn); o.add(im);
        if (sy.item.plus) o.add(UI.text(sc, hx + hw / 2 - 8, hy - hh / 2 + 4, '+' + sy.item.plus, 20, '#ffe27a', { bold: true, st: 4 }).setOrigin(1, 0));
      } else this.gearDoodle(sc, o, hx, hy + 6, hh / 120, col);
    }
    o.add(sc.add.image(0, 0, fk).setScale(f));
    if (sy.t === 'comp') o.add(UI.fit(UI.text(sc, 0, plateY, DB.heroes[sy.k].name, 17, sy.gold ? '#ffe27a' : '#fff4d8', { bold: true, st: 4 }).setOrigin(0.5), this.FS * 0.72));
    else if (sy.t === 'gear') o.add(UI.fit(UI.text(sc, 0, plateY, sy.item ? sy.item.name : tf('{0} 장비', RARITY[sy.rar].ko), 17, fateCol(FATE_RAR_COL[sy.rar]), { bold: true, st: 4 }).setOrigin(0.5), this.FS * 0.74));
    else o.add(UI.fit(UI.text(sc, 0, -14 * f, '꽝', 30, '#8a7258', { bold: true, st: 4 }).setOrigin(0.5), this.FS * 0.8));
    if (sy.gold && sy.t === 'gear') o.add(this.moon(sc, this.FS / 2 - 26, -this.FS / 2 + 26, 32));
    return o;
  },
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
  // 옛 도형 그림 (칸 그림이 없을 때)
  symOld(sc, sy) {
    const o = sc.add.container(0, 0), g = sc.add.graphics(); o.add(g);
    if (sy.t === 'comp') {
      g.fillStyle(0x1c120c, 1).fillRoundedRect(-76, -76, 152, 152, 16).lineStyle(sy.gold ? 6 : 3, sy.gold ? 0xffd34d : 0x8a6a3a).strokeRoundedRect(-76, -76, 152, 152, 16);
      const key = 'portrait/' + sy.k;
      if (sc.textures.exists(key)) { const im = sc.add.image(0, 2, key); im.setScale(Math.min(136 / im.width, 128 / im.height)); o.add(im); }
      o.add(UI.text(sc, 0, 58, DB.heroes[sy.k].name, 17, sy.gold ? '#ffe27a' : '#fff4d8', { bold: true, st: 4 }).setOrigin(0.5));
      if (sy.gold) o.add(this.moon(sc, 52, -52, 34));
    } else if (sy.t === 'gear') {
      const col = FATE_RAR_COL[sy.rar];
      g.fillStyle(0x140c08, 1).fillRoundedRect(-76, -76, 152, 152, 16).lineStyle(sy.gold ? 6 : 4, sy.gold ? 0xffd34d : col).strokeRoundedRect(-76, -76, 152, 152, 16);
      this.gearDoodle(sc, o, 0, 0, 1, col);
      o.add(UI.text(sc, 0, 58, tf('{0} 장비', RARITY[sy.rar].ko), 17, fateCol(col), { bold: true, st: 4 }).setOrigin(0.5));
      if (sy.gold) o.add(this.moon(sc, 52, -52, 34));
    } else {
      g.fillStyle(0x0c0806, 1).fillRoundedRect(-76, -76, 152, 152, 16).lineStyle(2, 0x3a2a1a).strokeRoundedRect(-76, -76, 152, 152, 16);
      o.add(UI.text(sc, 0, 0, '꽝', 26, '#6a5a48', { bold: true, st: 3 }).setOrigin(0.5));
    }
    return o;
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
  // 출발 → 수레바퀴 → start(cfg + fate). 다른 직업이 없으면 바로 start(cfg)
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
    if (scene._fateOpen) return;   // 출발을 두 번 눌러도 수레바퀴는 하나만
    scene._fateOpen = true;
    scene.events.once('shutdown', () => { scene._fateOpen = false; });
    const icons = [];   // 장비 칸 = 실제 장비 그림 → 나올 수 있는 동료 직업의 무기·갑옷 아이콘
    for (const k of this.pool(Save.data)) for (const slot of ['weapon', 'body']) for (let r = 2; r <= 4; r++) icons.push(UI.itemIcon(this.gear(k, ch, slot, r, 0)));
    const keys = [...new Set([...HERO_KEYS.map(k => 'portrait/' + k), 'icon/moon_yellow', ...Assets.group('fate'), ...icons])].filter(k => MAN[k]);
    Assets.ensure(scene, keys, () => this.build(scene, key, name, ch, onGo));
  },
  build(scene, key, stName, ch, onGo) {
    const s = Save.data, sc = scene, D = 9000;
    const st = s.fate && s.fate.key === key ? s.fate : (s.fate = { key, out: null, rerolls: FATE.rerolls });
    const c = sc.add.container(0, 0).setDepth(D).setScrollFactor(0);
    let closed = false;
    const close = () => { closed = true; sc._fateOpen = false; sc.tweens.killTweensOf(c.list); c.destroy(); };
    c.add(UI.blocker(sc, 0.86));
    c.add(UI.text(sc, W / 2, 42, '운명의 수레바퀴', 40, '#ffe7a8', { serif: true, st: 7 }).setOrigin(0.5));
    const sub = UI.fit(UI.text(sc, W / 2, 80, stName ? tf('{0} · 이번 판에 누가, 무엇을 들고 올까', stName) : '이번 판에 누가, 무엇을 들고 올까', 18, '#d8c8b0').setOrigin(0.5), 820); c.add(sub); c.sub = sub;
    // 판 그림 fate/board (1280×564, 창 세 개 = manifest win) · 판 아래 글자 띠에 칸 이름 · 오른쪽 레버
    const BS = 0.62, BX0 = W / 2 - 640 * BS, BY0 = 104, win = (MAN['fate/board'] && MAN['fate/board'].win) || [[78, 122, 326, 312], [476, 122, 326, 312], [874, 122, 328, 312]];
    const RX = win.map(r => BX0 + (r[0] + r[2] / 2) * BS), WWS = win.map(r => r[2] * BS), WH = win[0][3] * BS, RY = BY0 + (win[0][1] + win[0][3] / 2) * BS;
    const WW = Math.min(...WWS), TAG_Y = BY0 + 472 * BS;
    this.FS = Math.round(Math.min(WW, WH) - 2); const CELL = this.FS + 8;
    const back = sc.add.graphics(); RX.forEach((x, i) => back.fillStyle(0x0a0604, 1).fillRect(x - WWS[i] / 2 - 2, RY - WH / 2 - 2, WWS[i] + 4, WH + 4)); c.add(back);
    const hasBoard = sc.textures.exists('fate/board');
    const board = hasBoard ? sc.add.image(W / 2, BY0, 'fate/board').setOrigin(0.5, 0).setScale(BS) : sc.add.rectangle(W / 2, BY0, 1280 * BS, 564 * BS, 0x000000, 0).setOrigin(0.5, 0); c.add(board);
    let spinning = false;
    if (sc.textures.exists('fate/lever')) {
      const lever = sc.add.image(BX0 + 1280 * BS + 46, RY + 96, 'fate/lever').setOrigin(0.5, 0.94).setScale(0.44); c.add(lever);
      lever.setInteractive({ useHandCursor: true }).on('pointerup', () => { if (!spinning && (!st.out || st.rerolls > 0)) spin(!!st.out); });
      c.pull = () => sc.tweens.add({ targets: lever, scaleY: { from: 0.44, to: -0.3 }, duration: 170, yoyo: true, ease: 'Quad.easeIn' });
    }
    // 확률 (늘 보인다)
    const tab = FATE.rarTable(ch), tot = tab.reduce((a, b) => a + b[1], 0), g1 = FATE.gearBy[1], g2 = FATE.gearBy[2];
    const odds = [
      tf('동료 0명 {0}% · 1명 {1}% · 2명 {2}%  ·  금테(등급 +1) {3}%  ·  금테 셋 잭팟 {4}%', FATE.count[0], FATE.count[1], FATE.count[2], Math.round(FATE.gold * 100), FATE.jackpot * 100),
      tf('장비 칸: 동료 1명이면 0개 {0}% · 1개 {1}% · 2개 {2}%  ·  2명이면 0개 {3}% · 1개 {4}%', g1[0][1], g1[1][1], g1[2][1], g2[0][1], g2[1][1]),
      tf('장비 등급({0}장): {1}  ·  강화 +0~+5  ·  꽝꽝꽝이면 단독 행군 보너스', ch, tab.map(([r, w]) => `${tr(RARITY[r].ko)} ${Math.round(w / tot * 100)}%`).join(' · ')),
    ];
    c.add(UI.fit(UI.text(sc, W / 2, 630, odds.join('\n'), 14, '#a89a88', { align: 'center', ls: 2 }).setOrigin(0.5, 0), 900));
    const resLayer = sc.add.container(0, 0); c.add(resLayer);
    const pool = this.pool(s);
    let reels = [], stopCount = 0;
    const btns = sc.add.container(0, 0); c.add(btns);
    const drawBtns = () => {
      btns.removeAll(true);
      if (spinning) return;
      if (!st.out) btns.add(UI.button(sc, W / 2, 586, '돌리기', () => spin(false), { w: 260, h: 62, size: 28, col: 0x8a5a1a }));
      else {
        if (st.rerolls > 0) btns.add(UI.button(sc, W / 2 - 150, 586, tf('다시 돌리기 ({0}회)', st.rerolls), () => spin(true), { w: 250, h: 54, size: 21, col: 0x3a2a1a }));
        btns.add(UI.button(sc, W / 2 + (st.rerolls > 0 ? 150 : 0), 586, '전투 시작', () => { const out = st.out; close(); onGo(out); }, { w: 250, h: 58, size: 24 }));
      }
    };
    c.add(UI.button(sc, W / 2 + 560, 44, '취소', () => { if (!spinning) close(); }, { w: 96, h: 42, size: 18, col: 0x3a2a1a }));
    const makeReel = (i, finalSym, len) => {
      const strip = sc.add.container(RX[i], RY);
      const syms = [];
      for (let j = 0; j < len - 1; j++) syms.push(this.filler(pool, ch));
      syms.push(finalSym);
      syms.forEach((sy, j) => { const o = this.sym(sc, sy); o.y = j * CELL; strip.add(o); });
      const mg = sc.make.graphics({ add: false }); mg.fillRect(RX[i] - WWS[i] / 2, RY - WH / 2, WWS[i], WH);
      strip.setMask(mg.createGeometryMask()); strip.maskG = mg;
      c.addAt(strip, c.getIndex(board));   // 판 그림 아래 (창으로 보인다)
      return strip;
    };
    const clearReels = () => { reels.forEach(r => { if (r.maskG) r.maskG.destroy(); r.destroy(); }); reels = []; };
    const spin = (re) => {
      if (spinning || closed) return;
      if (re) { if (st.rerolls <= 0) return; st.rerolls--; }
      spinning = true; stopCount = 0; if (c.pull) c.pull(); resLayer.removeAll(true); drawBtns(); sub.setVisible(true);
      const out = st.out = FateSlot.roll(s, ch);
      Save.write();   // 결과는 먼저 정하고 저장 (껐다 켜도 같은 결과)
      clearReels();
      const tension = out.jackpot || (out.reels[0].t !== 'empty' && out.reels[1].t !== 'empty');   // 앞의 두 칸이 다 차면 마지막 칸을 더 오래
      const plan = [{ len: 16, d: 1300 }, { len: 22, d: 1800 }, { len: tension ? 40 : 28, d: tension ? 3400 : 2400 }];
      SFX.ui && SFX.ui('chest_open');
      plan.forEach((p, i) => {
        const strip = makeReel(i, out.reels[i], p.len); reels.push(strip);
        const y0 = RY, y1 = RY - (p.len - 1) * CELL;
        let last = 0;
        if (i === 2 && tension) { const glow = sc.add.graphics(); glow.lineStyle(6, 0xffd34d, 1).strokeRect(RX[2] - WWS[2] / 2 - 4, RY - WH / 2 - 4, WWS[2] + 8, WH + 8); resLayer.add(glow); sc.tweens.add({ targets: glow, alpha: 0.2, yoyo: true, repeat: -1, duration: 220 }); }
        sc.tweens.add({
          targets: strip, y: y1 - 16, duration: p.d, ease: 'Quart.easeOut',
          onUpdate: () => { const idx = Math.round((y0 - strip.y) / CELL); if (idx !== last) { last = idx; if (SFX.ui && (i === 2 || idx % 2 === 0)) SFX.ui('ui_tap'); } },
          onComplete: () => sc.tweens.add({ targets: strip, y: y1, duration: 150, ease: 'Sine.easeOut', onComplete: () => stopped(i, out) }),
        });
      });
    };
    const reelTag = (i, sy) => {   // 칸 아래 한마디
      const t = sy.t === 'comp' ? tf('{0} 합류!', DB.heroes[sy.k].name) : sy.t === 'gear' ? (sy.to ? tf('→ {0}', DB.heroes[sy.to].name) : '장비!') : '꽝';
      const col = sy.t === 'comp' ? (sy.gold ? '#ffe27a' : '#fff4d8') : sy.t === 'gear' ? fateCol(FATE_RAR_COL[sy.rar]) : '#7a6a58';
      const o = UI.fit(UI.text(sc, RX[i], TAG_Y, t, 19, col, { bold: true, st: 4 }).setOrigin(0.5), WW); resLayer.add(o); return o;
    };
    const stopped = (i, out) => {
      if (closed) return;
      const sy = out.reels[i];
      if (sy.t !== 'empty') SFX.coin ? SFX.coin() : SFX.ui && SFX.ui('chest_open');
      const fl = sc.add.graphics(); fl.fillStyle(0xffffff, sy.t === 'empty' ? 0.15 : 0.5).fillRect(RX[i] - WWS[i] / 2, RY - WH / 2, WWS[i], WH); c.addAt(fl, c.getIndex(board)); sc.tweens.add({ targets: fl, alpha: 0, duration: 260, onComplete: () => fl.destroy() });
      const tg = reelTag(i, { ...sy, to: null }); const s0 = tg.scaleX; tg.setScale(s0 * 0.5); sc.tweens.add({ targets: tg, scale: s0, duration: 240, ease: 'Back.easeOut' });
      if (++stopCount >= 3) { spinning = false; sc.time.delayedCall(250, () => { if (!closed) showResult(out, true); }); }
    };
    const showResult = (out, anim) => {
      resLayer.removeAll(true);
      out.reels.forEach((sy, i) => reelTag(i, sy));   // 장비 칸에 '→ 누구' 를 붙인다
      if (out.n === 0) resLayer.add(UI.fit(UI.text(sc, W / 2, 490, FATE.solo, 20, '#ffd38a', { bold: true, st: 4 }).setOrigin(0.5), 900));
      const BX = out.n === 2 ? [W / 2 - 170, W / 2 + 170] : [W / 2];
      out.comps.forEach((cp, j) => this.compCard(sc, resLayer, BX[j], cp, anim));
      if (anim && out.jackpot) this.jackpot(sc, c, RY);
      else if (anim && out.comps.some(x => x.items.some(it => it.rar >= 4))) { sc.cameras.main.flash(220, 255, 200, 120); SFX.jingle && SFX.jingle('jgl_legendary'); }
      else if (anim && out.comps.some(x => x.items.some(it => it.rar >= 3))) SFX.jingle && SFX.jingle('jgl_rank_s');
      drawBtns();
    };
    if (st.out) { for (let i = 0; i < 3; i++) reels.push(makeReel(i, st.out.reels[i], 1)); showResult(st.out, false); }
    else for (let i = 0; i < 3; i++) reels.push(makeReel(i, this.filler(pool, ch), 1));
    drawBtns();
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
  jackpot(sc, c, y) {
    sc.cameras.main.flash(320, 255, 230, 150); sc.cameras.main.shake(260, 0.006);
    SFX.jingle && SFX.jingle('jgl_legendary');
    let rays;
    if (sc.textures.exists('fate/rays')) { rays = sc.add.image(W / 2, y, 'fate/rays').setTint(0xffd34d).setAlpha(0.75).setScale(1.05); }
    else { rays = sc.add.graphics(); rays.setPosition(W / 2, y);
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; rays.fillStyle(0xffd34d, 0.18).fillTriangle(0, 0, Math.cos(a - 0.08) * 520, Math.sin(a - 0.08) * 520, Math.cos(a + 0.08) * 520, Math.sin(a + 0.08) * 520); } }
    rays.setBlendMode(Phaser.BlendModes.ADD); rays.setScrollFactor(0); c.addAt(rays, 2);
    sc.tweens.add({ targets: rays, angle: 360, duration: 9000, repeat: -1 });
    if (c.sub) c.sub.setVisible(false);
    const t = UI.text(sc, W / 2, 80, '금테 셋 · 잭팟!', 38, '#ffe27a', { serif: true, bold: true, st: 8 }).setOrigin(0.5).setScrollFactor(0); c.add(t);
    t.setScale(0.3); sc.tweens.add({ targets: t, scale: 1, duration: 420, ease: 'Back.easeOut' });
  },
};
window.FateSlot = FateSlot; window.FATE = FATE;
