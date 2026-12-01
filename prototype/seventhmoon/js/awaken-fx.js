// 🆕 2026-12-01 각성기 연출 보강 (사용자: '각성기도 좀 효과가 있으면 좋겠네' → '연출을 더 화려하게')
//   공통(발동 순간): 무대(배경·땅)만 어둡게 해 캐릭터·효과를 도드라지게 → 주인공 뒤 빛 폭발·사방 빛살·발밑 충격파 두 겹·
//                   화면 가장자리 집중선·불티 → 아주 짧은 멈칫(무게감)
//   직업별: 하르반 성벽 잔상·금 간 땅 / 오델리아 하늘에서 내리는 빛 / 미라엘 떨어질 자리 예고 원·운석 꼬리 /
//           키르 X자 베기·마지막 초승달 일섬 / 세릴 하늘빛·화살 착탄 고리 / 녹타 검은 달과 달빛 줄기
//   피해량·판정·시간은 그대로 두고 보이는 것만 더한다. ?oldawk 면 예전 그대로. 저사양(설정 low)은 입자 수를 줄인다.
//   게임 쪽 연결: game.js awakenFire() 맨 앞 AwakenFx.start, 각 기술의 맞는 순간 AwakenFx.hit / 끝 AwakenFx.finale
const AwakenFx = {
  on() { return !(typeof Q !== 'undefined' && Q.has('oldawk')); },
  low() { return typeof Settings !== 'undefined' && Settings.d && Settings.d.low; },
  keys() { return this.on() ? ['atmos/light_glow', 'atmos/light_shaft', 'atmos/focus_lines'] : []; },
  has(sc, k) { return sc.textures.exists(k); },
  ADD() { return Phaser.BlendModes.ADD; },
  // 기술마다 무대를 어둡게 두는 시간(ms, 발동부터)
  DIM: { shieldWall: 1000, holyDescent: 1300, meteors: 1500, moonDance: 0, arrowRain: 1900, blackMoon: 1500 },

  // ---------------- 공통 ----------------
  start(sc, h, k) {
    const col = (HERO_SIGNATURE[h.key] || HERO_SIGNATURE.warrior).color;
    let ms = this.DIM[k] ?? 1200;
    if (k === 'moonDance') ms = 520 + Math.min(8, sc.monsters.filter(m => !m.dead && Math.abs(m.x - h.x) < W).length) * 140;
    this.dim(sc, ms, k === 'blackMoon' ? 0.72 : 0.62, k === 'blackMoon' ? 0x0a0414 : 0x06040c);
    this.burst(sc, h, col);
    const extra = { holyDescent: this.holySky, meteors: this.meteorMarks, arrowRain: this.rainSky, blackMoon: this.blackMoon }[k];
    if (extra) extra.call(this, sc, h, col);
  },
  // 무대만 어둡게: 깊이 20 = 배경(0)·땅(10)·가장자리(11)·소품(12) 위, 캐릭터(y+1000)·효과(4000~) 아래
  dim(sc, ms, a = 0.55, col = 0x06040c) {
    let d = sc.awkDim;
    if (!d || !d.scene) d = sc.awkDim = sc.add.rectangle(0, 0, W, H, col, 1).setOrigin(0).setScrollFactor(0).setDepth(20).setAlpha(0);
    d.fillColor = col;
    sc.tweens.killTweensOf(d);
    sc.tweens.add({ targets: d, alpha: a, duration: 140, ease: 'Cubic.out' });
    sc.tweens.add({ targets: d, alpha: 0, delay: ms, duration: 480, ease: 'Sine.in', onComplete: () => { if (sc.awkDim === d) sc.awkDim = null; d.destroy(); } });
  },
  glow(sc, x, y, tint, s0, s1, a, dur, depth) {
    if (!this.has(sc, 'atmos/light_glow')) return null;
    const g = sc.add.image(x, y, 'atmos/light_glow').setTint(tint).setBlendMode(this.ADD()).setDepth(depth).setScale(s0).setAlpha(a);
    sc.tweens.add({ targets: g, scale: s1, alpha: 0, duration: dur, ease: 'Cubic.out', onComplete: () => g.destroy() });
    return g;
  },
  sparks(sc, x, y, col, n, dist, depth) {
    if (this.low()) n = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = dist * (0.6 + Math.random() * 0.7);
      const e = sc.add.circle(x, y, 2.5 + Math.random() * 4, i % 3 ? col : 0xffffff, 1).setBlendMode(this.ADD()).setDepth(depth);
      sc.tweens.add({ targets: e, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6, alpha: 0, scale: 0.2, duration: 420 + Math.random() * 320, ease: 'Cubic.out', onComplete: () => e.destroy() });
    }
  },
  burst(sc, h, col) {
    const x = h.x, y = h.y - 90;
    // 주인공 뒤 빛 폭발 (직업색 + 흰 심)
    // ✏️ 2026-12-01 1차는 빛이 화면 전체로 번져 하얗게 씻겼다 → 크기·진하기를 줄였다
    this.glow(sc, x, y, col, 0.3, 1.6, 0.85, 560, h.y + 998);
    this.glow(sc, x, y, 0xffffff, 0.2, 0.8, 0.85, 320, h.y + 999);
    // 사방으로 도는 빛살 (짧고 가늘게)
    if (this.has(sc, 'atmos/light_shaft')) {
      const n = this.low() ? 3 : 6;
      for (let i = 0; i < n; i++) {
        const r = sc.add.image(x, y, 'atmos/light_shaft').setOrigin(0.5, 0.03).setTint(col).setBlendMode(this.ADD()).setDepth(h.y + 997)
          .setAlpha(0).setScale(0.3, 0.6).setAngle(i * 360 / n + Math.random() * 18);
        sc.tweens.add({ targets: r, alpha: 0.42, duration: 100 });
        sc.tweens.add({ targets: r, angle: r.angle + 30, scaleY: 1.2, duration: 640, ease: 'Sine.out' });
        sc.tweens.add({ targets: r, alpha: 0, delay: 260, duration: 380, onComplete: () => r.destroy() });
      }
    }
    // 발밑 충격파 두 겹 + 흙먼지
    sc.fx('impact_ring', h.x, h.y, { s: 1.6, dur: 620, depth: h.y - 1, flat: true, tint: col, add: true });
    sc.fx('impact_ring', h.x, h.y, { s: 0.9, dur: 420, depth: h.y - 1, flat: true, tint: 0xffffff, add: true });
    sc.fx('dust_land', h.x, h.y, { s: 0.9, dur: 520, depth: h.y + 2 });
    // 화면 가장자리 집중선 (주인공을 가운데로, 두 번 깜빡이며 사라진다)
    if (this.has(sc, 'atmos/focus_lines')) {
      const cam = sc.cameras.main, f = sc.add.image(x - cam.scrollX, y - cam.scrollY, 'atmos/focus_lines').setScrollFactor(0).setDepth(4250).setScale(2.3).setAlpha(0.85);
      sc.tweens.add({ targets: f, scale: 2.0, alpha: 0, duration: 480, ease: 'Cubic.in', onUpdate: () => f.setFlipX(Math.floor(sc.now / 60) % 2 === 0), onComplete: () => f.destroy() });
    }
    this.sparks(sc, x, y, col, 18, 220, h.y + 1003);
    sc.hitstop = Math.max(sc.hitstop || 0, 90);
  },
  // 맞는 순간 (기술마다 여러 번)
  hit(sc, x, y, col, s = 1) {
    this.glow(sc, x, y - 50 * s, col, 0.2 * s, 1.2 * s, 0.9, 360, y + 1004);
    sc.fx('impact_ring', x, y, { s: 0.9 * s, dur: 440, depth: y - 1, flat: true, tint: col, add: true });
    this.sparks(sc, x, y - 40 * s, col, 7, 110 * s, y + 1005);
  },
  // 마지막 한 방
  finale(sc, x, y, col) {
    this.hit(sc, x, y, col, 1.7);
    this.glow(sc, x, y - 80, 0xffffff, 0.3, 2.2, 0.8, 520, y + 1006);
    sc.fx('impact_ring', x, y, { s: 2.2, dur: 700, depth: y - 1, flat: true, tint: 0xffffff, add: true });
    this.flash(sc, 0.32, 170);
    sc.cameras.main.shake(260, 0.012, true);
  },
  // 화면 번쩍 (카메라 flash는 처음이 불투명해 화면이 통째로 하얘진다 → 옅은 사각형으로)
  flash(sc, a, dur, col = 0xffffff) {
    const r = sc.add.rectangle(0, 0, W, H, col, 1).setOrigin(0).setScrollFactor(0).setDepth(4390).setAlpha(a);
    sc.tweens.add({ targets: r, alpha: 0, duration: dur, ease: 'Cubic.out', onComplete: () => r.destroy() });
  },
  // 이미지 잔상 (성벽 등)
  ghost(sc, img, col, a = 0.5, dur = 320) {
    if (!img || !img.scene) return;
    const g = sc.add.image(img.x, img.y, img.texture.key).setOrigin(img.originX, img.originY).setScale(img.scaleX, img.scaleY)
      .setFlipX(img.flipX).setAngle(img.angle).setTint(col).setBlendMode(this.ADD()).setAlpha(a * img.alpha).setDepth(img.depth - 1);
    sc.tweens.add({ targets: g, alpha: 0, scaleX: img.scaleX * 1.06, duration: dur, onComplete: () => g.destroy() });
  },

  // ---------------- 직업별 ----------------
  // 하르반: 성벽이 지나가는 동안 금빛 잔상·금 간 땅·흙먼지, 끝에서 한 번 더 크게
  wall(sc, h, wall, wx) {
    const col = 0xffc860, f = h.face;
    sc.fx('ground_crack', wx, h.y + 4, { s: 0.9, dur: 900, depth: h.y - 2, flat: true });
    this.glow(sc, wx, h.y - 120, col, 0.4, 2.0, 0.9, 520, h.y + 4);
    if (this.has(sc, 'atmos/light_shaft')) {
      const s = sc.add.image(wx, h.y - 520, 'atmos/light_shaft').setOrigin(0.5, 0).setTint(col).setBlendMode(this.ADD()).setDepth(h.y + 3).setAlpha(0).setScale(0.9, 1.1);
      sc.tweens.add({ targets: s, alpha: 0.75, duration: 120, yoyo: true, hold: 160, onComplete: () => s.destroy() });
    }
    let n = 0;
    const step = () => {
      if (!wall.scene || n++ > 16) return;
      this.ghost(sc, wall, col, 0.45, 300);
      if (n % 2) sc.fx('dust_run', wall.x - f * 60, h.y, { s: 0.55, dur: 420, depth: h.y + 1, flip: f < 0 });
      if (n % 4 === 0) sc.fx('ground_crack', wall.x, h.y + 4, { s: 0.6, dur: 700, depth: h.y - 2, flat: true });
      sc.time.delayedCall(55, step);
    };
    sc.time.delayedCall(200, step);
    sc.time.delayedCall(880, () => this.finale(sc, wx + f * 520, h.y, col));
  },
  // 오델리아: 하늘에서 내리꽂히는 빛 기둥 + 위로 오르는 금빛 깃
  holySky(sc, h, col) {
    const top = sc.cameras.main.scrollY - 20;
    if (this.has(sc, 'atmos/light_shaft')) {
      // ✏️ 2026-12-01 1차는 너무 넓고 진해 화면 절반이 1초 가까이 하얬다 → 폭·진하기를 줄이고 일찍 사라지게
      for (const [dx, sx, a, d] of [[0, 0.95, 0.6, 0], [-130, 0.5, 0.35, 120], [130, 0.5, 0.35, 200]]) {
        const s = sc.add.image(h.x + dx, top, 'atmos/light_shaft').setOrigin(0.5, 0).setTint(0xfff2b8).setBlendMode(this.ADD()).setDepth(h.y + 996)
          .setAlpha(0).setScale(sx, 0.2);
        sc.tweens.add({ targets: s, alpha: a, scaleY: (h.y - top) / 470, duration: 220, delay: d, ease: 'Cubic.out' });
        sc.tweens.add({ targets: s, alpha: 0, delay: d + 550, duration: 500, onComplete: () => s.destroy() });
      }
    }
    sc.time.delayedCall(180, () => this.hit(sc, h.x, h.y, 0xffe890, 1.5));   // (빛기둥과 겹쳐 하얘지지 않게 화면 번쩍은 뺐다)
    let n = 0;
    const motes = () => {
      if (n++ > (this.low() ? 10 : 24) || !h.scene) return;
      const e = sc.add.circle(h.x + Phaser.Math.Between(-140, 140), h.y - Phaser.Math.Between(0, 40), Phaser.Math.Between(3, 6), 0xfff0b0, 1).setBlendMode(this.ADD()).setDepth(h.y + 1004);
      sc.tweens.add({ targets: e, y: e.y - Phaser.Math.Between(180, 320), alpha: 0, duration: Phaser.Math.Between(700, 1100), ease: 'Sine.out', onComplete: () => e.destroy() });
      sc.time.delayedCall(60, motes);
    };
    motes();
  },
  // 오델리아: 신성 고리가 퍼질 때마다
  holyPulse(sc, h, i) { this.glow(sc, h.x, h.y - 60, 0xfff0b0, 0.4, 1.8, i ? 0.55 : 0.85, 520, h.y + 997); },
  // 미라엘: 떨어질 자리 예고 원 (원소색, 맥박)
  meteorMarks(sc, h, col) {
    const f = h.face;
    [0xff7040, 0x80c8ff, 0xffff70].forEach((tint, i) => {
      const x = h.x + f * (200 + i * 240), y = h.y;
      sc.fx('telegraph_circle', x, y, { s: 0.75, dur: (i * 280 + 300) * 1.6, depth: y - 1, flat: true, tint, add: true });   // 떨어지는 순간쯤 옅어진다
    });
  },
  // 미라엘: 운석이 떨어지는 동안 꼬리 불빛
  meteorTrail(sc, mt, tint) {
    const step = () => {
      if (!mt.scene) return;
      this.glow(sc, mt.x, mt.y, tint, 0.18, 0.05, 0.8, 260, mt.depth - 1);
      sc.time.delayedCall(30, step);
    };
    step();
  },
  // 세릴: 하늘이 밝아지며 비가 시작된다
  rainSky(sc, h, col) {
    const cam = sc.cameras.main;
    const g = this.has(sc, 'atmos/light_glow') && sc.add.image(W / 2, 40, 'atmos/light_glow').setScrollFactor(0).setTint(col).setBlendMode(this.ADD()).setDepth(30).setScale(3.4, 1.1).setAlpha(0);
    if (g) {
      sc.tweens.add({ targets: g, alpha: 0.75, duration: 260 });
      sc.tweens.add({ targets: g, alpha: 0, delay: 1700, duration: 500, onComplete: () => g.destroy() });
    }
    // 피해 없는 장식 화살 (비가 더 빽빽해 보이게)
    const n = this.low() ? 6 : 14;
    for (let i = 0; i < n; i++) sc.time.delayedCall(140 + i * 105, () => {
      const x = cam.scrollX + 60 + Math.random() * (W - 120), y = Phaser.Math.Between(FLOOR_TOP + 10, FLOOR_BOT - 10);
      const ar = sc.add.image(x, y - 520, 'fx/arrow_trail').setAngle(90).setScale(0.26).setDepth(3990).setTint(col).setBlendMode(this.ADD()).setAlpha(0.7);
      sc.tweens.add({ targets: ar, y: y - 40, duration: 170, onComplete: () => { ar.destroy(); sc.fx('impact_ring', x, y, { s: 0.35, dur: 260, depth: y - 1, flat: true, tint: col, add: true }); } });
    });
  },
  // 녹타: 하늘에 검은 달이 떠오르고, 달빛 줄기가 적에게 꽂힌 뒤 공허 균열이 터진다
  blackMoon(sc, h, col) {
    const cam = sc.cameras.main, mx = cam.scrollX + W / 2, my = cam.scrollY + 170;
    const halo = this.has(sc, 'atmos/light_glow') && sc.add.image(mx, my, 'atmos/light_glow').setTint(0xa050ff).setBlendMode(this.ADD()).setDepth(40).setScale(0.2).setAlpha(0);
    const moon = sc.add.graphics().setDepth(41).setPosition(mx, my).setScale(0.1).setAlpha(0);
    moon.fillStyle(0x07020e, 1).fillCircle(0, 0, 96);
    moon.lineStyle(5, 0xd8a8ff, 0.95).strokeCircle(0, 0, 96);
    moon.lineStyle(14, 0x9040ff, 0.35).strokeCircle(0, 0, 104);
    const parts = [moon, halo].filter(Boolean);
    sc.tweens.add({ targets: moon, scale: 1, alpha: 1, duration: 380, ease: 'Back.out' });
    if (halo) sc.tweens.add({ targets: halo, scale: 1.5, alpha: 0.9, duration: 420, ease: 'Cubic.out' });
    sc.tweens.add({ targets: parts, alpha: 0, delay: 1300, duration: 500, onComplete: () => parts.forEach(p => p.destroy()) });
    // 균열 바로 전에 달빛 줄기
    sc.scheduleAbility(470, () => {   // 균열(game.js, 550ms)과 같은 시계
      const g = sc.add.graphics().setDepth(4050).setBlendMode(this.ADD());
      for (const m of sc.monsters) if (!m.dead && Math.abs(m.x - h.x) < W) {
        g.lineStyle(10, 0x9040ff, 0.45).lineBetween(mx, my, m.x, m.y - m.height * 0.5);
        g.lineStyle(3, 0xf0d8ff, 0.95).lineBetween(mx, my, m.x, m.y - m.height * 0.5);
      }
      sc.tweens.add({ targets: g, alpha: 0, duration: 260, delay: 60, onComplete: () => g.destroy() });
    });
    sc.scheduleAbility(560, () => this.glow(sc, mx, my, 0xffffff, 0.3, 1.6, 0.9, 400, 42));
  },
  // 키르: 순간이동한 자리에 그림자 연기, 적에게 X자 베기
  rogueCut(sc, x, y, h0, from) {
    const col = 0xc8a0ff;
    sc.fx('shadow_smoke', from.x, from.y - 70, { s: 0.42, dur: 380, depth: from.y + 1002, tint: 0x6040a0 });
    for (const r of [-38, 38]) sc.fx('slash_arc', x, y - h0 * 0.5, { s: 0.62, dur: 300, depth: y + 1004, tint: col, rot: r, add: true });
    this.hit(sc, x, y, col, 0.8);
  },
  // 키르: 다 베고 돌아온 뒤 화면을 가로지르는 초승달 일섬 (장식, 피해 없음)
  rogueFinale(sc, h, targets) {
    const cam = sc.cameras.main, col = 0xd8c0ff, y = h.y - 70;
    // 주인공이 보는 쪽 화면 끝에서 반대쪽 끝까지 한 줄로 그어진다
    const len = W + 80, dir = h.face > 0 ? 1 : -1, sx = dir > 0 ? cam.scrollX - 40 : cam.scrollX + W + 40;
    const g = sc.add.graphics().setDepth(4060).setBlendMode(this.ADD()).setPosition(sx, y);
    g.fillStyle(0x9060ff, 0.35).fillRect(dir > 0 ? 0 : -len, -14, len, 28);
    g.fillStyle(0xffffff, 0.95).fillRect(dir > 0 ? 0 : -len, -3, len, 6);
    g.scaleX = 0;
    sc.tweens.add({ targets: g, scaleX: 1, duration: 120, ease: 'Cubic.out' });
    sc.tweens.add({ targets: g, alpha: 0, scaleY: 0.2, delay: 180, duration: 260, onComplete: () => g.destroy() });
    sc.fx('slash_arc', h.x + h.face * 260, y, { s: 1.6, dur: 420, depth: h.y + 1006, tint: col, add: true, flip: h.face < 0 });
    targets.forEach((m, i) => sc.time.delayedCall(140 + i * 30, () => { if (m && m.scene) this.hit(sc, m.x, m.y, col, 0.9); }));
    sc.time.delayedCall(140, () => { this.flash(sc, 0.3, 160, 0xe8d8ff); sc.cameras.main.shake(200, 0.01, true); });
  },
};
