// 🆕 2026-12-05 스킬 손맛 (사용자: '스킬 효과가 별로 없는 것 같다' · '계속 쓸 수 있는 것 같다')
//   기본 공격(attack-feel.js)과 각성기(awaken-fx.js)는 보강됐는데 스킬만 처음 그대로였다:
//   맞힐 때 멈춤 0.06초(기본 1타 수준)·흔들림 없음·작은 그림 한 장·전용 소리 없음·켜진 버프가 안 보임.
//   1) 맞힐 때: 멈칫·화면 흔들림·빛·바닥 충격파·불티 (빠른 기술 < 보통 < 큰 기술)
//   2) 큰 피해 숫자: 영웅 색, 기술 크기만큼 크게
//   3) 켜져 있는 동안: 주인공 발밑 고리·방어막 거품, 표식 찍힌 적 발밑 고리·머리 위 표시, 화면 위 남은 시간 아이콘
//   4) 소리: 쓰는 순간·맞는 순간 (sfx.js skillCast / skillHit / skillReady)
//   피해 숫자·판정은 classes.js SKILL_FX 표. 끄기: 주소에 ?oldskill
const SkillFeel = {
  on() { return !(typeof Q !== 'undefined' && Q.has('oldskill')); },
  low() { return typeof Settings !== 'undefined' && Settings.d && Settings.d.low; },
  // 기술 크기별 손맛: stop 멈칫(ms) · shake [길이, 세기] · s 빛 크기 · n 불티 수 · num 숫자 크기
  K: {
    q: { stop: 85, shake: [110, 0.004], s: 0.8, n: 6, num: 38 },
    m: { stop: 110, shake: [170, 0.0075], s: 1.05, n: 9, num: 42 },
    b: { stop: 150, shake: [280, 0.013], s: 1.4, n: 14, num: 50, flash: 0.2 },
  },
  COL: { fire: 0xff8a40, ice: 0x90d8ff, bolt: 0xfff070, holy: 0xfff0b0, poison: 0x8cff6a, earth: 0xffbb60, blade: 0xd8c8ff, moon: 0xd0e8ff, dark: 0xb070ff, blood: 0xff5a5a, nature: 0x9ce070 },
  ELEM: { warrior: 'earth', mage: 'fire', paladin: 'holy', rogue: 'blade', ranger: 'moon', hexblade: 'dark' },
  tier(name) { return skillTier(name); },
  elemOf(h, fx) {
    if (fx.elem) return fx.elem;
    if (fx.tint === 0xff5050 || fx.hpCost || fx.key === 'bloodmoon') return 'blood';
    if (fx.key === 'poison') return 'poison';
    if (fx.root || fx.fx === 'dust_run' || (fx.t === 'zone' && fx.tint)) return 'nature';
    return this.ELEM[h.key] || 'earth';
  },
  colOf(h, fx) { return this.COL[this.elemOf(h, fx)] || HERO_SIGNATURE[h.key].color; },

  // ---------------- 쓰는 순간 ----------------
  cast(sc, h, name, fx) {
    if (!this.on()) return;
    const t = this.tier(name), col = this.colOf(h, fx), AF = typeof AwakenFx !== 'undefined' ? AwakenFx : null;
    sc.lastSkill = { name, tier: t, fx };
    // 몸에서 영웅 색 빛이 확 번지고 발밑 고리
    if (AF) AF.glow(sc, h.x, h.y - 100, col, 0.15, t === 'b' ? 0.95 : 0.7, 0.7, t === 'b' ? 420 : 300, h.y + 998);
    sc.fx('impact_ring', h.x, h.y, { s: t === 'b' ? 0.9 : 0.6, dur: 380, depth: h.y - 1, flat: true, tint: col, add: true });
    // 큰 기술은 무대가 잠깐 어두워진다 (각성기의 아주 작은 판)
    if (t === 'b' && AF) AF.dim(sc, 420, 0.32);
    if (typeof SFX !== 'undefined' && SFX.skillCast) SFX.skillCast(this.elemOf(h, fx), h.px, t);
  },

  // ---------------- 맞는 순간 ----------------
  // o: { r 반경, n 맞은 수, first 여러 번 터지는 기술의 첫 번째(멈칫·흔들림은 첫 번째와 마지막만 크게), last, sc 배율 }
  impact(sc, h, fx, x, y, o = {}) {
    if (!this.on()) return;
    const name = o.name || (sc.lastSkill && sc.lastSkill.name), t = o.tier || this.tier(name), K = this.K[t];
    const col = o.col || this.colOf(h, fx), AF = typeof AwakenFx !== 'undefined' ? AwakenFx : null;
    const big = o.first !== false || o.last;
    const s = K.s * (o.sc || 1) * (o.r ? Phaser.Math.Clamp(o.r / 140, 0.7, 1.5) : 1) * (big ? 1 : 0.7);
    if (AF) {
      AF.glow(sc, x, y - 60 * s, col, 0.25 * s, 1.5 * s, 1, 380, y + 1004);
      if (big) AF.glow(sc, x, y - 60 * s, 0xffffff, 0.15 * s, 0.75 * s, 0.9, 220, y + 1005);
      AF.sparks(sc, x, y - 50 * s, col, big ? K.n : Math.ceil(K.n / 2), 140 * s, y + 1005);
    }
    // 보통·큰 기술: 하늘에서 내리꽂히는 빛줄기 한 번
    if (t !== 'q' && big && sc.textures.exists('atmos/light_shaft') && !o.noShaft) {
      const sh = sc.add.image(x, y + 10, 'atmos/light_shaft').setOrigin(0.5, 1).setTint(col).setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(y + 1003).setAlpha(0.9).setScale(0.45 * s, 1.05);
      sc.tweens.add({ targets: sh, scaleX: 0.05, alpha: 0, duration: t === 'b' ? 420 : 300, ease: 'Cubic.in', onComplete: () => sh.destroy() });
    }
    sc.fx('impact_ring', x, y, { s: 0.85 * s, dur: 460, depth: y - 1, flat: true, tint: col, add: true });
    if (big) sc.fx('impact_ring', x, y, { s: 0.45 * s, dur: 300, depth: y - 1, flat: true, tint: 0xffffff, add: true });
    sc.fx('dust_land', x, y, { s: 0.45 * s, dur: 460, depth: y + 2 });
    const el = this.elemOf(h, fx);
    if (t !== 'q' && big && (el === 'earth' || el === 'dark' || el === 'blood')) sc.fx('ground_crack', x, y + 2, { s: 0.55 * s, dur: 700, depth: y - 2, flat: true });
    if (o.n !== 0 || t === 'b') {
      if (big) {
        if (o.n) sc.hitstop = Math.max(sc.hitstop || 0, K.stop);
        sc.cameras.main.shake(K.shake[0], K.shake[1] * (o.n ? 1 : 0.6));
        if (K.flash && AF) AF.flash(sc, K.flash, 160, col);
      }
      if (typeof SFX !== 'undefined' && SFX.skillHit) SFX.skillHit(el, x - sc.cameras.main.scrollX, t, big);
    }
  },
  // 투사체 스킬이 맞았을 때 (첫 적은 크게, 관통해서 다음 적은 작게)
  projHit(sc, p, m, dmg, crit) {
    const h = sc.hero;
    this.num(sc, m, dmg, crit, p.skill);
    if (!this.on()) return;
    const first = !p.skFirst; p.skFirst = true;
    this.impact(sc, h, p.skFx || {}, m.x, m.y, { tier: p.skill, n: 1, first, sc: 0.75 });
  },

  // ---------------- 큰 피해 숫자 ----------------
  num(sc, m, dmg, crit, t = 'm') {
    if (!this.on()) return sc.floatText(m.x, m.y - m.height * 0.7, String(dmg), crit ? '#ffd34d' : '#ffb060', crit ? 38 : 32);
    const K = this.K[t] || this.K.m, sig = HERO_SIGNATURE[sc.hero.key] || HERO_SIGNATURE.warrior;
    const size = K.num + (crit ? 8 : 0), y = m.y - m.height * 0.75;
    const tx = sc.add.text(m.x + Phaser.Math.Between(-14, 14), y, String(dmg) + (crit ? '!' : ''), {
      fontFamily: 'sans-serif', fontSize: size, color: crit ? '#ffe27a' : sig.css, stroke: sig.edge, strokeThickness: 8, fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(4510).setScale(t === 'b' ? 2.1 : 1.8);
    tx.setShadow(0, 3, '#000', 4, true, true);
    sc.tweens.add({ targets: tx, scale: 1, duration: 160, ease: 'Back.out' });
    sc.tweens.add({ targets: tx, y: y - 70, alpha: 0, delay: t === 'b' ? 520 : 420, duration: 520, onComplete: () => tx.destroy() });
  },

  // ---------------- 켜져 있는 동안 ----------------
  // 버프·방어막·오라를 켤 때: 터지는 빛 + 화면 위 남은 시간 아이콘
  buffOn(sc, h, name, fx, ms) {
    if (!this.on()) return;
    const col = this.colOf(h, fx), t = this.tier(name), AF = typeof AwakenFx !== 'undefined' ? AwakenFx : null;
    if (AF) { AF.glow(sc, h.x, h.y - 110, col, 0.2, 1.1, 0.85, 480, h.y + 1002); AF.sparks(sc, h.x, h.y - 110, col, t === 'b' ? 16 : 10, 150, h.y + 1003); }
    sc.fx('impact_ring', h.x, h.y, { s: 1.1, dur: 520, depth: h.y - 1, flat: true, tint: col, add: true });
    if (t === 'b') sc.cameras.main.shake(160, 0.005);
    if (typeof SFX !== 'undefined' && SFX.skillHit) SFX.skillHit('buff', h.px, t, true);
    if (!ms) return;
    const list = sc.skBuffs || (sc.skBuffs = []);
    const idx = DB.skills[sc.save.hero].list.findIndex(s => s.name === name);
    const old = list.find(b => b.name === name);
    if (old) { old.ms = old.max = ms; return; }
    list.push({ name, idx, ms, max: ms, col });
  },
  update(sc, dt) {
    if (!this.on() || !sc.hero) return;
    const h = sc.hero, now = sc.now || 0;
    let gF = sc.skFloor, gT = sc.skTop;
    if (!gF || !gF.scene) gF = sc.skFloor = sc.add.graphics().setDepth(999);
    if (!gT || !gT.scene) gT = sc.skTop = sc.add.graphics().setDepth(4400);
    gF.clear(); gT.clear();
    const pulse = 0.5 + 0.5 * Math.sin(now / 130);
    const B = sc.buffs || {};
    // 주인공: 켜진 효과마다 발밑 고리 하나씩 (안쪽부터)
    const rings = [];
    if (B.shield > 0) rings.push(sc.shieldRed >= 1 ? 0xffe27a : 0x9ad8ff);
    if (B.shout > 0) rings.push(0xff7a40);
    if (B.taunt > 0) rings.push(0xff4a3a);
    if (B.bloodmoon > 0) rings.push(0xff3a4a);
    if (B.poison > 0) rings.push(0x8cff6a);
    if (B.eclipse > 0) rings.push(0xb070ff);
    if (h.state !== 'down' && !h.dead) rings.forEach((c, i) => {
      gF.lineStyle(4, c, 0.45 + 0.35 * pulse).strokeEllipse(h.x, h.y, 120 + i * 26 + pulse * 8, 34 + i * 8 + pulse * 3);
      gF.fillStyle(c, 0.08).fillEllipse(h.x, h.y, 120 + i * 26, 34 + i * 8);
    });
    // 방어막: 몸을 감싼 거품 (무적은 금빛)
    if (B.shield > 0 && h.state !== 'down') {
      const c = sc.shieldRed >= 1 ? 0xffe27a : 0x9ad8ff, bx = h.x, by = h.y - 105 - h.z;
      gT.fillStyle(c, 0.1 + 0.05 * pulse).fillEllipse(bx, by, 170, 230);
      gT.lineStyle(3, c, 0.55 + 0.3 * pulse).strokeEllipse(bx, by, 170 + pulse * 6, 230 + pulse * 8);
      gT.lineStyle(2, 0xffffff, 0.35).beginPath().arc(bx - 30, by - 50, 46, Math.PI * 1.05, Math.PI * 1.45).strokePath();
      if (B.shield < 600 && Math.floor(now / 80) % 2) gT.clear();   // 끝나기 직전 깜빡
    }
    // 독 바르기·혈월: 몸 둘레 작은 불티
    const tick = (sc.skTick = (sc.skTick || 0) + dt);
    if (tick > 110 && !this.low()) {
      sc.skTick = 0;
      const dots = []; if (B.poison > 0) dots.push(0x8cff6a); if (B.bloodmoon > 0) dots.push(0xff4a5a); if (B.shout > 0) dots.push(0xffa050); if (B.eclipse > 0) dots.push(0xc090ff);
      for (const c of dots) {
        const e = sc.add.circle(h.x + Phaser.Math.Between(-45, 45), h.y - Phaser.Math.Between(30, 170) - h.z, Phaser.Math.Between(3, 6), c, 0.9).setDepth(h.y + 1003).setBlendMode(Phaser.BlendModes.ADD);
        sc.tweens.add({ targets: e, y: e.y - 60, alpha: 0, scale: 0.3, duration: 520, onComplete: () => e.destroy() });
      }
    }
    // 표식 찍힌 적: 발밑 붉은 고리 + 머리 위 화살표 (끝나기 1초 전부터 깜빡)
    for (const m of sc.monsters || []) {
      if (m.dead || !(m.markT > 0)) continue;
      if (m.markT < 1000 && Math.floor(now / 90) % 2) continue;
      const c = 0xff5a7a, w = m.def && m.def.boss ? 220 : 110;
      gF.lineStyle(3, c, 0.6 + 0.3 * pulse).strokeEllipse(m.x, m.y, w + pulse * 10, w * 0.28 + pulse * 3);
      const hy = m.y - m.height - (m.z || 0) - 26 - pulse * 6;
      gT.fillStyle(c, 0.95).fillTriangle(m.x - 13, hy - 16, m.x + 13, hy - 16, m.x, hy);
      gT.lineStyle(2, 0x000000, 0.8).strokeTriangle(m.x - 13, hy - 16, m.x + 13, hy - 16, m.x, hy);
    }
    this.hud(sc, dt);
  },
  // 화면 위 남은 시간 아이콘 (아이템 칸 아래)
  hud(sc, dt) {
    const list = sc.skBuffs || [];
    for (const b of list) b.ms -= dt;
    for (const b of list) if (b.ms <= 0 && b.ui) { b.ui.forEach(o => o.destroy()); b.ui = null; }
    sc.skBuffs = list.filter(b => b.ms > 0);
    sc.skBuffs.forEach((b, i) => {
      const x = 540 + i * 56, y = 118;
      if (!b.ui) {
        const bg = sc.add.graphics().setScrollFactor(0).setDepth(6000);
        const ic = UI.img(sc, x, y, `icon/skill_${sc.save.hero}_${b.idx}`);
        if (ic) ic.setScale(44 / ic.height).setScrollFactor(0).setDepth(6001);
        const sw = sc.add.graphics().setScrollFactor(0).setDepth(6002);
        const tx = sc.add.text(x, y + 30, '', { fontFamily: 'sans-serif', fontSize: 16, color: '#fff', stroke: '#000', strokeThickness: 4, fontStyle: 'bold' }).setOrigin(0.5).setScrollFactor(0).setDepth(6003);
        b.ui = [bg, sw, tx].concat(ic ? [ic] : []); b.bg = bg; b.sw = sw; b.tx = tx;
      }
      b.bg.clear().fillStyle(0x1a0f08, 0.8).fillCircle(x, y, 26).lineStyle(3, b.col, 1).strokeCircle(x, y, 26);
      const v = 1 - Phaser.Math.Clamp(b.ms / b.max, 0, 1);
      b.sw.clear(); if (v > 0) b.sw.fillStyle(0x000000, 0.55).slice(x, y, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * v, false).fillPath();
      b.tx.setText(String(Math.ceil(b.ms / 1000)));
      if (b.ms < 1000) b.ui.forEach(o => o.setAlpha(Math.floor(sc.now / 90) % 2 ? 0.35 : 1)); else b.ui.forEach(o => o.setAlpha(1));
    });
  },
  // 쿨다운이 막 끝났을 때 (버튼 반짝과 같이)
  ready(sc, x, y) {
    if (!this.on()) return;
    if (typeof SFX !== 'undefined' && SFX.skillReady) SFX.skillReady();
  },
};
