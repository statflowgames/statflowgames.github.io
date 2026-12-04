// 공용 UI 도구와 대화 장면(talk)
const UI = {
  text(sc, x, y, s, size = 24, color = '#f4e4c0', o = {}) {
    return sc.add.text(x, y, s, {
      fontFamily: o.serif ? 'serif' : 'sans-serif', fontSize: size, color,
      stroke: o.stroke ?? '#000', strokeThickness: o.st ?? Math.max(2, Math.round(size / 7)),
      align: o.align || 'left', fontStyle: o.bold ? 'bold' : '', lineSpacing: o.ls ?? 6,
      wordWrap: o.wrap ? { width: o.wrap, useAdvancedWrap: true } : undefined,
    });
  },
  oldUi() { return typeof Q !== 'undefined' && (Q.has('oldbtn') || Q.has('oldui')); },
  // 🆕 2026-11-26 다국어: 글이 칸보다 길면 글자를 줄여 맞춘다 (최소 55%)
  fit(t, maxW, min = 0.55) { if (t && t.width > maxW) t.setScale(Math.max(min, maxW / t.width)); return t; },
  // 🆕 2026-11-26 짧게 자른 이름 (번역한 뒤에 자른다 — 한국어 n자, 다른 언어는 글자 수를 2배로 쳐서)
  short(s, n) { const t = tr(s); const m = I18N.on ? n * 2 : n; return t.length > m ? t.slice(0, m - 1) + '…' : t; },
  // 여러 줄 글이 높이를 넘으면 통째로 줄인다
  fitBox(t, maxH, min = 0.6) { if (t && t.height > maxH) t.setScale(Math.max(min, maxH / t.height)); return t; },
  // ✏️ 2026-11-26 그림 창 (tools/import_ui_v2.py): 큰 창 = uiset/frame(나무판·금 모서리), 칸·카드·목록 줄 = uiset/inner(어두운 판)
  //   o.line이 강조 색(선택·등급 등)이면 안쪽에 그 색 테를 한 줄 더 그린다. 어두운 잠김 색이면 판을 어둡게. 아주 작은 칸은 예전 그리기
  panelSkin(w, h, o) {
    if (o.inner === false) return h >= 56 && w >= 120 ? 'inner' : null;
    if ((o.alpha ?? 0.9) >= 0.85 && w >= 360 && h >= 240) return 'frame';
    return w >= 80 && h >= 72 ? 'inner' : null;
  },
  panel(sc, x, y, w, h, o = {}) {
    const skin = this.oldUi() ? null : this.panelSkin(w, h, o), key = skin && 'uiset/' + skin;
    if (key && sc.textures.exists(key)) {
      const S = skin === 'frame' ? 42 : 34, c = sc.add.container(0, 0);
      // ✏️ 2026-11-26 낮은 줄(목록 한 줄 등)은 테두리를 반쯤 얇게 — 두꺼운 테두리가 아래 글줄을 가로질렀다
      const tk = skin === 'inner' && Math.min(w, h) < 100 ? 0.55 : 1;
      const ns = sc.add.nineslice(x + w / 2, y + h / 2, key, undefined, Math.max(w / tk, S * 2 + 2), Math.max(h / tk, S * 2 + 2), S, S, S, S).setDisplaySize(w, h);
      if (skin === 'inner' && (o.alpha ?? 0.9) < 0.8) ns.setAlpha(0.92);
      const line = o.line;
      if (line === 0x5a4a38 || line === 0x4a3a30 || line === 0x4a3a2a) ns.setTint(0x8a8080);   // 잠김·못 고름
      c.add(ns);
      if (line != null && ![0xc99a3c, 0x7a5a30, 0xe0b45a, 0x5a4a38, 0x4a3a30, 0x4a3a2a].includes(line)) {
        const g = sc.add.graphics(), k = skin === 'frame' ? 12 : 7;
        g.lineStyle(o.lw ?? 3, line, 1).strokeRoundedRect(x + k, y + k, w - k * 2, h - k * 2, 8);
        c.add(g);
      }
      if (o.crest && sc.textures.exists('uiset/crest')) { const cr = sc.add.image(x + w / 2, y + 6, 'uiset/crest'); cr.setScale(Math.min(260, w * 0.45) / cr.width); c.add(cr); }
      c.panelRect = { x, y, w, h, pad: skin === 'frame' ? 22 : Math.round(14 * tk) };   // 🆕 2026-11-26 글자 넘침 검사(tools/ui_audit.js)용
      return c;
    }
    const g = sc.add.graphics();
    g.fillStyle(o.fill ?? 0x1a0f08, o.alpha ?? 0.9).fillRoundedRect(x, y, w, h, o.r ?? 14);
    g.lineStyle(o.lw ?? 3, o.line ?? 0xc99a3c, 1).strokeRoundedRect(x, y, w, h, o.r ?? 14);
    if (o.inner !== false) g.lineStyle(1, 0x5a3a18, 1).strokeRoundedRect(x + 5, y + 5, w - 10, h - 10, Math.max(4, (o.r ?? 14) - 4));
    g.panelRect = { x, y, w, h, pad: 4 };
    return g;
  },
  // 버튼: 컨테이너(배경+글자). o.w/h/size/col/disabled
  // ✏️ 2026-11-26 그림 버튼: uiset/btn_<색> (금테, tools/build_ui_buttons.py)을 9칸 늘이기로. col은 가장 가까운 색으로 바꾼다. ?oldbtn 이면 예전 그리기
  btnSkin(o) {
    if (o.disabled) return 'gray';
    if (o.col == null) return 'red';
    const r = (o.col >> 16 & 255) / 255, g = (o.col >> 8 & 255) / 255, b = (o.col & 255) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, s = mx ? d / mx : 0;
    let h = !d ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60;
    if (s < 0.2) return mx > 0.6 ? 'silver' : 'brown';
    if (h < 15 || h >= 335) return 'red';
    if (h < 48) return mx >= 0.5 && h < 30 ? 'red' : mx >= 0.6 ? 'gold' : 'brown';
    if (h < 70) return 'gold';
    if (h < 170) return 'green';
    if (h < 250) return 'blue';
    return 'purple';
  },
  button(sc, x, y, label, cb, o = {}) {
    const w = o.w || 220, h = o.h || 60, c = sc.add.container(x, y);
    const small = h < 52, base = `uiset/btn_${this.btnSkin(o)}${small ? '_s' : ''}`;
    const old = this.oldUi() || !sc.textures.exists(base);
    if (!old) {
      const [L, T] = small ? [16, 15] : [24, 22];
      const ns = k => sc.add.nineslice(0, 0, k, undefined, Math.max(w, L * 2 + 2), Math.max(h, T * 2 + 2), L, L, T, T).setDisplaySize(w, h);
      const shadow = ns(base).setTint(0x000000).setAlpha(0.45).setPosition(2, 4);
      const bg = ns(base), hl = ns(base).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
      const pk = small ? base.replace('_s', '_sp') : base + '_p', pr = sc.textures.exists(pk) ? ns(pk).setVisible(false) : null;
      // 🆕 o.icon: 왼쪽에 둥근 아이콘 (uiset/icon_*), 글자는 남은 자리 가운데
      const ic = o.icon && sc.textures.exists(o.icon) ? sc.add.image(-w / 2 + h * 0.55, 0, o.icon) : null;
      if (ic) ic.setScale(h * 0.92 / ic.height);
      const t = UI.text(sc, ic ? h * 0.42 : 0, -1, label, o.size || 26, o.disabled ? '#a8a096' : (o.tcol || '#fff6e0'), { bold: true, align: 'center', st: Math.max(3, Math.round((o.size || 26) / 6)) }).setOrigin(0.5);
      UI.fit(t, ic ? w - h * 0.95 - 14 : w - 18);
      c.add([shadow, bg, pr, hl, ic, t].filter(Boolean));
      c.setSize(w, h).setInteractive({ useHandCursor: !o.disabled });
      const draw = hov => { hl.setAlpha(hov && !o.disabled ? 0.22 : 0); };
      const up = () => { if (pr) { pr.setVisible(false); bg.setVisible(true); } t.y = -1; if (ic) ic.y = 0; };
      c.on('pointerover', () => draw(true));
      c.on('pointerout', () => { draw(false); up(); c.setScale(1); });
      c.on('pointerdown', () => { if (o.disabled) return; if (pr) { pr.setVisible(true); bg.setVisible(false); } t.y = 2; if (ic) ic.y = 3; c.setScale(0.97); });
      c.on('pointerup', () => { if (o.disabled) return; up(); c.setScale(1); SFX.resume(); SFX.go(); cb(); });
      c.label = t; c.redraw = draw; c.bg = bg;
      return c;
    }
    const g = sc.add.graphics();
    const draw = hov => {
      g.clear();
      const base = o.disabled ? 0x3a3028 : (o.col ?? 0x7a3a10);
      g.fillStyle(0x000000, 0.5).fillRoundedRect(-w / 2 + 3, -h / 2 + 5, w, h, 12);
      g.fillStyle(base, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 12);
      g.fillStyle(0xffffff, hov && !o.disabled ? 0.22 : 0.1).fillRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h * 0.42, 8);
      g.lineStyle(3, o.disabled ? 0x6a5a48 : 0xe0b45a).strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
    };
    draw(false);
    const t = UI.text(sc, 0, 0, label, o.size || 26, o.disabled ? '#9a8a78' : (o.tcol || '#fff4d8'), { bold: true, align: 'center' }).setOrigin(0.5);
    UI.fit(t, w - 18);
    c.add([g, t]);
    c.setSize(w, h).setInteractive({ useHandCursor: !o.disabled });
    c.on('pointerover', () => draw(true));
    c.on('pointerout', () => { draw(false); c.setScale(1); });
    c.on('pointerdown', () => { if (o.disabled) return; c.setScale(0.95); });
    c.on('pointerup', () => { if (o.disabled) return; c.setScale(1); SFX.resume(); SFX.go(); cb(); });
    c.label = t; c.redraw = draw;
    return c;
  },
  // 🆕 2026-11-26 탭: 고른 것 = uiset/tab_on(붉은 면), 아닌 것 = tab_off(갈색). 그림이 없으면 버튼으로
  tab(sc, x, y, label, on, cb, o = {}) {
    const w = o.w || 150, h = o.h || 46, key = on ? 'uiset/tab_on' : 'uiset/tab_off';
    if (this.oldUi() || !sc.textures.exists(key)) return this.button(sc, x, y, label, cb, { w, h, size: o.size || 19, col: on ? 0x8a3a1a : 0x3a2a1a });
    const c = sc.add.container(x, y), k = h / 56;
    const bg = sc.add.nineslice(0, 0, key, undefined, w / k, 56, 26, 26, 22, 22).setScale(k);
    const hl = sc.add.nineslice(0, 0, key, undefined, w / k, 56, 26, 26, 22, 22).setScale(k).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
    const t = UI.fit(UI.text(sc, 0, on ? -1 : 1, label, o.size || 19, on ? '#fff6e0' : '#d8c0a0', { bold: true, align: 'center', st: 4 }).setOrigin(0.5), w - 22, 0.38);   // ✏️ 2026-11-28 다국어: 더 줄일 수 있게
    c.add([bg, hl, t]).setSize(w, h).setInteractive({ useHandCursor: !on });
    c.on('pointerover', () => { if (!on) hl.setAlpha(0.18); });
    c.on('pointerout', () => hl.setAlpha(0));
    c.on('pointerup', () => { if (on) return; SFX.resume(); SFX.go(); cb(); });
    c.label = t;
    return c;
  },
  // 🆕 2026-11-26 둥근 메달 버튼 (uiset/icon_*) + 아래 이름. 그림이 없으면 보통 버튼
  medal(sc, x, y, icon, label, cb, o = {}) {
    const size = o.size || 72;
    if (this.oldUi() || !sc.textures.exists(icon)) return this.button(sc, x, y, label, cb, { w: o.w || 124, h: 56, size: 23, col: o.col ?? 0x3a2a1a });
    const c = sc.add.container(x, y);
    const sh = sc.add.ellipse(2, size * 0.46, size * 0.9, size * 0.2, 0x000000, 0.35);
    const im = sc.add.image(0, 0, icon); const s0 = size / im.height; im.setScale(s0);
    const t = UI.fit(UI.text(sc, 0, size / 2 + 12, label, o.font || 18, '#ffe7a8', { bold: true, st: 4 }).setOrigin(0.5), size + 18);
    c.add([sh, im, t]).setSize(size, size).setInteractive({ useHandCursor: true });
    c.on('pointerover', () => { im.setScale(s0 * 1.08); t.setColor('#ffffff'); });
    c.on('pointerout', () => { im.setScale(s0); t.setColor('#ffe7a8'); });
    c.on('pointerdown', () => im.setScale(s0 * 0.94));
    c.on('pointerup', () => { im.setScale(s0 * 1.08); SFX.resume(); SFX.go(); cb(); });
    if (o.badge) { const b = sc.add.circle(size * 0.36, -size * 0.36, 9, 0xff4a3a).setStrokeStyle(2, 0xffffff); c.add(b); }
    return c;
  },
  // 🆕 2026-11-26 자동 저장 표시: 맨 위 장면 오른쪽 아래에 「✓ 저장됨」 1.4초 (20초에 한 번만, 전투 중에는 안 띄움)
  savedMark(force) {
    const now = Date.now();
    if (!force && now - (this._savedAt || 0) < 20000) return;
    try {
      if (typeof game === 'undefined' || !game.scene) return;
      const scs = game.scene.getScenes(true).filter(s => s.sys.isActive() && s.add && s.scene.key !== 'boot');
      const sc = scs[scs.length - 1];
      if (!sc || (!force && sc.scene.key === 'game' && !sc.won)) return;
      this._savedAt = now;
      const t = UI.text(sc, W - 22, H - 1, '✓ 저장됨', 16, '#a8f0a0', { bold: true, st: 4 }).setOrigin(1, 1).setScrollFactor(0).setDepth(99990).setAlpha(0);
      sc.tweens.add({ targets: t, alpha: 1, duration: 200, hold: 1100, yoyo: true, onComplete: () => t.destroy() });
    } catch (e) { /* 표시는 못 해도 저장은 됐다 */ }
  },
  // 🆕 2026-11-26 「저장하기」 버튼: 바로 저장하고 결과·시각을 알려 준다
  saveNow(sc) {
    const ok = Save.write();
    const d = new Date(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    UI.toast(sc, ok ? tf('저장했어요 · {0}', hm) : '저장하지 못했어요 — 백업 코드를 복사해 두세요', ok ? '#a8f0a0' : '#ff9a8a');
    return ok;
  },
  savedAgo(s) {
    if (!s || !s.savedAt) return '';
    const m = Math.floor((Date.now() - s.savedAt) / 60000);
    return m < 1 ? '방금 저장' : m < 60 ? tf('{0}분 전 저장', m) : m < 1440 ? tf('{0}시간 전 저장', Math.floor(m / 60)) : tf('{0}일 전 저장', Math.floor(m / 1440));
  },
  toast(sc, msg, color = '#fff4d8', y = 120) {
    const t = UI.text(sc, W / 2, y, msg, 28, color, { bold: true, align: 'center', st: 6 }).setOrigin(0.5).setDepth(9900).setScrollFactor(0).setAlpha(0);
    t.keep = true;   // 🆕 2026-11-28 메뉴를 다시 그려도(frame) 알림은 남긴다 — 분해·구매 뒤 알림이 바로 지워져 「아무것도 안 나온」 것처럼 보였다
    sc.tweens.add({ targets: t, alpha: 1, y: y - 20, duration: 250, hold: 1500, yoyo: true, onComplete: () => t.destroy() });
    return t;
  },
  // 아이템 아이콘 텍스처 키
  itemIcon(it) {
    let k;
    // 🆕 이야기 고유 장비는 전용 아이콘 (조합으로 등급이 올라도 같은 그림)
    if (it.story && typeof MAN !== 'undefined' && MAN['icon/story_' + it.story]) return 'icon/story_' + it.story;
    if (it.boss) {
      k = 'icon/bossgear_' + it.boss;
      if (typeof MAN !== 'undefined' && !MAN[k]) k = it.kind === 'ring' ? 'icon/acc_legend_1' : 'icon/acc_legend_5';
    } else if (it.cls === 'acc') {
      if (it.rar === 4) k = 'icon/acc_legend_' + DB.accessory.legend.findIndex(l => l.name === (it.legendOf || it.name));   // ✏️ 이야기 전설은 빌려 온 전설 그림
      else if (it.rar === 5) { const si = DB.accessory.sets.findIndex(x => x.name === it.set); k = `icon/set_${si ? 'b' : 'a'}${it.kind === 'ring' ? 0 : 1}`; }
      else k = `icon/${it.kind}_${it.tier}`;
    } else if (it.rar === 4) k = `icon/${it.cls}_legend_${it.slot}`;
    else if (it.rar === 5) k = `icon/${it.cls}_set_${it.slot}`;
    else k = `icon/${it.cls}_${it.slot}_${it.tier}`;
    return k;
  },
  // 아이콘 칸 (희귀도 테두리). 반환: 컨테이너
  itemSlot(sc, x, y, it, size = 84, cb) {
    const c = sc.add.container(x, y), g = sc.add.graphics();
    const col = it ? RARITY[it.rar].hex : 0x5a4030;
    g.fillStyle(0x0e0805, 0.95).fillRoundedRect(-size / 2, -size / 2, size, size, 10);
    if (it) g.fillStyle(col, 0.16).fillRoundedRect(-size / 2, -size / 2, size, size, 10);
    g.lineStyle(it && it.rar >= 3 ? 4 : 2, col).strokeRoundedRect(-size / 2, -size / 2, size, size, 10);
    c.add(g);
    if (it) {
      const key = UI.itemIcon(it);
      const put = () => { const tn = UI.iconTint && UI.iconTint(it, key); const im = sc.add.image(0, 0, tn && typeof MoonW !== 'undefined' ? MoonW.lum(sc, key) : key); im.setScale((size - 12) / Math.max(im.width, im.height)); if (tn) im.setTint(tn); c.addAt(im, 1); };   // ✏️ 2026-11-25 달 무기 임시 아이콘 색
      if (sc.textures.exists(key)) put();
      else {
        const ph = UI.text(sc, 0, 0, tr(it.name).slice(0, 2), 22, RARITY[it.rar].col, { bold: true }).setOrigin(0.5); c.add(ph);
        // ✏️ 2026-11-22 전투 결과 화면 등 아이콘을 들고 있지 않은 곳: 그때 불러와서 바꾼다
        if (typeof MAN !== 'undefined' && MAN[key] && typeof Assets !== 'undefined') Assets.ensure(sc, [key], () => { if (c.active && sc.textures.exists(key)) { ph.destroy(); put(); } });
      }
      if (it.plus) c.add(UI.text(sc, size / 2 - 6, -size / 2 + 2, '+' + it.plus, 16, '#ffe27a', { bold: true }).setOrigin(1, 0));
      if (it.lock) { const lk = sc.add.graphics(), lx = -size / 2 + 14, ly = size / 2 - 14;   // 🆕 잠금 자물쇠
        lk.lineStyle(3, 0xffd34d).beginPath().arc(lx, ly - 5, 5, Math.PI, 0).strokePath(); lk.fillStyle(0xffd34d).fillRoundedRect(lx - 7, ly - 4, 14, 11, 2); c.add(lk); }
    }
    if (cb) { c.setSize(size, size).setInteractive({ useHandCursor: true }); c.on('pointerup', () => { SFX.resume(); SFX.go(); cb(); }); }
    return c;
  },
  itemDetail(sc, it, x, y, w) {
    const out = [];
    const r = RARITY[it.rar];
    const nameT = UI.text(sc, x, y, itemLabel(it), w < 230 ? 23 : 26, r.col, { bold: true, wrap: w });   // ✏️ 2026-11-26 좁은 칸은 조금 작게
    out.push(nameT);
    const dy = Math.max(0, Math.round(nameT.height) - 36);   // ✏️ 긴 이름이 두 줄이 되면 아래를 민다
    const slotKo = it.cls === 'acc' ? (it.kind === 'ring' ? '반지' : '목걸이') : SLOT_KO[it.slot];
    const owner = it.boss ? '보스 장비' : it.cls === 'acc' ? '공용' : DB.heroes[it.cls].name;
    const subT = UI.text(sc, x, y + 38 + dy, `${r.ko} ${slotKo} · ${owner} · T${it.tier + 1}`, w < 230 ? 16 : 18, '#c8b8a0', { wrap: w });
    out.push(subT);
    let yy = y + 38 + dy + Math.max(30, Math.round(subT.height) + 8);   // ✏️ 2026-11-26 다국어: 둘째 줄이 두 줄이 되면 아래를 민다
    if (it.base) { out.push(UI.text(sc, x, yy, `${it.slot === 'weapon' ? '공격력' : '방어력'} +${itemPower(it)}${it.slot === 'body' ? tf('  · 체력 +{0}', itemPower(it) * 3) : ''}`, w < 230 ? 19 : 21, '#fff', { wrap: w })); yy += out[out.length - 1].height > 34 ? Math.round(out[out.length - 1].height) + 6 : 32; }   // ✏️ 2026-11-26 좁으면 줄바꿈
    for (const a of it.aff) { const t = UI.text(sc, x, yy, '· ' + affText(a), 19, '#9ae0ff', { wrap: w }); out.push(t); yy += Math.max(27, Math.round(t.height) + 4); }   // ✏️ 긴 옵션은 줄바꿈
    if (it.desc) { const t = UI.text(sc, x, yy, it.desc, 16, '#d8c8a8', { wrap: w }).setFontStyle('italic'); out.push(t); yy += Math.round(t.height) + 10; }   // 🆕 이야기 장비
    if (it.fx) { const t = UI.text(sc, x, yy, '★ ' + GearFx.desc(it), 19, it.boss ? '#ff9ad8' : '#ffb060', { wrap: w }); out.push(t); yy += Math.max(50, Math.round(t.height) + 10); }
    if (it.set) {
      const S = GearFx.setDesc(it.set, it.cls === 'acc' ? DB.accessory.sets.find(x => x.name === it.set) : DB.gear[it.cls].set);
      out.push(UI.text(sc, x, yy, tf('세트 「{0}」\n2조각: {1}{2}', it.set, S.two, S.four ? tf('\n4조각: {0}', S.four) : ''), 17, '#5ae8d0', { wrap: w })); yy += 80;
    }
    return { objs: out, y: yy };
  },
  // 🆕 2026-11-23 이름 있는 특수 장비를 얻었을 때 한 번 크게 보여 주는 카드. 닫으면 done()
  itemCard(sc, it, done, title = '특별한 장비를 얻었다!') {
    const r = RARITY[it.rar], x0 = W / 2 - 330, y0 = 110, w = 660, h = 500;
    const c = sc.add.container(0, 0).setDepth(9500).setScrollFactor(0);
    const bl = sc.add.rectangle(0, 0, W, H, 0x000000, 0.72).setOrigin(0).setInteractive();
    c.add(bl);
    const add = o => { c.add(o); return o; };
    add(UI.panel(sc, x0, y0, w, h, { alpha: 0.98, line: r.hex }));
    add(UI.text(sc, W / 2, y0 + 38, title, 32, '#ffe27a', { bold: true, serif: true, st: 6 }).setOrigin(0.5));
    const cx = x0 + 120, cy = y0 + 190;
    const glow = add(sc.add.circle(cx, cy, 90, r.hex, 0.3).setBlendMode(Phaser.BlendModes.ADD));
    sc.tweens.add({ targets: glow, scale: 1.15, alpha: 0.12, yoyo: true, repeat: -1, duration: 700 });
    const ray = add(sc.add.star(cx, cy, 12, 60, 120, r.hex, 0.18).setBlendMode(Phaser.BlendModes.ADD));
    sc.tweens.add({ targets: ray, angle: 360, duration: 9000, repeat: -1 });
    const slot = add(UI.itemSlot(sc, cx, cy, it, 140));
    slot.setScale(0.3); sc.tweens.add({ targets: slot, scale: 1, duration: 380, ease: 'Back.out' });
    // ✏️ 2026-11-26 다국어: 설명이 길면 아래 안내·버튼에 닿지 않게 통째로 줄인다
    const det = UI.itemDetail(sc, it, x0 + 240, y0 + 90, 390), dlim = y0 + h - 118;
    if (det.y > dlim) { const k = (dlim - (y0 + 90)) / (det.y - (y0 + 90)); for (const o of det.objs) { o.setScale(k); o.y = y0 + 90 + (o.y - (y0 + 90)) * k; } }
    for (const o of det.objs) c.add(o);
    add(UI.fit(UI.text(sc, W / 2, y0 + h - 96, '가방에 들어갔어요 — 캠프에서 장착할 수 있어요', 17, '#c8b8a0').setOrigin(0.5), w - 60));
    let closed = false;
    const close = () => { if (closed) return; closed = true; c.destroy(); if (done) done(); };
    const btn = UI.button(sc, W / 2, y0 + h - 48, '확인', close, { w: 200, h: 56, size: 24 });
    c.add(btn);
    bl.on('pointerup', () => { if (sc.time.now - t0 > 400) close(); });
    const t0 = sc.time.now;
    if (typeof SFX !== 'undefined') { SFX.ui(it.rar >= 3 ? 'equip_jewel' : 'chest_open'); if (it.rar >= 4 && SFX.jingle) SFX.jingle('jgl_legendary'); }
    c.closeCard = close;
    return c;
  },
  // 이미지가 있으면 이미지, 없으면 null
  img(sc, x, y, key) { return sc.textures.exists(key) ? sc.add.image(x, y, key) : null; },
  // 장면 위에 덮는 어두운 바닥 (아래 입력을 막는다)
  blocker(sc, a = 0.6) { return sc.add.rectangle(0, 0, W, H, 0x000000, a).setOrigin(0).setInteractive(); },
};

