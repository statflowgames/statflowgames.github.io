// 🆕 2026-12-01 표지(타이틀) 연출 보강 (사용자: '표지를 좀 더 멋있게 할 수 없을까')
//   1) 흑월 일식 빛살 — 검은 달 둘레에서 보라·금빛 빛줄기가 천천히 돌며 숨 쉰다
//   2) 영웅 테두리 빛 — 흑월 쪽(오른쪽 위) 가장자리에 보랏빛 테두리 (오려 붙인 느낌을 줄인다)
//   3) 살아 있는 하늘 — 가끔 별똥별, 보라 구름 속 번개 번쩍, 바람에 날리는 꽃잎·달빛 가루
//   4) 입체 시차 — PC는 마우스, 안드로이드는 기울이면 겹마다 다르게 움직인다 (아이폰은 권한 창 때문에 뺐다)
//   5) 첫 실행 오프닝 약 3초 — 흑월이 타오르고 → 여섯 달이 차례로 켜지고 → 로고가 내려앉으며 반짝 → 빛이 영웅을 훑고 → 메뉴
//      화면을 누르거나 키를 누르면 건너뛴다. 같은 실행에서 다시 표지로 오면 짧은 판(약 1초)
//   ✏️ 2026-12-01 3차 그림 받음(tools/import_title_v3.py): title/corona·flare·meteor·lightning_1·2·sparks + 영웅 몸·천 6명씩(망토 흔들림·한 명씩 등장·고른 주인공 금빛 테) + 앞 풀 4덩어리
//   ?oldtitle2 면 예전(2026-11-26) 표지 그대로. 저사양(설정 low)은 입자 수를 줄인다.
const TitleFx = {
  played: false,
  on() { return !(typeof Q !== 'undefined' && (Q.has('oldtitle2') || Q.has('oldtitle'))); },
  low() { return typeof Settings !== 'undefined' && Settings.d && Settings.d.low; },
  keys() { return ['atmos/light_shaft', 'atmos/light_glow', 'title/corona', 'title/flare', 'title/meteor', 'title/lightning_1', 'title/lightning_2', 'title/sparks']; },
  ADD() { return Phaser.BlendModes.ADD; },

  // ---------------- 만든 그림 (새 그림이 오기 전 대신) ----------------
  gen(sc) {
    const T = sc.textures;
    const canvas = (key, w, h, draw) => { if (T.exists(key)) return; const t = T.createCanvas(key, w, h); draw(t.getContext(), w, h); t.refresh(); };
    canvas('tfx_glow', 128, 128, (c, w) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
    canvas('tfx_streak', 256, 8, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.85, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 2, w, 4); c.fillRect(w - 40, 1, 40, 6); });
    canvas('tfx_star', 64, 64, (c) => { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 6 : 31, a = i * Math.PI / 4 - Math.PI / 2; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.closePath(); c.fill(); });
    canvas('tfx_petal', 24, 14, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(12, 7, 11, 5.5, 0, 0, Math.PI * 2); c.fill(); });
    canvas('tfx_sweep', 64, 8, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  },

  // ---------------- 붙이기 (Title.createArt 끝에서) ----------------
  // r = { world, L, S, glow, moons, heroes, logo, logoScale, menu, fade }
  enhance(sc, r) {
    this.gen(sc);
    this.sc = sc; this.r = r; this.par = { x: 0, y: 0, tx: 0, ty: 0 }; this.parts = []; this.nextMeteor = 2500; this.nextBolt = 4000; this.nextGlint = 2600;
    const { world, L, S, glow } = r, lo = this.low();
    // 1) 흑월 빛살: 광환 뒤에, 달 바깥 둘레에서 바깥으로 뻗는다 (달 안쪽은 검게 남긴다)
    const rays = sc.add.container(glow.x, glow.y);
    const R = 132 * S, n = lo ? 8 : 14, shaft = sc.textures.exists('atmos/light_shaft');
    if (sc.textures.exists('title/corona')) {
      // ✏️ 2026-12-01 받은 그림: 가운데 빈 원(manifest hole)이 검은 달(반지름 약 152)과 맞게
      const co = sc.add.image(0, 0, 'title/corona').setBlendMode(this.ADD()).setTint(0xc89cff).setAlpha(.85);
      co.setScale(152 * S / ((MAN['title/corona'] && MAN['title/corona'].hole) || co.width * .26)); rays.add(co);
    }
    for (let i = 0; i < n && shaft; i++) {
      const a = i / n * 360 + (i % 2) * 9, rad = a * Math.PI / 180;
      const im = sc.add.image(Math.cos(rad) * R * .92, Math.sin(rad) * R * .92, 'atmos/light_shaft').setOrigin(.5, 0).setAngle(a - 90)
        .setTint(i % 3 === 0 ? 0xffd890 : 0xb37cff).setBlendMode(this.ADD()).setAlpha(i % 3 === 0 ? .2 : .3)
        .setScale((i % 2 ? .22 : .32) * S, (i % 2 ? .45 : .7) * S);
      rays.add(im);
    }
    world.addAt(rays, world.getIndex(glow));
    L.push({ o: rays, f: 0.2, x0: glow.x });
    this.rays = rays;
    // 2) 영웅 테두리 빛: 같은 그림을 보라로 칠해 뒤쪽 오른쪽 위로 살짝 비켜 놓는다 (가장자리만 비친다)
    if (r.heroes) {
      const h = r.heroes, mk = (dx, dy, col, a) => {
        const im = sc.add.image(h.x + dx, h.y + dy, h.texture.key).setOrigin(h.originX, h.originY).setScale(h.scaleX).setTintFill(col).setBlendMode(this.ADD()).setAlpha(a);
        try { if (im.preFX) im.preFX.addBlur(1, 1.6, 1.6, 1.2); } catch (e) { /* 캔버스 렌더러 */ }
        world.addAt(im, world.getIndex(h)); L.push({ o: im, f: 1.1, x0: h.x + dx }); return im;
      };
      this.rim = mk(5, -3, 0xb88cff, .7);
      this.rimGold = mk(-2, -4, 0xffd890, .18);
      this.layers(sc, r);
    }
    this.grass(sc, r);
    // 3) 꽃잎·달빛 가루 (로고·메뉴보다 뒤, 그림보다 앞)
    const nP = lo ? 7 : 14, nD = lo ? 12 : 26;
    for (let i = 0; i < nP + nD; i++) {
      const petal = i < nP;
      const o = petal ? sc.add.image(0, 0, 'tfx_petal').setTint(Phaser.Math.RND.pick([0xd9b8ff, 0xf4d6ff, 0xc7a6f0])).setScale(Phaser.Math.FloatBetween(.6, 1.1))
        : sc.add.image(0, 0, 'tfx_glow').setTint(Phaser.Math.RND.pick([0xe8eeff, 0xffe8b0, 0xd0c0ff])).setScale(Phaser.Math.FloatBetween(.05, .11)).setBlendMode(this.ADD());
      o.setDepth(5);
      const p = { o, petal, vx: petal ? Phaser.Math.FloatBetween(28, 60) : Phaser.Math.FloatBetween(8, 22), vy: petal ? Phaser.Math.FloatBetween(8, 22) : Phaser.Math.FloatBetween(-10, 4), ph: Math.random() * 6.28, sp: Phaser.Math.FloatBetween(.6, 1.4) };
      this.spawn(p, true); this.parts.push(p);
    }
    // 4) 기울이기 (안드로이드). 아이폰은 권한을 물어야 해서 쓰지 않는다
    this.tilt = null;
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function') {
      this.onTilt = e => { if (e.gamma == null) return; this.tilt = this.tilt || { g0: e.gamma, b0: e.beta }; this.par.tx = Phaser.Math.Clamp((e.gamma - this.tilt.g0) / 18, -1, 1); this.par.ty = Phaser.Math.Clamp((e.beta - this.tilt.b0) / 18, -1, 1); };
      window.addEventListener('deviceorientation', this.onTilt);
      sc.events.once('shutdown', () => window.removeEventListener('deviceorientation', this.onTilt));
    }
    sc.events.once('shutdown', () => { this.parts = []; this.sc = null; });
    this.intro(sc, r);
  },
  // 🆕 2026-12-01 영웅 6명 따로 (title/hero_*, title/cloth_* — tools/import_title_v3.py가 합본 안 위치 ox·oy와 천이 붙는 점 px·py를 manifest에 적어 둠)
  //   뒤 → 앞 순서로 천 · 몸을 쌓고, 합본(title/heroes)은 숨긴다 (테두리 빛 계산에는 계속 쓴다). 지금 고른 주인공에게만 금빛 테
  layers(sc, r) {
    const h = r.heroes, { world, L } = r;
    this.heroes = []; this.cloths = []; this.pickGlow = null;
    if (!sc.textures.exists('title/hero_warrior')) return;
    const s = h.scaleX, M = MAN['title/hero_warrior'], left = h.x - M.fw * s / 2, top = h.y - M.fh * s;
    let idx = world.getIndex(h);
    const put = o => { world.addAt(o, idx++); L.push({ o, f: 1.1, x0: o.x }); return o; };
    const pick = (Save.has && Save.has() && Save.data && Save.data.hero) || null;
    for (const k of ['mage', 'ranger', 'rogue', 'hexblade', 'paladin', 'warrior']) {
      const cm = MAN['title/cloth_' + k], hm = MAN['title/hero_' + k];
      let cloth = null;
      if (cm && sc.textures.exists('title/cloth_' + k)) {
        cloth = put(sc.add.image(left + (cm.ox + cm.px * cm.w) * s, top + (cm.oy + cm.py * cm.h) * s, 'title/cloth_' + k).setOrigin(cm.px, cm.py).setScale(s));
        this.cloths.push({ o: cloth, s, ph: Math.random() * 6.28, sp: Phaser.Math.FloatBetween(.8, 1.2) });
      }
      if (!hm || !sc.textures.exists('title/hero_' + k)) continue;
      if (k === pick) {   // 고른 주인공: 뒤에 금빛 번짐
        const g = sc.add.image(left + hm.ox * s, top + hm.oy * s, 'title/hero_' + k).setOrigin(0).setScale(s).setTintFill(0xffd890).setBlendMode(this.ADD()).setAlpha(.45);
        try { if (g.preFX) g.preFX.addBlur(2, 2, 2, 1.6); } catch (e) { /* 캔버스 */ }
        put(g); this.pickGlow = g;
        sc.tweens.add({ targets: g, alpha: .2, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      }
      const o = put(sc.add.image(left + hm.ox * s, top + hm.oy * s, 'title/hero_' + k).setOrigin(0).setScale(s));
      this.heroes.push({ k, o, cloth });
    }
    h.setVisible(false);
  },
  // 🆕 앞쪽 풀 덩어리: 화면 아래 모서리, 밑동을 축으로 바람에 흔들린다
  grass(sc, r) {
    this.grassT = [];
    if (!sc.textures.exists('title/grass_1')) return;
    const { world, L } = r, B = H / 2 + 14;
    for (const [k, x, ht, f] of [['grass_3', -W / 2 + 70, 120, 1.25], ['grass_1', -W / 2 + 190, 105, 1.2], ['grass_4', W / 2 - 40, 150, 1.25], ['grass_2', -W / 2 + 330, 70, 1.15]]) {
      if (!sc.textures.exists('title/' + k)) continue;
      const g = sc.add.image(x, B, 'title/' + k).setOrigin(.5, 1);
      g.setScale(ht / g.height).setFlipX(x > 0);
      world.add(g); L.push({ o: g, f, x0: x });
      this.grassT.push({ o: g, ph: Math.random() * 6.28, sp: Phaser.Math.FloatBetween(.7, 1.1) });
    }
  },
  spawn(p, first) {
    p.o.x = first ? Phaser.Math.Between(-40, W) : -30;
    p.o.y = p.petal ? Phaser.Math.Between(-20, H * .8) : Phaser.Math.Between(60, H - 40);
    p.o.setAlpha(p.petal ? .85 : .7); p.o.rotation = Math.random() * 6.28;
  },

  // ---------------- 오프닝 ----------------
  intro(sc, r) {
    const full = !this.played; this.played = true;
    const { world, glow, moons, logo, logoScale: ls, menu, fade } = r;
    const T = full ? { fade: 900, flare: 250, moons: 650, moonGap: 170, logo: 1700, sweep: 2050, menu: 2400 } : { fade: 450, flare: 0, moons: 0, moonGap: 0, logo: 250, sweep: -1, menu: 650 };
    const tw = o => sc.tweens.add(o), later = (ms, fn) => sc.time.delayedCall(ms, fn);
    const timers = [];
    const at = (ms, fn) => { if (ms < 0) return; const t = { fn, done: false }; t.ev = later(ms, () => { t.done = true; fn(); }); timers.push(t); };
    world.setScale(full ? 1.12 : 1.04);
    tw({ targets: world, scale: 1, duration: full ? 2800 : 1200, ease: 'Sine.out' });
    tw({ targets: fade, alpha: 0, duration: T.fade, ease: 'Sine.out', onComplete: () => fade.destroy() });
    // 흑월이 타오른다
    this.rays.setScale(full ? .35 : 1).setAlpha(full ? 0 : 1);
    at(T.flare, () => {
      tw({ targets: this.rays, scale: 1, alpha: 1, duration: full ? 900 : 1, ease: 'Cubic.out' });
      if (full) {
        const f = sc.add.image(glow.x, glow.y, 'tfx_glow').setTint(0xc59bff).setBlendMode(this.ADD()).setScale(.5).setAlpha(.95);
        world.addAt(f, world.getIndex(glow) + 1);
        tw({ targets: f, scale: 6, alpha: 0, duration: 1000, ease: 'Cubic.out', onComplete: () => f.destroy() });
      }
    });
    // 여섯 달이 차례로 (달은 하늘 그림에 그려져 있어서, 처음엔 밤하늘색 원으로 덮어 두었다가 하나씩 걷는다)
    const covers = [];
    if (full) for (const m of moons) {
      m.setAlpha(0);
      const cv = sc.add.circle(m.x, m.y, 62 * r.S, 0x0a0618, 0.9);
      world.addAt(cv, world.getIndex(r.L[0].o) + 1); r.L.push({ o: cv, f: 0.2, x0: cv.x }); covers.push(cv);
    }
    moons.forEach((m, i) => at(T.moons + i * T.moonGap, () => {
      if (!full) return;
      if (covers[i]) tw({ targets: covers[i], alpha: 0, duration: 240, onComplete: () => covers[i].destroy() });
      const f = sc.add.image(m.x, m.y, 'tfx_glow').setTint(m.fillColor).setBlendMode(this.ADD()).setScale(.6).setAlpha(1);
      world.add(f);
      tw({ targets: f, scale: 2.4, alpha: 0, duration: 700, ease: 'Cubic.out', onComplete: () => f.destroy() });
    }));
    // 로고가 내려앉는다
    if (logo) {
      logo.setAlpha(0).setScale(ls * (full ? 1.7 : 1.1));
      at(T.logo, () => tw({ targets: logo, alpha: 1, scale: ls, duration: full ? 280 : 380, ease: full ? 'Cubic.in' : 'Back.out', onComplete: () => {
        if (full) this.slam(sc, logo);
        tw({ targets: logo, scale: ls * 1.02, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      } }));
    }
    // 영웅들은 빛이 훑을 때 왼쪽부터 차례로 드러난다 (따로 떼어 낸 그림이 있을 때)
    const heroObjs = [...(this.heroes || []).flatMap(q => [q.o, q.cloth].filter(Boolean)), this.rim, this.rimGold, this.pickGlow].filter(Boolean);
    if (full && this.heroes && this.heroes.length) {
      for (const o of heroObjs) { o.__a = o.alpha; o.setAlpha(0); }
      [...this.heroes].sort((a, b) => a.o.x - b.o.x).forEach((q, i) => at(T.sweep + 60 + i * 95, () => {
        for (const o of [q.o, q.cloth].filter(Boolean)) tw({ targets: o, alpha: o.__a ?? 1, duration: 260 });
        const f = sc.add.image(q.o.x, q.o.y, q.o.texture.key).setOrigin(0).setScale(q.o.scaleX).setTintFill(0xffffff).setBlendMode(this.ADD()).setAlpha(.55);
        world.addAt(f, world.getIndex(q.o) + 1);
        tw({ targets: f, alpha: 0, duration: 380, onComplete: () => f.destroy() });
      }));
      at(T.sweep + 700, () => { for (const o of [this.rim, this.rimGold, this.pickGlow].filter(Boolean)) tw({ targets: o, alpha: o.__a, duration: 500 }); });
    }
    // 빛이 영웅을 훑는다
    at(T.sweep, () => {
      const b = sc.add.image(-200, H / 2, 'tfx_sweep').setDisplaySize(260, H * 1.4).setAngle(12).setBlendMode(this.ADD()).setAlpha(.12).setDepth(6);
      tw({ targets: b, x: W + 200, duration: 900, ease: 'Sine.inOut', onComplete: () => b.destroy() });
      if (this.rim) tw({ targets: this.rim, alpha: { from: 1, to: .7 }, duration: 900 });
    });
    menu.setAlpha(0);
    // 메뉴가 보이기 전에는 투명한 버튼이 눌리지 않게 화면 전체를 덮는다 (오프닝 때는 이 덮개를 누르면 건너뛰기)
    const blk = sc.add.zone(0, 0, W, H).setOrigin(0).setDepth(30).setInteractive();
    at(T.menu, () => { tw({ targets: menu, alpha: 1, duration: 600 }); if (blk.scene) blk.destroy(); });
    // 누르면 건너뛰기
    if (full) {
      const skip = () => {
        if (blk.scene) blk.destroy();
        for (const t of timers) if (!t.done) { t.ev.remove(false); t.done = true; t.fn(); }   // 남은 단계를 바로 실행
        sc.tweens.killTweensOf([world, this.rays, menu]); world.setScale(1); this.rays.setScale(1).setAlpha(1); menu.setAlpha(1);
        for (const m of moons) m.setAlpha(0);
        if (logo) { sc.tweens.killTweensOf(logo); logo.setAlpha(1).setScale(ls); tw({ targets: logo, scale: ls * 1.02, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' }); }
        if (fade.scene) fade.destroy();
        for (const o of heroObjs) if (o.__a !== undefined) { sc.tweens.killTweensOf(o); o.setAlpha(o.__a); }
        if (this.pickGlow) sc.tweens.add({ targets: this.pickGlow, alpha: .2, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      };
      blk.once('pointerdown', skip);
      sc.input.keyboard && sc.input.keyboard.once('keydown', skip);
      later(T.menu + 650, () => { sc.input.keyboard && sc.input.keyboard.off('keydown', skip); });
    }
  },
  // 로고가 땅에 닿는 순간: 옅은 번쩍 + 작은 흔들림 + 반짝이 흩어짐
  slam(sc, logo) {
    const fl = sc.add.rectangle(0, 0, W, H, 0xffffff, 1).setOrigin(0).setDepth(15).setAlpha(.3);
    sc.tweens.add({ targets: fl, alpha: 0, duration: 260, onComplete: () => fl.destroy() });
    sc.cameras.main.shake(160, 0.004);
    const n = this.low() ? 8 : 16;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = Phaser.Math.Between(120, 300);
      const sk = sc.textures.exists('title/sparks') ? 'title/sparks' : 'tfx_star';
      const s = sc.add.image(logo.x, logo.y, sk).setTint(i % 3 ? 0xffe2a0 : 0xffffff).setBlendMode(this.ADD()).setDepth(11);
      s.setScale(Phaser.Math.FloatBetween(16, 36) / s.width);
      sc.tweens.add({ targets: s, x: logo.x + Math.cos(a) * d, y: logo.y + Math.sin(a) * d * .55, alpha: 0, scale: .05, angle: 90, duration: Phaser.Math.Between(500, 900), ease: 'Cubic.out', onComplete: () => s.destroy() });
    }
    if (sc.textures.exists('title/flare')) {
      const f = sc.add.image(logo.x, logo.y, 'title/flare').setBlendMode(this.ADD()).setDepth(11).setAlpha(.95).setTint(0xfff0d0).setDisplaySize(220, 60);
      sc.tweens.add({ targets: f, displayWidth: 1150, displayHeight: 80, alpha: 0, duration: 560, ease: 'Cubic.out', onComplete: () => f.destroy() });
    }
  },

  // ---------------- 매 프레임 (Title.update) ----------------
  update(sc, dt) {
    if (!this.sc || this.sc !== sc) return;
    const s = dt / 1000, p = sc.input.activePointer;
    // 시차: 마우스(터치는 누를 때마다 튀어서 제외) 또는 기울기
    if (p && !p.wasTouch && (p.x || p.y)) { this.par.tx = Phaser.Math.Clamp((p.x / W - .5) * 2, -1, 1); this.par.ty = Phaser.Math.Clamp((p.y / H - .5) * 2, -1, 1); }
    this.par.x += (this.par.tx - this.par.x) * Math.min(1, s * 3); this.par.y += (this.par.ty - this.par.y) * Math.min(1, s * 3);
    // 빛살 회전·숨쉬기
    if (this.rays) { this.rays.rotation += s * 0.05; }
    // 망토·천이 바람에 (붙는 점을 축으로), 앞 풀이 밑동을 축으로
    const tt = sc.t / 1000;
    for (const c of this.cloths || []) { c.o.rotation = Math.sin(tt * 1.9 * c.sp + c.ph) * 0.05 + Math.sin(tt * 4.3 * c.sp + c.ph) * 0.014; c.o.scaleX = c.s * (1 + Math.sin(tt * 2.6 * c.sp + c.ph) * 0.025); }
    for (const g of this.grassT || []) g.o.rotation = Math.sin(tt * 1.5 * g.sp + g.ph) * 0.045 + Math.sin(tt * 3.7 + g.ph) * 0.012;
    // 꽃잎·가루
    for (const q of this.parts) {
      q.ph += s * q.sp;
      q.o.x += (q.vx + Math.sin(q.ph) * 10) * s; q.o.y += (q.vy + Math.cos(q.ph * 1.3) * 8) * s;
      if (q.petal) { q.o.rotation += s * 1.4 * q.sp; q.o.scaleY = Math.abs(Math.sin(q.ph * 2)) * .8 + .2; }
      if (q.o.x > W + 30 || q.o.y > H + 30 || q.o.y < -40) this.spawn(q, false);
    }
    // 별똥별
    this.nextMeteor -= dt; if (this.nextMeteor <= 0) { this.nextMeteor = Phaser.Math.Between(3500, 8000); this.meteor(sc); }
    // 구름 속 번개
    this.nextBolt -= dt; if (this.nextBolt <= 0) { this.nextBolt = Phaser.Math.Between(5000, 11000); this.bolt(sc); }
    // 로고 반짝
    this.nextGlint -= dt; if (this.nextGlint <= 0 && this.r.logo && this.r.logo.alpha > .9) { this.nextGlint = Phaser.Math.Between(1400, 2600); this.glint(sc, this.r.logo); }
  },
  meteor(sc) {
    const { world, L } = this.r, sky = L[0].o, key = sc.textures.exists('title/meteor') ? 'title/meteor' : 'tfx_streak';
    const x0 = Phaser.Math.Between(-W * .45, W * .25), y0 = Phaser.Math.Between(-H * .5, -H * .22), ang = Phaser.Math.FloatBetween(18, 32), len = Phaser.Math.Between(260, 420);
    const m = sc.add.image(x0, y0, key).setOrigin(1, .5).setAngle(ang).setBlendMode(this.ADD()).setAlpha(0).setTint(0xf2ecff);
    m.setScale(len / m.width, key === 'title/meteor' ? .55 : 1);
    world.addAt(m, world.getIndex(sky) + 1);
    const r = ang * Math.PI / 180, d = Phaser.Math.Between(380, 620);
    sc.tweens.add({ targets: m, alpha: { from: 0, to: .95 }, duration: 140, yoyo: true, hold: 360 });
    sc.tweens.add({ targets: m, x: x0 + Math.cos(r) * d, y: y0 + Math.sin(r) * d, duration: 640, ease: 'Sine.in', onComplete: () => m.destroy() });
  },
  bolt(sc) {
    const { world, L } = this.r, sky = L[0].o;
    const x = Phaser.Math.RND.pick([Phaser.Math.Between(-W * .5, -W * .2), Phaser.Math.Between(W * .18, W * .48)]), y = Phaser.Math.Between(-H * .28, -H * .08);
    const g = sc.add.image(x, y, 'tfx_glow').setTint(0xc8a0ff).setBlendMode(this.ADD()).setScale(Phaser.Math.FloatBetween(2.2, 3.4), 1.6).setAlpha(0);
    world.addAt(g, world.getIndex(sky) + 1);
    const parts = [g];
    const bk = ['title/lightning_1', 'title/lightning_2'].filter(k => sc.textures.exists(k));
    if (bk.length) { const b = sc.add.image(x, y, Phaser.Math.RND.pick(bk)).setBlendMode(this.ADD()).setAlpha(0).setScale(Phaser.Math.FloatBetween(.4, .6)).setFlipX(Math.random() < .5); world.addAt(b, world.getIndex(g) + 1); parts.push(b); }
    // 두 번 깜빡
    sc.tweens.chain({ targets: parts, tweens: [{ alpha: .75, duration: 60 }, { alpha: .1, duration: 90 }, { alpha: .55, duration: 50 }, { alpha: 0, duration: 380 }], onComplete: () => parts.forEach(o => o.destroy()) });
  },
  glint(sc, logo) {
    const b = logo.getBounds(), x = Phaser.Math.Between(b.x + b.width * .15, b.right - b.width * .15), y = Phaser.Math.Between(b.y + b.height * .2, b.bottom - b.height * .35);
    const sk = sc.textures.exists('title/sparks') ? 'title/sparks' : 'tfx_star';
    const s = sc.add.image(x, y, sk).setBlendMode(this.ADD()).setDepth(11).setScale(0).setTint(0xfff2c8), top = 34 / sc.textures.get(sk).getSourceImage().width;
    sc.tweens.add({ targets: s, scale: top, angle: 45, duration: 220, yoyo: true, ease: 'Sine.out', onComplete: () => s.destroy() });
  },
};
