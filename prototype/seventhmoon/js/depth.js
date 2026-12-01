// 🆕 2026-12-01 배경 깊이(2.5D) 층 — 그림: art_raw/depth → tools/build_depth.py → assets/depth, 테마표 js/data/depth.js
//   층(뒤 → 앞):  먼 배경(시차 .35) → 중간 띠(.62) + 공기 안개 → 바닥 → 바닥 장식 + 바닥 명암 → 지평선 띠(1) → 소품·캐릭터 → 위쪽 가림(1.3)
//   원칙(의뢰서 docs/art-brief-depth.md): 멀수록 작고 뿌옇게, 싸우는 자리(화면 높이 62~96%)는 가리지 않는다
//   ?nodepth 면 끈다. 저사양(설정 low)은 바닥 장식·위쪽 가림을 끈다.
const Depth = {
  MID_H: 250,      // 중간 띠 높이(화면 px). 밑동 12%는 바닥 뒤로 숨는다
  HOR_H: 92,       // 지평선 띠 높이
  CAN_H: 172,      // 위쪽 가림 최대 높이 (화면 위에서 이 아래로는 안 내려온다)
  on(theme) { return !(typeof Q !== 'undefined' && Q.has('nodepth')) && typeof DEPTH_ART !== 'undefined' && !!DEPTH_ART[theme]; },
  low() { return typeof Settings !== 'undefined' && Settings.d && Settings.d.low; },
  keys(theme) {
    if (!this.on(theme)) return [];
    const d = DEPTH_ART[theme], k = [];
    for (let i = 1; i <= d.mid; i++) k.push(`depth/mid_${theme}_${i}`);
    if (d.horizon) k.push(`depth/horizon_${theme}`);
    if (!this.low()) {
      for (let i = 1; i <= d.canopy; i++) k.push(`depth/canopy_${theme}_${i}`);
      if (d.decal) k.push(`depth/decal_${theme}`);
    }
    return k;
  },
  // 색을 흰색 쪽으로 섞기
  mix(c, w, k) { const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, R = w >> 16 & 255, G = w >> 8 & 255, B = w & 255; return Math.round(r + (R - r) * k) << 16 | Math.round(g + (G - g) * k) << 8 | Math.round(b + (B - b) * k); },
  css(c, a) { return `rgba(${c >> 16 & 255},${c >> 8 & 255},${c & 255},${a})`; },
  // 가로로 이어 붙이기 (좌우 끝 5%가 투명으로 녹아 있어서 그만큼 겹친다)
  row(sc, keys, x0, x1, y, h, o) {
    let x = x0, i = 0;
    while (x < x1) {
      const key = keys[i % keys.length], src = sc.textures.get(key).getSourceImage(), s = h / src.height;
      const im = sc.add.image(x, y, key).setOrigin(0, o.oy).setScale(s).setScrollFactor(o.sf, 1).setDepth(o.depth);
      if (o.flip && Math.floor(i / keys.length) % 2) im.setFlipX(true);
      if (o.tint) im.setTint(o.tint);
      x += src.width * s * (1 - o.overlap); i++;
    }
  },
  start(sc) {
    const t = (sc.def && sc.def.theme) || 'forest';
    if (!this.on(t)) return false;
    const d = DEPTH_ART[t], has = k => sc.textures.exists('depth/' + k), lo = this.low();
    const rnd = new Phaser.Math.RandomDataGenerator([t + (sc.cfg && sc.cfg.stage || '')]);
    const span = sf => (STAGE_W - W) * sf + W + 60;
    // 1) 중간 띠 (시차 .62) — 밑동이 바닥(깊이 10) 뒤로 숨게 지평선보다 아래에 세운다
    const mids = []; for (let i = 1; i <= d.mid; i++) if (has(`mid_${t}_${i}`)) mids.push(`depth/mid_${t}_${i}`);
    // ✏️ 그림이 원래 뿌옇게 그려져 있어 어두운 테마(용암·심연)에서는 희게 떠 보였다 → 테마 안개색으로 물들인다
    if (mids.length) this.row(sc, mids, -rnd.between(0, 200), span(0.62), 448 + this.MID_H * 0.12, this.MID_H, { oy: 1, sf: 0.62, depth: 8.5, overlap: 0.05, flip: true, tint: this.mix(d.haze, 0xffffff, 0.55) });
    // 2) 공기 안개: 먼 배경·중간 띠 앞, 지평선 쪽으로 갈수록 진하게 (바닥·소품보다 뒤)
    const haze = this.mix(d.haze, 0xffffff, 0.45), hk = 'depth_air_' + t;
    if (!sc.textures.exists(hk)) {
      const tx = sc.textures.createCanvas(hk, 4, 256), c = tx.getContext(), g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, this.css(haze, 0)); g.addColorStop(0.6, this.css(haze, 0.08)); g.addColorStop(1, this.css(haze, 0.2));
      c.fillStyle = g; c.fillRect(0, 0, 4, 256); tx.refresh();
    }
    sc.add.image(W / 2, 450, hk).setOrigin(0.5, 1).setDisplaySize(W + 8, 250).setScrollFactor(0).setDepth(9);
    // 3) 바닥 장식 (깊이 10.4) — 먼 것은 작고 옅게
    if (!lo && d.decal && has(`decal_${t}`)) {
      const key = `depth/decal_${t}`, tex = sc.textures.get(key);
      if (!tex.has('d0')) for (let i = 0; i < 8; i++) tex.add('d' + i, 0, (i % 4) * 256, Math.floor(i / 4) * 128, 256, 128);
      for (let x = 80; x < STAGE_W; x += rnd.between(110, 230)) {
        const p = rnd.frac(), y = 486 + p * p * 214, near = (y - 480) / 220;
        sc.add.image(x, y, key, 'd' + rnd.between(0, 7)).setScale(0.32 + near * 0.42).setAlpha(0.5 + near * 0.45).setFlipX(rnd.frac() < 0.5).setDepth(10.4);
      }
    }
    // 4) 바닥 명암: 먼 바닥은 밝고 뿌옇게, 가까운 바닥은 진하게
    const gk = 'depth_ground_' + t;
    if (!sc.textures.exists(gk)) {
      const tx = sc.textures.createCanvas(gk, 4, 272), c = tx.getContext(), g = c.createLinearGradient(0, 0, 0, 272);
      g.addColorStop(0, this.css(haze, 0.26)); g.addColorStop(0.36, this.css(haze, 0.04)); g.addColorStop(0.62, 'rgba(20,14,10,0)'); g.addColorStop(1, 'rgba(20,14,10,0.3)');
      c.fillStyle = g; c.fillRect(0, 0, 4, 272); tx.refresh();
    }
    sc.add.image(W / 2, 448, gk).setOrigin(0.5, 0).setDisplaySize(W + 8, 272).setScrollFactor(0).setDepth(10.5);
    // 5) 지평선 띠 (시차 1, 지평선 소품 뒤) — 바닥과 먼 배경 사이의 딱 떨어지는 선을 덮는다
    if (d.horizon && has(`horizon_${t}`)) this.row(sc, [`depth/horizon_${t}`], -rnd.between(0, 300), STAGE_W + 60, 458, this.HOR_H, { oy: 0.7, sf: 1, depth: 11.5, overlap: 0.06, flip: true, tint: this.mix(d.ground, 0xffffff, 0.6) });   // 아래쪽 흰 번짐을 바닥색으로
    // 6) 위쪽 가림 (시차 1.3) — 화면 맨 위에 걸친 가지·천장. 조금 어둡게
    if (!lo && d.canopy) {
      const cans = []; for (let i = 1; i <= d.canopy; i++) if (has(`canopy_${t}_${i}`)) cans.push(`depth/canopy_${t}_${i}`);
      let x = rnd.between(-100, 300), i = rnd.between(0, 5);
      while (cans.length && x < span(1.3)) {
        const key = cans[i++ % cans.length], src = sc.textures.get(key).getSourceImage();
        const s = Math.min(rnd.between(340, 440) / src.width, this.CAN_H / src.height);
        sc.add.image(x, -4, key).setOrigin(0.5, 0).setScale(s).setFlipX(rnd.frac() < 0.5).setScrollFactor(1.3, 1).setDepth(4460).setTint(0xa0a0b0);
        x += src.width * s + rnd.between(260, 620);
      }
    }
    return true;
  },
};