// 보상 적용 (대사 속 give, 스테이지 보상 공용). 화면에 띄울 문구 목록을 돌려준다.
function applyGive(g) {
  const s = Save.data, out = [];
  if (!s || !g) return out;
  if (g.gold) { s.gold += g.gold; out.push(tf('금화 +{0}', g.gold)); }
  if (g.exp) { const ups = gainExp(s, g.exp); out.push(tf('경험치 +{0}', g.exp)); if (ups.length) out.push(tf('레벨 업! Lv.{0}', s.lv)); }
  if (g.moon && !s.moons[g.moon]) { s.moons[g.moon] = true; out.push(tf('{0}의 월석을 얻었다!', MOONS[g.moon].ko)); }
  if (g.seed && typeof SEEDS !== 'undefined') { s.seeds = s.seeds || {}; if (!s.seeds[g.seed]) { s.seeds[g.seed] = true; out.push(tf('{0}를 정화했다!', SEEDS[g.seed].ko)); if (typeof SFX !== 'undefined' && SFX.jingle) SFX.jingle('jgl_seed'); } }
  if (g.item) { const rar = { uncommon: 1, rare: 2, epic: 3, legend: 4 }[g.item] ?? 2; const it = makeItem(s, { cls: s.hero, slot: ['weapon', 'offhand', 'head', 'body'][Math.floor(Math.random() * 4)], tier: Math.min(3, Math.floor((s.ch - 1) / 2)), rar }); out.push(tf('{0} 장비 「{1}」', RARITY[rar].ko, it.name)); }
  if (g.gear) { const it = makeStoryGear(s, g.gear); if (it) { out.push(tf('{0} 장비 「{1}」', RARITY[it.rar].ko, it.name)); out.items = [...(out.items || []), it]; } }   // ✏️ 2026-11-23 out.items → 획득 카드   // 🆕 이야기 고유 장비
  if (g.mats) for (const [k, n] of Object.entries(g.mats)) { s.mats[k] = (s.mats[k] || 0) + n; out.push(`${MATS[k]} +${n}`); }
  if (g.unlock && !s.unlocked[g.unlock]) { s.unlocked[g.unlock] = true; addGlobalUnlock(g.unlock); out.push(tf('새 직업 해금: {0}', DB.heroes[g.unlock].ko), '운명의 수레바퀴에 동료로 나오고, 새 게임에서 고를 수 있어요'); }   // ✏️ 2026-11-28 직업 고정 · ✏️ 2026-12-04 수레바퀴
  if (g.flag) s.flags[g.flag] = true;
  if (g.lise) s.lise += g.lise;
  Save.write();
  return out;
}

