// 🆕 2026-12-04 상자 노점 = 「미믹 상자 줄」 (시안 tools/fate-slot-draft.js 4차를 게임에 넣음 — 사용자 "둘 다 넣어줘")
//   예전 「상자 셋 고르기」(js/camp-games.js LuckChest.open)는 이 파일이 바꿔 끼운다. 하루 3번(LUCK_PER_DAY)·state()는 그대로 쓴다.
//   fate.js(fatePick) 뒤에 읽는다.
// (시안 기록) 2026-12-03 상자 노점 4차 · 미믹 상자 줄 (사용자 합의 — 3차의 「장 수입×1.5 · 여러 조각 꾸러미」를 바꿈)
//   🆕 한 번 값 = 금화 500 고정 (장 상관없이). 하루 3번. 스킬포인트 없음.
//   상자 5개: 나무 → 쇠 → 쇠 → 금 → 위험. 미믹 확률은 상자 위 패: 안전 / 20 / 30 / 40 / 80%. 미믹이면 챙긴 것 전부 삼킴 (싸움 없음).
//   🆕 상자 하나 = 한 가지만: 금화 + (가끔) 하나. 한 번 열면 바로 나온다.
//     금화 기준 200 / 250 / 350 / 500 / 2,000 (±30%)
//     나무   금화만 80 · +소모품 20
//     쇠(2)  금화만 54 · +하급 1~2 20 · +중급 1 3 · +소모품 23
//     쇠(3)  금화만 49.5 · +하급 2~3 22 · +중급 1 6 · +상급 1 1.5 · +소모품 21
//     금(4)  금화만 45 · +하급 3~4 20 · +중급 1~2 10 · +상급 1 3 · +심연 1 1.2 · +소모품 20.8   (심연은 4번째에만)
//     위험(5) 금화 2,000 + 상급 2~3 50 · 심연 1 15 · 소모품 2 20 · 그 장 최고 등급 장비 15
//   마석·소모품이 붙으면 그만큼 금화를 줄인다 (하급 ×0.7 · 중급 ×0.55 · 소모품 ×0.7 · 상급·심연은 금화 100만).
//   상급은 5장부터, 심연은 7장부터 — 그 전엔 한 등급 아래(상급→중급 2 · 심연→상급 1, 4장까지는 중급 3).
//   상급·심연이 나오면 보라·분홍 빛기둥. 벨트가 꽉 찬 소모품은 금화로 바꿔 준다(beltAdd).
// ---------------------------------------------------------------------------
const CHEST_LINE = {
  mimic: [0, 0.2, 0.3, 0.4, 0.8],
  cost: 500,
  gold: [200, 250, 350, 500, 2000],
  table: [   // [무엇, 비중, 개수 최소, 최대]
    [['gold', 80], ['cons', 20, 1, 1]],
    [['gold', 54], ['low', 20, 1, 2], ['mid', 3, 1, 1], ['cons', 23, 1, 1]],
    [['gold', 49.5], ['low', 22, 2, 3], ['mid', 6, 1, 1], ['high', 1.5, 1, 1], ['cons', 21, 1, 1]],
    [['gold', 45], ['low', 20, 3, 4], ['mid', 10, 1, 2], ['high', 3, 1, 1], ['abyss', 1.2, 1, 1], ['cons', 20.8, 1, 2]],
    [['high', 50, 2, 3], ['abyss', 15, 1, 1], ['cons', 20, 2, 2], ['gear', 15]],
  ],
  goldCut: { low: 0.7, mid: 0.55, cons: 0.7 },   // 붙은 만큼 금화 줄이기 (상급·심연·장비는 금화 100 / 5번째는 안 줄임)
  minCh: { high: 5, abyss: 7 },
  gearRar(ch) { return ch <= 3 ? 2 : ch <= 9 ? 3 : 4; },   // 그 장 최고 등급 (1~3 희귀 · 4~9 영웅 · 10~12 전설)
  chests: [
    { closed: 'chest/wood_closed', open: 'chest/wood_open', w: 132 },
    { closed: 'chest/iron_closed', open: 'chest/iron_open', m: 'iron', w: 138 },
    { closed: 'chest/iron_closed', open: 'chest/iron_open', m: 'iron', w: 138 },
    { closed: 'chest/gold_closed', open: 'chest/gold_open', m: 'gold', w: 146 },
    { closed: 'chestline/cursed_closed', open: 'chestline/cursed_open', m: 'cursed', w: 168 },
  ],
  force: null,   // 시험용: [false, true, ...] 로 미믹 여부 고정
  forceKind: null,   // 시험용: 'high' 등으로 상자 내용 고정
};
const RISK_COL = ['#7ee07a', '#d8e070', '#ffc060', '#ff9a50', '#ff5a5a'];
const chestCost = () => CHEST_LINE.cost;
const chestRnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
// 상자 하나 열기: 금화 + (가끔) 하나
function chestBundle(i, s) {
  const L = CHEST_LINE, ch = s.ch;
  const out = { gold: Math.round(L.gold[i] * (0.7 + Math.random() * 0.6) / 10) * 10, mats: {}, cons: {} };
  const row = L.table[i], pick = L.forceKind ? row.find(r => r[0] === L.forceKind) || row[0] : fatePick(row.map(r => [r, r[1]]));
  let k = pick[0], n = pick[2] ? chestRnd(pick[2], pick[3]) : 0;
  if (k === 'gold') return out;
  if (k === 'gear') { out.gearRar = L.gearRar(ch); out.kind = 'gear'; }
  else {
    // 장 제한: 한 등급 아래로
    if (k === 'abyss' && ch < L.minCh.abyss) { if (ch >= L.minCh.high) k = 'high'; else { k = 'mid'; n = 3; } }
    if (k === 'high' && ch < L.minCh.high) { k = 'mid'; n = Math.max(2, n * 2); }
    if (k === 'cons') { const keys = Object.keys(BELT).filter(x => x !== 'feather'); for (let j = 0; j < n; j++) { const ck = keys[Math.floor(Math.random() * keys.length)]; out.cons[ck] = (out.cons[ck] || 0) + 1; } }
    else out.mats[k] = n;
    out.kind = k;
  }
  if (i < 4) out.gold = L.goldCut[k] ? Math.round(out.gold * L.goldCut[k] / 10) * 10 : 100;
  return out;
}
// 꾸러미 → 아이콘 목록
function bundleList(it) {
  const l = [];
  if (it.gold) l.push({ icon: 'icon/gold', n: it.gold, col: '#ffd34d' });
  for (const k of ['low', 'mid', 'high', 'abyss']) if (it.mats && it.mats[k]) l.push({ icon: 'icon/mat_' + k, n: it.mats[k], col: ['#c8d8ff', '#9ad0ff', '#d8a0ff', '#ff9ae0'][['low', 'mid', 'high', 'abyss'].indexOf(k)] });
  for (const [k, n] of Object.entries(it.cons || {})) l.push({ icon: 'icon/' + BELT[k].icon, n, col: '#e8dcc8' });
  if (it.gear) l.push({ gear: it.gear, col: RARITY[it.gear.rar].col });
  return l;
}
LuckChest.open = function (scene) {
  const s = Save.data; if (!s) return;
  const keys = [...Assets.group('chestline'), 'fate/light_leak', 'fate/light_pillar', 'fate/rays', 'icon/gold', 'icon/mat_low', 'icon/mat_mid', 'icon/mat_high', 'icon/mat_abyss', ...Object.values(BELT).map(b => 'icon/' + b.icon)].filter(k => MAN[k]);
  Assets.ensure(scene, keys, () => LuckChest.buildLine(scene));
};
LuckChest.buildLine = function (scene) {
  const s = Save.data, sc = scene, D = 9500, C = chestCost(s), self = this, L = CHEST_LINE;
  const c = sc.add.container(0, 0).setDepth(D).setScrollFactor(0);
  const close = () => { sc.tweens.killTweensOf(c.list); c.destroy(); if (sc.drawHud) sc.drawHud(); };
  if (typeof AppLife !== 'undefined') AppLife.modal(sc, c, close);
  c.add(UI.blocker(sc, 0.9));
  c.add(UI.text(sc, W / 2, 50, '떠돌이 상인의 상자 줄', 38, '#ffe7a8', { serif: true, st: 7 }).setOrigin(0.5));
  const sub = UI.text(sc, W / 2, 90, '', 19, '#e8dcc8').setOrigin(0.5); c.add(sub);
  c.add(UI.fit(UI.text(sc, W / 2, 118, '왼쪽부터 하나씩 열어요 · 상자 위 숫자가 미믹일 확률 · 미믹이면 챙긴 것을 전부 삼켜요 · 언제든 챙겨서 나갈 수 있어요', 15, '#c8b8a0', { align: 'center', wrap: 1000, ls: 1 }).setOrigin(0.5), 1120));   // ✏️ 2026-12-04 긴 언어는 두 줄로
  c.add(UI.button(sc, W / 2 + 540, 50, '닫기', () => { if (run && run.active && run.pot.length) cashOut('stop'); close(); }, { w: 120, h: 46, size: 20, col: 0x3a2a1a }));
  const info = UI.text(sc, W / 2, 154, '', 23, '#fff4d8', { bold: true, align: 'center', st: 4 }).setOrigin(0.5); c.add(info);
  // 좌판 (탁자 윗면 = 그림 높이 26~52%)
  const STALL_Y = 258, SW = 1120, sh = sc.textures.get('chestline/stall').getSourceImage();
  const stall = sc.add.image(W / 2, STALL_Y, 'chestline/stall').setOrigin(0.5, 0); stall.setScale(SW / sh.width); c.add(stall);
  const BASE = STALL_Y + sh.height * stall.scaleY * 0.49, XS = [-2, -1, 0, 1, 2].map(k => W / 2 + k * 192);
  // 5번째 자리는 붉고 어둡게 (그림의 붉은 천이 약해서)
  const danger = sc.add.image(XS[4], BASE + 30, 'atmos/light_glow'); if (danger.texture.key !== '__MISSING') { danger.setTint(0xff2020).setAlpha(0.35).setScale(1.0, 0.45); c.add(danger); } else danger.destroy();
  const layer = sc.add.container(0, 0); c.add(layer);
  const potLayer = sc.add.container(0, 0); c.add(potLayer);
  const fx = sc.add.container(0, 0); c.add(fx);
  const btns = sc.add.container(0, 0); c.add(btns);
  let run = null;
  // 챙긴 것 (아이콘 줄)
  const drawPot = () => {
    potLayer.removeAll(true);
    if (!run || !run.active) return;
    potLayer.add(UI.text(sc, 250, 198, '챙긴 것', 20, '#ffd38a', { bold: true, st: 3 }).setOrigin(1, 0.5));
    const all = run.pot.flatMap(bundleList);
    if (!all.length) { potLayer.add(UI.text(sc, 270, 198, '아직 없어요', 18, '#8a7a68').setOrigin(0, 0.5)); return; }
    // 같은 아이콘은 합친다
    const merged = []; for (const e of all) { const m = !e.gear && merged.find(x => x.icon === e.icon); if (m) m.n += e.n; else merged.push({ ...e }); }
    let x = 284;
    merged.forEach(e => {
      if (e.gear) { const sl = UI.itemSlot(sc, x - 20, 178, e.gear, 40); potLayer.add(sl); x += 52; return; }
      const im = sc.add.image(x, 198, e.icon); im.setScale(34 / Math.max(im.width, im.height)); potLayer.add(im);
      const t = UI.text(sc, x + 20, 198, String(e.n), 18, e.col, { bold: true, st: 3 }).setOrigin(0, 0.5); potLayer.add(t);
      x += 34 + t.width + 22;
    });
    run.potX = x;
  };
  const refresh = () => {
    const LS = self.state(s), left = LUCK_PER_DAY - LS.n;
    sub.setText(tf('한 번에 금화 {0}  ·  오늘 남은 횟수 {1}/{2}  ·  가진 금화 {3}', C, Math.max(0, left), LUCK_PER_DAY, s.gold));
    btns.removeAll(true);
    if (!run || !run.active) {
      if (left > 0) btns.add(UI.button(sc, W / 2, 664, tf('금화 {0} 내고 시작', C), start, { w: 320, h: 60, size: 24, col: 0x8a5a1a }));
      else btns.add(UI.text(sc, W / 2, 664, '오늘은 상자가 다 떨어졌어요. 내일 다시 와요!', 22, '#c8b8a0', { bold: true, st: 3 }).setOrigin(0.5));   // ✏️ 2026-12-04 횟수를 다 쓰면 버튼 대신 안내
      if (!run) info.setText(left > 0 && s.gold < C ? '금화가 모자라요' : '').setColor('#fff4d8');   // ✏️ 다 떨어졌다는 말은 아래 줄에만
    } else if (!run.busy) {
      const nx = run.i < 5 ? tf('{0}번째 상자 열기', run.i + 1) : '';
      if (nx) btns.add(UI.button(sc, W / 2 - 170, 664, nx, () => openNext(), { w: 300, h: 60, size: 23, col: run.i === 4 ? 0x8a1a1a : 0x8a5a1a }));
      btns.add(UI.button(sc, W / 2 + (nx ? 170 : 0), 664, '챙겨서 나가기', () => cashOut('stop'), { w: 300, h: 60, size: 23, col: 0x2a5a3a }));
    }
    drawPot();
  };
  const setupLine = () => {
    layer.removeAll(true);
    return L.chests.map((d, i) => {
      const im = sc.add.image(XS[i], BASE, d.closed).setOrigin(0.5, 1); im.setScale(d.w / im.width); im.base = im.scale; layer.add(im);
      // 위험도 패
      const py = BASE - 150, p = L.mimic[i];   // 패는 한 줄로
      const pl = sc.add.image(XS[i], py, 'chestline/risk_plate'); pl.setScale(150 / pl.width); layer.add(pl);
      layer.add(UI.text(sc, XS[i], py + 4, p ? tf('미믹 {0}%', Math.round(p * 100)) : '안전', 18, RISK_COL[i], { bold: true, st: 4 }).setOrigin(0.5));
      return im;
    });
  };
  const start = () => {
    const LS = self.state(s);
    if (LS.n >= LUCK_PER_DAY || s.gold < C) { SFX.ui && SFX.ui('error'); return refresh(); }
    s.gold -= C; LS.n++; Save.write();
    sc.tweens.killTweensOf(fx.list); fx.removeAll(true);   // 지난 판의 빛기둥·햇살 지우기
    run = { active: true, i: 0, pot: [], chests: setupLine(), busy: false };
    info.setText('첫 상자는 안전해요. 열어 보세요!').setColor('#fff4d8');
    SFX.ui && SFX.ui('chest_open');
    refresh();
  };
  // 꾸러미 아이콘이 상자에서 튀어나와 「챙긴 것」 줄로 날아간다
  const flyBundle = (from, it, done) => {
    const list = bundleList(it);
    list.forEach((e, j) => {
      const o = e.gear ? UI.itemSlot(sc, 0, 0, e.gear, 56) : sc.add.image(0, 0, e.icon);
      if (!e.gear) o.setScale(52 / Math.max(o.width, o.height));
      const ct = sc.add.container(from.x + (j - (list.length - 1) / 2) * 64, from.y - 40, [o]); fx.add(ct);
      if (!e.gear) ct.add(UI.text(sc, 18, 16, String(e.n), 20, e.col, { bold: true, st: 4 }));
      sc.tweens.add({ targets: ct, y: ct.y - 70, duration: 360, ease: 'Back.Out', delay: j * 90 });
      sc.tweens.add({ targets: ct, x: (run.potX || 300) + j * 40, y: 198, scale: 0.6, alpha: 0.2, duration: 420, delay: 900 + j * 90, ease: 'Cubic.In', onComplete: () => { ct.destroy(); if (j === list.length - 1 && done) done(); } });
    });
    if (!list.length && done) done();
  };
  const openNext = () => {
    if (!run || run.busy || run.i >= 5) return;
    const i = run.i, ch = run.chests[i], d = L.chests[i];
    run.busy = true; refresh();
    const mimic = L.force ? !!L.force[i] : Math.random() < L.mimic[i];
    sc.tweens.add({ targets: ch, angle: { from: -5, to: 5 }, duration: 70, yoyo: true, repeat: i === 4 ? 6 : 3, onComplete: () => {
      ch.setAngle(0); run.i++;
      if (mimic) return mimicEat(ch, d);
      // 성공: 열림 + 틈새 빛 + 꾸러미
      ch.setTexture(d.open); ch.setScale(d.w / ch.width);
      const leak = sc.add.image(ch.x, BASE - 20, 'fate/light_leak').setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setTint(i === 4 ? 0xffd070 : 0xfff0b0).setAlpha(0);
      leak.setScale((i === 4 ? 1.1 : 0.7) * d.w / 260); fx.add(leak);
      sc.tweens.add({ targets: leak, alpha: 0.9, duration: 180, yoyo: true, hold: 500, onComplete: () => leak.destroy() });
      SFX.ui && SFX.ui('chest_open');
      const it = chestBundle(i, s);
      if (it.gearRar) {   // 그 장 최고 등급 장비 + 무작위 강화 (받는 건 챙겨서 나갈 때)
        const gi = rollDrop({ ...s, bag: [] }, s.ch, 0, false, it.gearRar); gi.plus = Math.max(gi.plus || 0, 1 + Math.floor(Math.random() * 5)); it.gear = gi;
      }
      // ✏️ 4차: 5번째 성공 · 상급·심연 마석 · 장비 → 빛기둥 (상급 보라 · 심연 분홍 · 장비 등급색)
      const big = i === 4 || it.kind === 'high' || it.kind === 'abyss';
      if (big) {
        const col = it.gear ? Phaser.Display.Color.HexStringToColor(RARITY[it.gear.rar].col).color : it.kind === 'abyss' ? 0xff7ad8 : it.kind === 'high' ? 0xb07aff : 0xffe080;
        const pillar = sc.add.image(ch.x, BASE, 'fate/light_pillar').setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setTint(col).setAlpha(0).setScale(i === 4 ? 0.9 : 0.6, i === 4 ? 0.55 : 0.4);
        fx.addAt(pillar, 0); sc.tweens.add({ targets: pillar, alpha: 0.85, duration: 300 });
        if (i === 4) {
          const rays = sc.add.image(ch.x, BASE - 70, 'fate/rays').setBlendMode(Phaser.BlendModes.ADD).setTint(col).setAlpha(0).setScale(0.45);
          fx.addAt(rays, 0); sc.tweens.add({ targets: rays, alpha: 0.85, duration: 300 }); sc.tweens.add({ targets: rays, angle: 360, duration: 8000, repeat: -1 });
        } else sc.tweens.add({ targets: pillar, alpha: 0, delay: 1400, duration: 500, onComplete: () => pillar.destroy() });
        sc.cameras.main.flash(200, 255, 230, 150); SFX.jingle && SFX.jingle(it.gear || it.kind === 'abyss' ? 'jgl_legendary' : 'jgl_rank_s');
      }
      run.pot.push(it);
      const KO = { high: '상급 마석', abyss: '심연 마석' };
      info.setText(i === 4 ? (it.gear ? tf('위험 상자를 열었다!! {0} 장비까지!', RARITY[it.gear.rar].ko) : '위험 상자를 열었다!!')
        : KO[it.kind] ? tf('{0}이 나왔다!', KO[it.kind])
        : run.i >= 5 ? '' : tf('다음은 {0}번째 상자 · 미믹 {1}%', run.i + 1, Math.round(L.mimic[run.i] * 100))).setColor(i === 4 || big ? '#ffe27a' : '#fff4d8');
      flyBundle({ x: ch.x, y: BASE - ch.displayHeight }, it, () => {
        run.busy = false;
        if (run.i >= 5) return sc.time.delayedCall(500, () => cashOut('all'));
        refresh();
      });
    } });
  };
  // 미믹: 크게 튀어나와 챙긴 것을 빨아들이고 꿀꺽
  const mimicEat = (ch, d) => {
    ch.setVisible(false);
    sc.cameras.main.shake(260, 0.012); SFX.ui && SFX.ui('chest_open');
    const shade = sc.add.rectangle(0, 0, W, H, 0x14000a, 0.0).setOrigin(0); fx.add(shade);
    sc.tweens.add({ targets: shade, fillAlpha: 0.6, duration: 200 });
    const m = sc.add.image(ch.x, BASE, `chestline/mimic_${d.m}_open`).setOrigin(0.5, 1); m.setScale(d.w / 440 * 1.0); fx.add(m);
    const big = (d.m === 'cursed' ? 360 : 300) / 440;
    sc.tweens.add({ targets: m, x: W / 2, y: BASE + 40, scale: big, duration: 320, ease: 'Back.Out' });
    const t = UI.text(sc, W / 2, 230, '미믹이다!!', 44, '#ff5a5a', { serif: true, bold: true, st: 8 }).setOrigin(0.5); fx.add(t);
    t.setScale(1.6); sc.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.Out' });
    // 챙긴 것들이 입으로 빨려 들어간다
    const mouth = { x: W / 2, y: BASE + 40 - 0.55 * 440 * big };
    const icons = potLayer.list.filter(o => o.type === 'Image' || o.type === 'Container');
    sc.time.delayedCall(450, () => {
      icons.forEach((o, j) => sc.tweens.add({ targets: o, x: mouth.x, y: mouth.y, scale: 0.1, angle: 200, duration: 380, delay: j * 70, ease: 'Cubic.In' }));
      potLayer.list.filter(o => o.type === 'Text').forEach(o => sc.tweens.add({ targets: o, alpha: 0, duration: 200 }));
      sc.time.delayedCall(450 + icons.length * 70, () => {
        m.setTexture(`chestline/mimic_${d.m}_gulp`);
        sc.tweens.add({ targets: m, scaleY: big * 0.92, duration: 90, yoyo: true, repeat: 1 });
        SFX.ui && SFX.ui('error');
        t.setText(run.pot.length ? '꿀꺽! 챙긴 것을 전부 삼켰어요' : '꿀꺽! …삼킬 게 없어서 아쉬워해요').setFontSize(30);
        run.pot = [];
        sc.time.delayedCall(1500, () => {   // 미믹은 제자리로 돌아가 입을 다문 채 앉아 있는다
          sc.tweens.add({ targets: [shade, t], alpha: 0, duration: 300 });
          sc.tweens.add({ targets: m, x: ch.x, y: BASE, scale: d.w / 440 * 1.08, duration: 360, ease: 'Cubic.Out' });
          run.busy = false; cashOut('lose');
        });
      });
    });
  };
  // 챙긴 것을 실제로 받는다
  const cashOut = (why) => {
    if (!run || !run.active) return;
    run.active = false;
    let gold = 0; const mats = {}, cons = {}, gears = [];
    for (const it of run.pot) {
      gold += it.gold || 0;
      for (const [k, n] of Object.entries(it.mats || {})) { mats[k] = (mats[k] || 0) + n; s.mats[k] = (s.mats[k] || 0) + n; }
      for (const [k, n] of Object.entries(it.cons || {})) { cons[k] = (cons[k] || 0) + n; if (typeof beltAdd === 'function') gold += beltAdd(s, k, n); else s.belt[k] = Math.min(9, (s.belt[k] || 0) + n); }   // ✏️ 벨트가 꽉 차면 금화로
      if (it.gear) { s.bag = s.bag || []; s.bag.push(it.gear); gears.push(it.gear); }
    }
    s.gold += gold; Save.write();
    const got = [gold ? tf('금화 +{0}', gold) : '', ...Object.entries(mats).map(([k, n]) => tf('{0} +{1}', MATS[k], n)), ...Object.entries(cons).map(([k, n]) => tf('{0} +{1}', BELT[k].ko, n)), ...gears.map(g => tf('{0} 「{1}」 +{2}', RARITY[g.rar].ko, g.name, g.plus))].filter(Boolean);
    const head = why === 'all' ? '끝까지 다 열었다!' : why === 'lose' ? '미믹에게 털렸다…' : '챙겨서 나왔다';
    info.setText(`${head}\n${got.join('  ·  ') || '받은 것 없음'}`).setColor(why === 'lose' ? '#ff9a8a' : '#ffe27a').setFontSize(20);
    run.pot = []; refresh();
  };
  c.each(o => o.setScrollFactor && o.setScrollFactor(0));
  setupLine();   // 내기 전에도 상자와 확률 패가 보인다
  refresh();
};