// ---------------------------------------------------------------------------
// 대화 장면: this.scene.launch('talk', { key, then(flag) })
// 부른 장면은 멈춰 두고, 끝나면 다시 움직인 뒤 then을 부른다.
// ---------------------------------------------------------------------------
class Talk extends Phaser.Scene {
  constructor() { super('talk'); }
  init(d) { this.d = d; this.done = false; this.typing = false; this.choiceUi = null; this.cardUi = null; }
  create() {
    this.lines = [...(STORY[this.d.key] || [])];
    this.flag = null;
    this.back = UI.blocker(this, this.d.dim ?? 0.55);
    this.bg = null;
    this.portrait = null;
    const box = this.add.container(0, 0).setDepth(10);
    box.add(UI.panel(this, 40, 520, W - 80, 180, { alpha: 0.94 }));
    this.nameBg = this.add.graphics(); box.add(this.nameBg);
    this.nameT = UI.text(this, 80, 498, '', 26, '#ffe7a8', { bold: true, st: 5 }); box.add(this.nameT);
    this.body = UI.text(this, 80, 552, '', 27, '#fff8ea', { wrap: W - 200, ls: 10, st: 3 }); box.add(this.body);
    this.more = UI.text(this, W - 84, 668, '▼', 22, '#ffd34d').setOrigin(1, 0.5); box.add(this.more);   // ✏️ 2026-11-28 그림 창 테두리 안쪽으로
    this.tweens.add({ targets: this.more, y: 674, yoyo: true, repeat: -1, duration: 400 });
    this.skipB = UI.button(this, W - 90, 40, '건너뛰기', () => this.finish(true), { w: 150, h: 46, size: 20, col: 0x3a2a1a }).setDepth(20);
    this.box = box;
    this.choiceUi = null;
    this.back.on('pointerup', () => this.tap());
    this.input.keyboard.on('keydown-ENTER', () => this.tap());
    this.input.keyboard.on('keydown-SPACE', () => this.tap());
    this.input.keyboard.on('keydown-J', () => this.tap());
    this.next();
  }
  showCards(items, then) {
    const it = items.shift();
    if (!it) return then();
    this.cardUi = UI.itemCard(this, it, () => { this.cardUi = null; this.showCards(items, then); });
    this.cardUi.setDepth(40);
  }
  tap() {
    if (this.cardUi) return;   // 카드는 확인 버튼·바깥 누르기로 닫는다
    if (this.choiceUi) return;
    if (this.typing) { this.typing = false; this.body.setText(this.full); return; }
    this.next();
  }
  speaker(w) {
    if (w === 'hero') {
      const h = Save.data ? Save.data.hero : 'warrior';
      return { ko: DB.heroes[h].name, portrait: 'portrait/' + h, faces: 'portrait/' + h + '_', hero: true };
    }
    // 🆕 2부: 1부를 희생 엔딩으로 끝냈다면 리세는 월석 속 목소리
    if (w === 'lise' && liseInStone(talkChapter(this.d && this.d.key))) return CAST.lise_stone;
    return CAST[w] || { ko: w };
  }
  next() {
    const L = this.lines.shift();
    if (!L) return this.finish();
    // 🆕 조건 줄: if/ifNot = 깃발, ifLise = 리세 신뢰 이상, onlyFor = 그 직업일 때만
    if (!talkLineOk(L)) return this.next();
    if (L.bg) { this.showBg(L); return this.next(); }
    if (L.music !== undefined) { SFX.music(L.music); return this.next(); }
    if (L.give) {
      const out = applyGive(L.give);
      const items = out.items || [];
      out.filter(m => !items.some(it => m.includes(it.name))).forEach((m, i) => this.time.delayedCall(i * 500, () => UI.toast(this, m, '#ffe27a', items.length ? 78 : 300).setDepth(60)));
      if (items.length) return this.showCards(items, () => this.next());   // 🆕 이름 있는 장비는 카드로 한 번 보여 준다
      return this.next();
    }
    if (L.choice) return this.showChoice(L.choice);
    const hk = Save.data ? Save.data.hero : 'warrior';
    if (L.skipFor && L.skipFor.includes(hk)) return this.next();
    const HERO_OF = { odelia: 'paladin', seril: 'ranger' };
    const sp = this.speaker(L.asHero && HERO_OF[L.w] === hk ? 'hero' : L.w);
    this.nameT.setText(sp.ko || '');
    this.nameBg.clear();
    if (sp.ko) { this.nameBg.fillStyle(0x3a1a08, 1).fillRoundedRect(64, 488, this.nameT.width + 32, 44, 10); this.nameBg.lineStyle(2, 0xe0b45a).strokeRoundedRect(64, 488, this.nameT.width + 32, 44, 10); }
    this.nameT.setColor(sp.col || '#ffe7a8');
    this.body.setFontStyle(L.w === 'narr' ? 'italic' : '');
    // 초상화: 주인공은 왼쪽, 나머지는 오른쪽(그림이 오른쪽을 보므로 뒤집는다)
    if (this.portrait) { const p = this.portrait; this.tweens.add({ targets: p, alpha: 0, duration: 120, onComplete: () => p.destroy() }); this.portrait = null; }
    let key = sp.portrait;
    if (key && L.f && sp.faces && this.textures.exists(sp.faces + L.f)) key = sp.faces + L.f;
    if (key && this.textures.exists(key)) {
      const left = !!sp.hero;
      const im = this.add.image(left ? 250 : W - 250, 530, key).setOrigin(0.5, 1).setDepth(5);
      im.setScale(400 / im.height).setFlipX(!left).setAlpha(0);
      im.x += left ? -30 : 30;
      // 🆕 2026-11-22 공명석 속 리세: 푸른 달빛으로 비치는 반투명한 모습, 천천히 일렁인다
      const stone = !!sp.stone, toA = stone ? 0.62 : 1;
      if (stone) {
        im.setTint(0xcfe8ff, 0xcfe8ff, 0x9ab8ff, 0x9ab8ff);
        const glow = this.add.image(im.x, im.y, key).setOrigin(0.5, 1).setScale(im.scaleX * 1.04, im.scaleY * 1.04).setFlipX(!left).setDepth(4).setTint(0x8ac8ff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0);
        this.tweens.add({ targets: glow, alpha: 0.35, x: left ? 250 : W - 250, duration: 160 });
        this.tweens.add({ targets: glow, alpha: { from: 0.18, to: 0.4 }, duration: 1400, yoyo: true, repeat: -1, delay: 200 });
        im.once('destroy', () => glow.destroy());
      }
      this.tweens.add({ targets: im, alpha: toA, x: left ? 250 : W - 250, duration: 160 });
      this.portrait = im;
    }
    // 🆕 2026-11-22 중요한 대사 연출: shake(세기 1~3) · flash('white'|'gold'|'violet'|'red'|'black') · cam(그림 카메라 바꾸기)
    if (L.shake) this.cameras.main.shake(260 + L.shake * 120, 0.004 * L.shake);
    if (L.flash) { const c = { white: [255, 255, 255], gold: [255, 220, 140], violet: [170, 90, 255], red: [255, 60, 40], black: [0, 0, 0] }[L.flash] || [255, 255, 255]; this.cameras.main.flash(L.flash === 'black' ? 700 : 450, ...c); }
    if (L.cam && this.bg) this.kenBurns(this.bg, L.cam);
    this.full = tr((L.by && L.by[hk]) || L.t); this.body.setText(''); this.typing = true; this.ci = 0;   // ✏️ 2026-11-26 다국어: 번역한 줄을 한 글자씩 (한국어 조각이 보이지 않게)
    if (this.typeEv) this.typeEv.remove();
    this.typeEv = this.time.addEvent({ delay: 28, loop: true, callback: () => {
      if (!this.typing) { this.typeEv.remove(); return; }
      this.ci += 1; this.body.setText(this.full.slice(0, this.ci));
      if (this.ci >= this.full.length) { this.typing = false; this.typeEv.remove(); }
    } });
  }
  // 🆕 2026-11-22 이야기 그림 연출 ------------------------------------------------
  //   { bg: 'story/키', alt: '대신 쓸 그림', cam: 'in'|'out'|'left'|'right'|'up'|'down'|'still', fx: 'moon'|'dark'|'gold'|'light'|'ember'|'none' }
  //   - 그림이 아직 없으면(의뢰 중) alt를 쓰고, 그것도 없으면 지금 그림을 그대로 둔다 → 컷 줄을 미리 넣어 둘 수 있다
  //   - 새 그림은 천천히 확대·이동(켄 번스), 앞 그림과 겹쳐 사라지며 바뀐다
  showBg(L) {
    const key = [L.bg, L.alt].find(k => k && this.textures.exists(k));
    if (!key) return;
    if (this.bg && this.bg.texture.key === key) { if (L.cam) this.kenBurns(this.bg, L.cam); return; }
    const old = this.bg, oldFx = this.bgFx;
    const im = this.add.image(W / 2, H / 2 - 40, key).setDepth(1).setAlpha(0);
    im.base = Math.max(W / im.width, (H + 40) / im.height);   // 화면을 꽉 채우는 배율
    im.setScale(im.base);
    this.bg = im; this.back.setFillStyle(0x000000, 1);
    this.kenBurns(im, L.cam || this.autoCam(key));
    this.tweens.add({ targets: im, alpha: 1, duration: old ? 900 : 700, ease: 'Sine.inOut' });
    if (old) this.tweens.add({ targets: old, alpha: 0, duration: 900, onComplete: () => { this.tweens.killTweensOf(old); old.destroy(); } });
    if (!this.vig) this.vig = this.vignette();
    if (oldFx) { oldFx.stop(); this.time.delayedCall(2500, () => oldFx.destroy()); }
    this.bgFx = this.mood(L.fx || this.autoFx(key));
  }
  autoCam(key) { let h = 0; for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ['in', 'left', 'right', 'out', 'up'][h % 5]; }
  autoFx(key) {
    const k = key.replace('story/', '');
    if (/dark/.test(k)) return 'dark';
    if (/true|dawn|seal/.test(k)) return 'gold';
    if (/sacrifice/.test(k)) return 'light';
    if (/c4|c9/.test(k)) return 'ember';
    return 'moon';
  }
  // 켄 번스: 두 구도 사이를 아주 천천히 오간다
  kenBurns(im, cam) {
    this.tweens.killTweensOf(im, ['x', 'y', 'scale']);
    const b = im.base || im.scale, cx = W / 2, cy = H / 2 - 40, dx = 46, dy = 26;
    const A = { in: [b * 1.04, cx, cy, b * 1.16, cx, cy - 10], out: [b * 1.18, cx, cy - 10, b * 1.04, cx, cy], left: [b * 1.12, cx + dx, cy, b * 1.12, cx - dx, cy], right: [b * 1.12, cx - dx, cy, b * 1.12, cx + dx, cy], up: [b * 1.12, cx, cy + dy, b * 1.12, cx, cy - dy], down: [b * 1.12, cx, cy - dy, b * 1.12, cx, cy + dy], still: [b * 1.06, cx, cy, b * 1.06, cx, cy] }[cam] || null;
    if (!A) return;
    im.setScale(A[0]).setPosition(A[1], A[2]);
    if (cam !== 'still') this.tweens.add({ targets: im, scale: A[3], x: A[4], y: A[5], duration: 16000, ease: 'Sine.inOut', yoyo: true, repeat: -1 });
  }
  // 화면 가장자리를 어둡게 (그림이 영화 장면처럼 보이게)
  vignette() {
    const g = this.add.graphics().setDepth(2);
    g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.75, 0.75, 0, 0).fillRect(0, 0, W, 130);
    g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.7, 0.7).fillRect(0, 360, W, 170);
    g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.55, 0, 0.55, 0).fillRect(0, 0, 160, 530);
    g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0.55, 0, 0.55).fillRect(W - 160, 0, 160, 530);
    g.setAlpha(0); this.tweens.add({ targets: g, alpha: 1, duration: 800 });
    return g;
  }
  // 떠다니는 빛가루: 분위기마다 색·방향이 다르다
  mood(fx) {
    if (!fx || fx === 'none') return null;
    if (!this.textures.exists('mote')) {
      const c = this.textures.createCanvas('mote', 32, 32), x = c.getContext(), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, 32, 32); c.refresh();
    }
    const C = {
      moon: { tint: [0xcfe0ff, 0xffffff, 0xb8c8ff], sy: [-14, -34], sx: [-10, 10], sc: [0.2, 0.6], a: 0.8, f: 120 },
      dark: { tint: [0x9a5aff, 0x6a2ad0, 0xd0a0ff], sy: [-20, -50], sx: [-14, 14], sc: [0.2, 0.7], a: 0.9, f: 100 },
      gold: { tint: [0xffe08a, 0xffc860, 0xfff4d0], sy: [-16, -40], sx: [-12, 12], sc: [0.2, 0.6], a: 0.9, f: 100 },
      light: { tint: [0xffffff, 0xfff0e0, 0xe0e8ff], sy: [12, 30], sx: [-8, 8], sc: [0.2, 0.55], a: 0.75, f: 140 },
      ember: { tint: [0xff8a3a, 0xffc060, 0xff5a20], sy: [-40, -90], sx: [-20, 20], sc: [0.15, 0.4], a: 0.95, f: 80 },
    }[fx];
    if (!C) return null;
    const down = C.sy[0] > 0;
    return this.add.particles(0, 0, 'mote', {
      x: { min: 0, max: W }, y: down ? { min: -20, max: 200 } : { min: 200, max: 540 },
      speedY: { min: C.sy[0], max: C.sy[1] }, speedX: { min: C.sx[0], max: C.sx[1] },
      scale: { min: C.sc[0], max: C.sc[1] }, alpha: { onEmit: () => 0, onUpdate: (p, k, t) => Math.sin(t * Math.PI) * C.a },
      lifespan: { min: 5000, max: 9000 }, frequency: C.f, tint: C.tint, blendMode: 'ADD', advance: 4000,
    }).setDepth(3);
  }
  showChoice(opts) {
    const c = this.add.container(0, 0).setDepth(30);
    opts.forEach(([label, key], i) => {
      c.add(UI.button(this, W / 2, 300 + i * 84, label, () => {
        c.destroy(); this.choiceUi = null;
        this.flag = key;
        if (STORY[key]) this.lines = [...STORY[key], ...this.lines];
        this.next();
      }, { w: 620, h: 66, size: 26 }));
    });
    this.choiceUi = c;
  }
  finish(skip) {
    if (this.done || (skip && (this.choiceUi || this.cardUi))) return;
    // 건너뛰어도 선택지와 보상은 지나칠 수 없다
    if (skip) {
      const items = [];
      while (this.lines.length) {
        const L = this.lines.shift();
        if (L.give && talkLineOk(L)) items.push(...(applyGive(L.give).items || []));
        if (L.choice) { this.lines.unshift(L); this.typing = false; if (items.length) return this.showCards(items, () => this.next()); return this.next(); }
      }
      if (items.length) return this.showCards(items, () => this.finish());   // 🆕 건너뛰어도 특수 장비 카드는 보여 준다
    }
    this.done = true;
    const d = this.d;
    this.scene.stop();
    if (d.from) this.scene.resume(d.from);
    if (d.then) d.then(this.flag);
  }
}

// 🆕 2026-11-23 희생 엔딩 뒤 2부(7~12장)에서 리세는 공명석 속 목소리. 2부 진 엔딩에서 풀려난다.
//   ch = 지금 보는 장면의 장 (2부를 연 뒤 1부를 다시 해도 1부 리세는 그대로)
function liseInStone(ch) {
  const s = Save.data;
  return !!(s && s.lastEnding === 'end_sacrifice' && !(s.endings || {}).p2_true && ch >= 7 && typeof CAST !== 'undefined' && CAST.lise_stone);
}
// 대화 묶음 키 → 그 장면의 장 (c9_event → 9, camp_lise_10 → 10, 2부 제안 갈래 → 11, 엔딩 등 → 0)
function talkChapter(key) {
  const m = /^c(\d+)_/.exec(key || '') || /^camp_lise_(\d+)$/.exec(key || '');
  if (m) return +m[1];
  return /^p2_(accept|refuse)$/.test(key || '') ? 11 : 0;
}
// 🆕 2026-11-24 (검토 B1) 2부에서 쌓은 리세 신뢰 = 지금 신뢰 − 2부가 열릴 때의 신뢰.
//   예전 저장(기준값 없음)은 1부 진 엔딩 기준 4를 빼서 어림한다
function liseP2(s) {
  const base = s.liseP2Base !== undefined && s.liseP2Base !== null ? s.liseP2Base : 4;
  return Math.max(0, (s.lise || 0) - base);
}
// 🆕 조건 줄 판정 (대화·말풍선 공용)
function talkLineOk(L) {
  const s = Save.data || { flags: {}, lise: 0, hero: 'warrior' };
  if (L.if && !(s.flags || {})[L.if]) return false;
  if (L.ifNot && (s.flags || {})[L.ifNot]) return false;
  if (L.ifLise !== undefined && (s.lise || 0) < L.ifLise) return false;
  if (L.ifLiseBelow !== undefined && (s.lise || 0) >= L.ifLiseBelow) return false;
  if (L.onlyFor && !L.onlyFor.includes(s.hero)) return false;
  if (L.ifEnd && s.lastEnding !== L.ifEnd) return false;   // 🆕 1부 마지막으로 본 엔딩
  if (L.ifNotEnd && s.lastEnding === L.ifNotEnd) return false;
  if (L.ifSeeds !== undefined && Object.keys(s.seeds || {}).length < L.ifSeeds) return false;
  // 🆕 2026-11-24 (검토 A3·B1) 씨앗 개수·특정 씨앗, 2부에서 쌓은 신뢰
  if (L.ifSeedsBelow !== undefined && Object.keys(s.seeds || {}).length >= L.ifSeedsBelow) return false;
  if (L.ifSeed && !(s.seeds || {})[L.ifSeed]) return false;
  if (L.ifNoSeed && (s.seeds || {})[L.ifNoSeed]) return false;
  if (L.ifLiseP2 !== undefined && liseP2(s) < L.ifLiseP2) return false;
  if (L.ifLiseP2Below !== undefined && liseP2(s) >= L.ifLiseP2Below) return false;
  if (L.ifMoons !== undefined && Object.keys(s.moons || {}).length < L.ifMoons) return false;   // 🆕 월석 n개 이상
  if (L.ifMoonsBelow !== undefined && Object.keys(s.moons || {}).length >= L.ifMoonsBelow) return false;
  return true;
}
// 다른 장면에서 대화를 띄운다
function runTalk(scene, key, then, o = {}) {
  if (!STORY[key]) { if (then) then(null); return; }
  const s = Save.data;
  if (s && o.once) { if (s.seen[key]) { if (then) then(null); return; } s.seen[key] = true; Save.write(); }
  // 대화에 나오는 그림을 먼저 불러온다
  Assets.ensure(scene, Assets.forTalk(key, s), () => {
    scene.scene.pause();
    scene.scene.launch('talk', { key, then, from: scene.scene.key, dim: o.dim });
    scene.scene.bringToTop('talk');
  });
}
